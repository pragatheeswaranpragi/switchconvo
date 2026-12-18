const crypto = require('crypto');
const zlib = require('zlib');
const util = require('util');
const Core = require('../shared/handoff-core');
const { TOOLS, PROMPTS, executeTool, getPromptMessages } = require('./mcp-tools');
const { runWithConcurrency, withTimeout } = require('./resilience');

const gzipAsync = util.promisify(zlib.gzip);

const SUPPORTED_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ACTIVE_SESSIONS = 2000;
const MAX_BATCH_SIZE = 50;
const MAX_PARALLEL_BATCH_CONCURRENCY = 8;
const DEFAULT_TOOL_TIMEOUT_MS = 15_000;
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
  title: 'SwitchConvo',
  version: '2.1.0'
});
const SERVER_INSTRUCTIONS =
  'Commands: call grab_conversation on "switchconvo grab" (or "switchconvo grab project" in IDEs/CLIs with git repo, touched_files, task_plan, diagnostics, and optional patch); call continue_conversation on "switchconvo continue" (or "switchconvo continue team:<slug>/<slot>", "switchconvo continue share:<code>", never on plain "continue"); call share_conversation on "switchconvo share"; call list_grabbed_conversations on "switchconvo list" (with optional team) and search_conversations on "switchconvo search"; use create_team, join_team, list_teams for shared team vaults.';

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
    if (name === 'list_grabbed_conversations' || name === 'search_conversations' || name === 'list_teams') return true;
    if (name === 'continue_conversation') {
      const a = msg.params && msg.params.arguments;
      const slotStr = String((a && a.slot) || '').trim();
      const isMutating = Boolean(
        a &&
          (a.consume === true ||
            a.share_code ||
            a.shareCode ||
            /^share:/i.test(slotStr) ||
            /^sc_[a-f0-9]+_[a-f0-9]+$/i.test(slotStr))
      );
      if (!isMutating) return true;
    }
  }
  return false;
}

