const crypto = require('crypto');
const zlib = require('zlib');
const Core = require('../shared/handoff-core');
const { TOOLS, PROMPTS, executeTool, getPromptMessages } = require('./mcp-tools');

const SUPPORTED_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ACTIVE_SESSIONS = 2000;
const MAX_BATCH_SIZE = 50;
const COMPRESS_MIN_BYTES = 1024;

// Pre-allocated static payloads to avoid per-request object creation
const TOOLS_LIST_RESULT = Object.freeze({ tools: TOOLS });
const PROMPTS_LIST_RESULT = Object.freeze({ prompts: PROMPTS });
const RESOURCE_TEMPLATES_RESULT = Object.freeze({
  resourceTemplates: [
    {
      uriTemplate: 'switchconvo://slots/{slot}',
      name: 'Grabbed Conversation Slot',
      description: 'Read a grabbed conversation slot (or "latest") as an isolated continuation markdown document.',
      mimeType: 'text/markdown'
    }
  ]
});
const SERVER_CAPABILITIES = Object.freeze({
  tools: { listChanged: false },
  prompts: { listChanged: false },
  resources: { subscribe: false, listChanged: false }
});
const SERVER_INFO = Object.freeze({
  name: 'switchconvo-mcp',
  title: 'SwitchConvo — Cross-AI Conversation Handoff',
  version: '2.1.0'
});
const SERVER_INSTRUCTIONS =
  'Commands: call grab_conversation ONLY on "convo grab this" (current chat, artifacts, decisions only — no global memory); call continue_conversation ONLY on "convo continue" (never on plain "continue").';

const READ_ONLY_METHODS = new Set([
  'ping',
  'tools/list',
  'prompts/list',
  'prompts/get',
  'resources/list',
  'resources/templates/list',
  'resources/read'
]);

function isParallelizableMessage(msg) {
  if (!msg || typeof msg !== 'object' || typeof msg.method !== 'string') return false;
  if (READ_ONLY_METHODS.has(msg.method)) return true;
  if (msg.method === 'tools/call') {
    const name = msg.params && msg.params.name;
    if (name === 'list_grabbed_conversations' || name === 'search_conversations') return true;
    if (name === 'continue_conversation' && !(msg.params.arguments && msg.params.arguments.consume === true)) {
      return true;
    }
  }
  return false;
}

