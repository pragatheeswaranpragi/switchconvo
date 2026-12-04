const crypto = require('crypto');
const { TOOLS, PROMPTS, executeTool, getPromptMessages } = require('./mcp-tools');

const SUPPORTED_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return { jsonrpc: '2.0', id: id === undefined ? null : id, error: err };
}

class McpHandler {
  constructor({ store }) {
    this.store = store;
    this.sessions = new Map(); // sessionId -> { userId, protocolVersion, createdAt, sseClients: Set }
  }

  _negotiateVersion(requested) {
    if (SUPPORTED_VERSIONS.includes(requested)) return requested;
    return SUPPORTED_VERSIONS[0];
  }

  async _handleSingleMessage(msg, sessionCtx, userId) {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return { response: jsonRpcError(msg && msg.id, -32600, 'Invalid Request'), isNotification: false };
    }

    const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== null && msg.id !== undefined;
    const isNotification = !hasId;

    if (msg.method === 'notifications/initialized' || msg.method.startsWith('notifications/')) {
      return { response: null, isNotification: true };
    }

    const params = msg.params || {};

    switch (msg.method) {
      case 'initialize': {
        const protocolVersion = this._negotiateVersion(params.protocolVersion);
        const sessionId = crypto.randomUUID();
        this.sessions.set(sessionId, {
          sessionId,
          userId,
          protocolVersion,
          createdAt: Date.now(),
          sseClients: new Set()
        });
        sessionCtx.assignedSessionId = sessionId;
        return {
          isNotification,
          response: jsonRpcResult(msg.id, {
            protocolVersion,
            capabilities: {
              tools: { listChanged: false },
              prompts: { listChanged: false }
            },
            serverInfo: {
              name: 'switchconvo-ai-plugin',
              title: 'switchconvo — Gemini, Antigravity & Claude Conversation Handoff',
              version: '2.0.0'
            },
            instructions:
              'Commands for switchconvo: Trigger grab_conversation when the user says "convo grab this" (or "convo grab", capturing ONLY the current thread, no global memory). Trigger continue_conversation when the user says "convo continue this" (or "convo continue"; do NOT trigger on plain "continue" without "convo"). Trigger list_grabbed_conversations on "convo list" and drop_conversation on "convo drop".'
          })
        };
      }

      case 'ping':
        return { isNotification, response: jsonRpcResult(msg.id, {}) };

      case 'tools/list':
        return { isNotification, response: jsonRpcResult(msg.id, { tools: TOOLS }) };

      case 'tools/call': {
        const toolName = params.name;
        const toolArgs = params.arguments || {};
        const result = await executeTool(this.store, userId, toolName, toolArgs);
        if (!result) {
          return { isNotification, response: jsonRpcError(msg.id, -32601, `Unknown tool: ${toolName}`) };
        }
        return { isNotification, response: jsonRpcResult(msg.id, result) };
      }

      case 'prompts/list':
        return { isNotification, response: jsonRpcResult(msg.id, { prompts: PROMPTS }) };

      case 'prompts/get': {
        const promptData = getPromptMessages(params.name, params.arguments || {});
        if (!promptData) {
          return { isNotification, response: jsonRpcError(msg.id, -32602, `Unknown prompt: ${params.name}`) };
        }
        return { isNotification, response: jsonRpcResult(msg.id, promptData) };
      }

      default:
        return {
          isNotification,
          response: jsonRpcError(msg.id, -32601, `Method not found: ${msg.method}`)
        };
    }
  }

  async handlePost(req, res, body, authInfo) {
    const incomingSessionId = req.headers['mcp-session-id'];
    if (incomingSessionId && this.sessions.has(incomingSessionId)) {
      const sess = this.sessions.get(incomingSessionId);
      if (sess.terminated) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(jsonRpcError(null, -32001, 'Session terminated')));
        return;
      }
    }

    const sessionCtx = { assignedSessionId: null };
    const isBatch = Array.isArray(body);
    const messages = isBatch ? body : [body];

    if (messages.length === 0) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(jsonRpcError(null, -32600, 'Empty batch')));
      return;
    }

    const responses = [];
    for (const msg of messages) {
      const { response, isNotification } = await this._handleSingleMessage(msg, sessionCtx, authInfo.userId);
      if (!isNotification && response) {
        responses.push(response);
      }
    }

    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Mcp-Session-Id'
    };
    if (sessionCtx.assignedSessionId) {
      headers['Mcp-Session-Id'] = sessionCtx.assignedSessionId;
    } else if (incomingSessionId) {
      headers['Mcp-Session-Id'] = incomingSessionId;
    }

    if (responses.length === 0) {
      res.writeHead(202, headers);
      res.end();
      return;
    }

    res.writeHead(200, headers);
    res.end(JSON.stringify(isBatch ? responses : responses[0]));
  }

  handleGet(req, res) {
    const accept = String(req.headers.accept || '');
    if (!accept.includes('text/event-stream')) {
      res.writeHead(405, {
        'Content-Type': 'application/json; charset=utf-8',
        Allow: 'POST, DELETE, OPTIONS'
      });
      res.end(JSON.stringify({ error: 'Method Not Allowed. Send POST for MCP JSON-RPC or Accept: text/event-stream.' }));
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });
    res.write(': connected\n\n');

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch (_err) {
        clearInterval(heartbeat);
      }
    }, 25000);
    if (typeof heartbeat.unref === 'function') heartbeat.unref();

    req.on('close', () => clearInterval(heartbeat));
  }

  handleDelete(req, res) {
    const sessionId = req.headers['mcp-session-id'];
    if (!sessionId) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Missing Mcp-Session-Id header' }));
      return;
    }
    const deleted = this.sessions.delete(sessionId);
    if (!deleted) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Session not found' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, terminated: sessionId }));
  }
}

module.exports = {
  McpHandler,
  SUPPORTED_VERSIONS
};