async function sendJsonPayload(req, res, statusCode, headers, payloadObj) {
  const jsonStr = JSON.stringify(payloadObj);
  const acceptEnc = String((req && req.headers && req.headers['accept-encoding']) || '');
  if (jsonStr.length >= COMPRESS_MIN_BYTES && acceptEnc.includes('gzip')) {
    const compressed = await gzipAsync(Buffer.from(jsonStr, 'utf8'), { level: 6 });
    if (res.headersSent || res.writableEnded) return;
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
  if (res.headersSent || res.writableEnded) return;
  res.writeHead(statusCode, {
    ...headers,
    'Content-Length': buf.length
  });
  res.end(buf);
}

function requiredScopeForMethod(method) {
  if (typeof method !== 'string') return null;
  if (method.startsWith('tools/')) return 'mcp:tools';
  if (method.startsWith('prompts/')) return 'mcp:prompts';
  if (method.startsWith('resources/')) return 'mcp:resources';
  return null;
}

function hasRequiredScope(authInfo, neededScope) {
  if (!neededScope) return true;
  if (!authInfo || !authInfo.scope) return true; // Backward compatible when token carries no explicit scope
  const scopes = String(authInfo.scope)
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (scopes.length === 0 || scopes.includes('*') || scopes.includes('mcp:*')) return true;
  return scopes.includes(neededScope);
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
  constructor({ store, metrics = null, logger = null, idempotency = null, toolTimeoutMs = DEFAULT_TOOL_TIMEOUT_MS, maxGrabTokens = 0 } = {}) {
    this.store = store;
    this.metrics = metrics;
    this.logger = logger;
    this.idempotency = idempotency;
    this.toolTimeoutMs = Number(toolTimeoutMs) > 0 ? Number(toolTimeoutMs) : DEFAULT_TOOL_TIMEOUT_MS;
    this.maxGrabTokens = Number(maxGrabTokens) > 0 ? Number(maxGrabTokens) : 0;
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

    const neededScope = requiredScopeForMethod(msg.method);
    if (!hasRequiredScope(sessionCtx.authInfo, neededScope)) {
      return {
        isNotification,
        response: jsonRpcError(msg.id, -32003, `Insufficient scope: requires "${neededScope}"`)
      };
    }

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
        const startMs = Date.now();
        let result;
        try {
          result = await withTimeout(
            executeTool(this.store, userId, toolName, toolArgs, {
              baseUrl: sessionCtx.baseUrl || '',
              metrics: this.metrics,
              logger: this.logger,
              idempotency: this.idempotency,
              requestId: sessionCtx.requestId || '',
              maxGrabTokens: this.maxGrabTokens
            }),
            this.toolTimeoutMs,
            `Tool "${toolName}" timed out after ${this.toolTimeoutMs}ms`
          );
        } catch (err) {
          if (this.metrics) this.metrics.recordToolCall(String(toolName || 'unknown'), true, Date.now() - startMs);
          if (err && err.code === 'OPERATION_TIMEOUT') {
            return { isNotification, response: jsonRpcError(msg.id, -32004, err.message) };
          }
          throw err;
        }
        if (!result) {
          if (this.metrics) this.metrics.recordToolCall(String(toolName || 'unknown'), true, Date.now() - startMs);
          return { isNotification, response: jsonRpcError(msg.id, -32601, `Unknown tool: ${toolName}`) };
        }
        if (this.metrics) {
          this.metrics.recordToolCall(String(toolName), Boolean(result.isError), Date.now() - startMs);
        }
        if (result.structuredContent && Number.isFinite(result.structuredContent.estimatedTokens)) {
          sessionCtx.totalTokens = (sessionCtx.totalTokens || 0) + result.structuredContent.estimatedTokens;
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

  async handlePost(req, res, body, authInfo, baseUrl = '', extraContext = {}) {
    const incomingSessionId = req.headers['mcp-session-id'];
    let activeProtocolVersion = req.headers['mcp-protocol-version'] || null;

    if (incomingSessionId) {
      let terminatedRemotely = false;
      if (this.store && typeof this.store.isSessionTerminated === 'function') {
        try {
          terminatedRemotely = await this.store.isSessionTerminated(incomingSessionId);
        } catch (_err) {
          terminatedRemotely = false;
        }
      }
      if (terminatedRemotely) {
        res.writeHead(404, {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          ...(extraContext.extraHeaders || {})
        });
        res.end(JSON.stringify(jsonRpcError(null, -32001, 'Session terminated')));
        return;
      }
    }

    if (incomingSessionId && this.sessions.has(incomingSessionId)) {
      const sess = this.sessions.get(incomingSessionId);
      if (sess.terminated || (sess.userId && authInfo.userId && sess.userId !== authInfo.userId)) {
        res.writeHead(404, {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          ...(extraContext.extraHeaders || {})
        });
        res.end(JSON.stringify(jsonRpcError(null, -32001, 'Session terminated')));
        return;
      }
      sess.lastActivityAt = Date.now();
      activeProtocolVersion = sess.protocolVersion;
    }

    const sessionCtx = {
      assignedSessionId: null,
      protocolVersion: activeProtocolVersion,
      baseUrl,
      authInfo,
      requestId: extraContext.requestId || '',
      totalTokens: 0
    };
    const isBatch = Array.isArray(body);
    const messages = isBatch ? body : [body];

    if (messages.length === 0) {
      res.writeHead(400, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        ...(extraContext.extraHeaders || {})
      });
      res.end(JSON.stringify(jsonRpcError(null, -32600, 'Empty batch')));
      return;
    }

    if (isBatch && messages.length > MAX_BATCH_SIZE) {
      res.writeHead(400, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        ...(extraContext.extraHeaders || {})
      });
      res.end(JSON.stringify(jsonRpcError(null, -32600, `Batch size exceeds maximum limit of ${MAX_BATCH_SIZE}`)));
      return;
    }

    const responses = [];
    if (isBatch && messages.length > 1 && messages.every(isParallelizableMessage)) {
      const results = await runWithConcurrency(
        messages,
        MAX_PARALLEL_BATCH_CONCURRENCY,
        (msg) => this._safeHandleBatchMessage(msg, sessionCtx, authInfo.userId)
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
      'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version, X-Request-Id, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-SwitchConvo-Tokens, X-Idempotency-Replayed, Server-Timing',
      'X-Content-Type-Options': 'nosniff',
      ...(extraContext.extraHeaders || {})
    };
    if (sessionCtx.assignedSessionId) {
      headers['Mcp-Session-Id'] = sessionCtx.assignedSessionId;
    } else if (incomingSessionId) {
      headers['Mcp-Session-Id'] = incomingSessionId;
    }
    if (sessionCtx.protocolVersion) {
      headers['Mcp-Protocol-Version'] = sessionCtx.protocolVersion;
    }
    if (sessionCtx.totalTokens > 0) {
      headers['X-SwitchConvo-Tokens'] = String(sessionCtx.totalTokens);
    }

    if (responses.length === 0) {
      res.writeHead(202, headers);
      res.end();
      return;
    }

    await sendJsonPayload(req, res, 200, headers, isBatch ? responses : responses[0]);
  }

  handleGet(req, res, authInfo = null) {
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

    // Per MCP Streamable HTTP spec (2025-06-18), servers that do not push
    // unsolicited server-to-client SSE notifications return 405 on GET /mcp.
    res.writeHead(405, {
      'Content-Type': 'application/json; charset=utf-8',
      Allow: 'POST, DELETE, OPTIONS',
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(JSON.stringify({ error: 'Method Not Allowed. This server uses stateless POST for MCP JSON-RPC.' }));
  }

  async handleDelete(req, res, authInfo = null) {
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
    if (this.store && typeof this.store.markSessionTerminated === 'function') {
      try {
        await this.store.markSessionTerminated(sessionId, Math.ceil(SESSION_TTL_MS / 1000));
      } catch (_err) {
        // Non-fatal
      }
    }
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