function sendJsonPayload(req, res, statusCode, headers, payloadObj) {
  const jsonStr = JSON.stringify(payloadObj);
  const acceptEnc = String((req && req.headers && req.headers['accept-encoding']) || '');
  if (jsonStr.length >= COMPRESS_MIN_BYTES && acceptEnc.includes('gzip')) {
    const compressed = zlib.gzipSync(Buffer.from(jsonStr, 'utf8'), { level: 6 });
    res.writeHead(statusCode, {
      ...headers,
      'Content-Encoding': 'gzip',
      Vary: 'Accept-Encoding',
      'Content-Length': compressed.length
    });
    res.end(compressed);
    return;
  }
  const buf = Buffer.from(jsonStr, 'utf8');
  res.writeHead(statusCode, {
    ...headers,
    'Content-Length': buf.length
  });
  res.end(buf);
}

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
    this.sessions = new Map(); // sessionId -> { userId, protocolVersion, createdAt, terminated }
  }

  _negotiateVersion(requested) {
    if (SUPPORTED_VERSIONS.includes(requested)) return requested;
    return SUPPORTED_VERSIONS[0];
  }

  _pruneSessions(now = Date.now()) {
    if (this.sessions.size < MAX_ACTIVE_SESSIONS) return;
    for (const [sid, sess] of this.sessions.entries()) {
      if (now - (sess.lastActivityAt || sess.createdAt) > SESSION_TTL_MS || sess.terminated) {
        this.sessions.delete(sid);
      }
    }
    // Enforce hard cap by evicting oldest sessions if still over limit
    if (this.sessions.size >= MAX_ACTIVE_SESSIONS) {
      const overflow = this.sessions.size - MAX_ACTIVE_SESSIONS + 1;
      let removed = 0;
      for (const sid of this.sessions.keys()) {
        this.sessions.delete(sid);
        if (++removed >= overflow) break;
      }
    }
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

    if (msg.params !== undefined && (msg.params === null || typeof msg.params !== 'object' || Array.isArray(msg.params))) {
      return {
        isNotification,
        response: jsonRpcError(msg.id, -32602, 'Invalid params: expected object')
      };
    }

    const params = msg.params || {};

    switch (msg.method) {
      case 'initialize': {
        this._pruneSessions();
        const protocolVersion = this._negotiateVersion(params.protocolVersion);
        const sessionId = crypto.randomUUID();
        const now = Date.now();
        this.sessions.set(sessionId, {
          sessionId,
          userId,
          protocolVersion,
          createdAt: now,
          lastActivityAt: now,
          terminated: false
        });
        sessionCtx.assignedSessionId = sessionId;
        sessionCtx.protocolVersion = protocolVersion;
        const serverInfo = sessionCtx.baseUrl
          ? {
              ...SERVER_INFO,
              icons: [{ src: `${sessionCtx.baseUrl}/switchconvo-logo.jpg`, mimeType: 'image/jpeg' }]
            }
          : SERVER_INFO;
        return {
          isNotification,
          response: jsonRpcResult(msg.id, {
            protocolVersion,
            capabilities: SERVER_CAPABILITIES,
            serverInfo,
            instructions: SERVER_INSTRUCTIONS
          })
        };
      }

      case 'ping':
        return { isNotification, response: jsonRpcResult(msg.id, {}) };

      case 'tools/list':
        return { isNotification, response: jsonRpcResult(msg.id, TOOLS_LIST_RESULT) };

      case 'tools/call': {
        const toolName = params.name;
        if (
          params.arguments !== undefined &&
          (params.arguments === null || typeof params.arguments !== 'object' || Array.isArray(params.arguments))
        ) {
          return {
            isNotification,
            response: jsonRpcError(msg.id, -32602, 'Invalid params: tool arguments must be an object')
          };
        }
        const toolArgs = params.arguments || {};
        const result = await executeTool(this.store, userId, toolName, toolArgs);
        if (!result) {
          return { isNotification, response: jsonRpcError(msg.id, -32601, `Unknown tool: ${toolName}`) };
        }
        return { isNotification, response: jsonRpcResult(msg.id, result) };
      }

      case 'prompts/list':
        return { isNotification, response: jsonRpcResult(msg.id, PROMPTS_LIST_RESULT) };

      case 'prompts/get': {
        if (
          params.arguments !== undefined &&
          (params.arguments === null || typeof params.arguments !== 'object' || Array.isArray(params.arguments))
        ) {
          return {
            isNotification,
            response: jsonRpcError(msg.id, -32602, 'Invalid params: prompt arguments must be an object')
          };
        }
        const promptData = getPromptMessages(params.name, params.arguments || {});
        if (!promptData) {
          return { isNotification, response: jsonRpcError(msg.id, -32602, `Unknown prompt: ${params.name}`) };
        }
        return { isNotification, response: jsonRpcResult(msg.id, promptData) };
      }

      case 'resources/list': {
        const slots = await this.store.listSlots(userId);
        const resources = slots.map((s) => ({
          uri: `switchconvo://slots/${s.slot}`,
          name: s.title ? `${s.slot} — ${s.title}` : `Slot: ${s.slot}`,
          description: `${Core.getPlatformMeta(s.sourcePlatform).label} (${s.messageCount} msgs, v${s.revision || 1})`,
          mimeType: 'text/markdown'
        }));
        return { isNotification, response: jsonRpcResult(msg.id, { resources }) };
      }

      case 'resources/templates/list': {
        return {
          isNotification,
          response: jsonRpcResult(msg.id, RESOURCE_TEMPLATES_RESULT)
        };
      }

      case 'resources/read': {
        const uri = String(params.uri || '');
        const match = uri.match(/^(?:switchconvo|brainer):\/\/slots\/([^/?#]+)$/i);
        if (!match) {
          return { isNotification, response: jsonRpcError(msg.id, -32602, `Invalid resource URI: ${uri}`) };
        }
        let slotName;
        try {
          slotName = decodeURIComponent(match[1]);
        } catch (_err) {
          return { isNotification, response: jsonRpcError(msg.id, -32602, 'Invalid resource URI encoding') };
        }
        const record = await this.store.getSlot(userId, slotName);
        if (!record) {
          return { isNotification, response: jsonRpcError(msg.id, -32002, `Slot not found: ${slotName}`) };
        }
        const text = Core.buildContinuationPrompt(record, {});
        return {
          isNotification,
          response: jsonRpcResult(msg.id, {
            contents: [
              {
                uri: `switchconvo://slots/${record.slot}`,
                mimeType: 'text/markdown',
                text
              }
            ]
          })
        };
      }

      default:
        return {
          isNotification,
          response: jsonRpcError(msg.id, -32601, `Method not found: ${msg.method}`)
        };
    }
  }

  async _safeHandleBatchMessage(msg, sessionCtx, userId) {
    try {
      return await this._handleSingleMessage(msg, sessionCtx, userId);
    } catch (err) {
      console.error('[switchconvo] MCP batch item error:', err && err.code ? `${err.code}: ${err.message}` : err);
      const hasId =
        msg &&
        typeof msg === 'object' &&
        Object.prototype.hasOwnProperty.call(msg, 'id') &&
        msg.id !== null &&
        msg.id !== undefined;
      return {
        isNotification: !hasId,
        response: hasId ? jsonRpcError(msg.id, -32603, 'Internal error') : null
      };
    }
  }

  async handlePost(req, res, body, authInfo, baseUrl = '') {
    const incomingSessionId = req.headers['mcp-session-id'];
    let activeProtocolVersion = req.headers['mcp-protocol-version'] || null;

    if (incomingSessionId && this.sessions.has(incomingSessionId)) {
      const sess = this.sessions.get(incomingSessionId);
      if (sess.terminated || (sess.userId && authInfo.userId && sess.userId !== authInfo.userId)) {
        res.writeHead(404, {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff'
        });
        res.end(JSON.stringify(jsonRpcError(null, -32001, 'Session terminated')));
        return;
      }
      sess.lastActivityAt = Date.now();
      activeProtocolVersion = sess.protocolVersion;
    }

    const sessionCtx = { assignedSessionId: null, protocolVersion: activeProtocolVersion, baseUrl };
    const isBatch = Array.isArray(body);
    const messages = isBatch ? body : [body];

    if (messages.length === 0) {
      res.writeHead(400, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(JSON.stringify(jsonRpcError(null, -32600, 'Empty batch')));
      return;
    }

    if (isBatch && messages.length > MAX_BATCH_SIZE) {
      res.writeHead(400, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(JSON.stringify(jsonRpcError(null, -32600, `Batch size exceeds maximum limit of ${MAX_BATCH_SIZE}`)));
      return;
    }

    const responses = [];
    if (isBatch && messages.length > 1 && messages.every(isParallelizableMessage)) {
      const results = await Promise.all(
        messages.map((msg) => this._safeHandleBatchMessage(msg, sessionCtx, authInfo.userId))
      );
      for (const { response, isNotification } of results) {
        if (!isNotification && response) responses.push(response);
      }
    } else if (isBatch) {
      for (const msg of messages) {
        const { response, isNotification } = await this._safeHandleBatchMessage(msg, sessionCtx, authInfo.userId);
        if (!isNotification && response) {
          responses.push(response);
        }
      }
    } else {
      const { response, isNotification } = await this._handleSingleMessage(messages[0], sessionCtx, authInfo.userId);
      if (!isNotification && response) {
        responses.push(response);
      }
    }

    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version',
      'X-Content-Type-Options': 'nosniff'
    };
    if (sessionCtx.assignedSessionId) {
      headers['Mcp-Session-Id'] = sessionCtx.assignedSessionId;
    } else if (incomingSessionId) {
      headers['Mcp-Session-Id'] = incomingSessionId;
    }
    if (sessionCtx.protocolVersion) {
      headers['Mcp-Protocol-Version'] = sessionCtx.protocolVersion;
    }

    if (responses.length === 0) {
      res.writeHead(202, headers);
      res.end();
      return;
    }

    sendJsonPayload(req, res, 200, headers, isBatch ? responses : responses[0]);
  }

  handleGet(req, res, authInfo = null) {
    const accept = String(req.headers.accept || '');
    if (!accept.includes('text/event-stream')) {
      res.writeHead(405, {
        'Content-Type': 'application/json; charset=utf-8',
        Allow: 'POST, DELETE, OPTIONS',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(JSON.stringify({ error: 'Method Not Allowed. Send POST for MCP JSON-RPC or Accept: text/event-stream.' }));
      return;
    }

    const incomingSessionId = req.headers['mcp-session-id'];
    if (incomingSessionId && this.sessions.has(incomingSessionId)) {
      const sess = this.sessions.get(incomingSessionId);
      if (sess.terminated || (sess.userId && authInfo && authInfo.userId && sess.userId !== authInfo.userId)) {
        res.writeHead(404, {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff'
        });
        res.end(JSON.stringify({ error: 'Session not found' }));
        return;
      }
      sess.lastActivityAt = Date.now();
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff'
    });
    res.write(': connected\n\n');

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      clearInterval(heartbeat);
    };

    const heartbeat = setInterval(() => {
      if (res.writableEnded || res.destroyed) {
        cleanup();
        return;
      }
      try {
        res.write(': ping\n\n');
      } catch (_err) {
        cleanup();
      }
    }, 25000);
    if (typeof heartbeat.unref === 'function') heartbeat.unref();

    req.on('close', cleanup);
    req.on('error', cleanup);
    res.on('close', cleanup);
    res.on('error', cleanup);
  }

  handleDelete(req, res, authInfo = null) {
    const sessionId = req.headers['mcp-session-id'];
    if (!sessionId) {
      res.writeHead(400, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(JSON.stringify({ error: 'Missing Mcp-Session-Id header' }));
      return;
    }
    const sess = this.sessions.get(sessionId);
    if (!sess || sess.terminated || (sess.userId && authInfo && authInfo.userId && sess.userId !== authInfo.userId)) {
      res.writeHead(404, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(JSON.stringify({ error: 'Session not found' }));
      return;
    }
    sess.terminated = true;
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(JSON.stringify({ ok: true, terminated: sessionId }));
  }
}

module.exports = {
  McpHandler,
  SUPPORTED_VERSIONS
};
