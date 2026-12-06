const fs = require('fs');
const path = require('path');
const http = require('http');
const { URL, URLSearchParams } = require('url');
const { createSlotStore, DEFAULT_TTL_HOURS } = require('./store');
const { AuthManager } = require('./auth');
const { McpHandler } = require('./mcp-handler');
const Pages = require('./pages');

const DEFAULT_PORT = Number(process.env.PORT || 3847);
const MAX_BODY_BYTES = 300 * 1024; // 300 KB
const DEFAULT_MCP_RATE_LIMIT = 30; // requests per minute per user
const DEFAULT_OAUTH_RATE_LIMIT = 20; // requests per minute per IP

const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
};

const HTML_CSP =
  "default-src 'self'; style-src 'unsafe-inline'; script-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'";

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  res.writeHead(statusCode, {
    ...BASE_SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function sendHtml(res, statusCode, html, extraHeaders = {}) {
  res.writeHead(statusCode, {
    ...BASE_SECURITY_HEADERS,
    'Content-Security-Policy': HTML_CSP,
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(html);
}

function sendRedirect(res, location, extraHeaders = {}) {
  res.writeHead(302, {
    ...BASE_SECURITY_HEADERS,
    Location: location,
    ...extraHeaders
  });
  res.end();
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const contentLength = Number(req.headers && req.headers['content-length']);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      reject(new Error('PAYLOAD_TOO_LARGE'));
      req.resume();
      return;
    }
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readBodyParams(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return new URLSearchParams(req.body);
    if (req.body && typeof req.body === 'object') return new URLSearchParams(req.body);
  }
  const raw = await readRawBody(req);
  const contentType = String(req.headers['content-type'] || '');
  return contentType.includes('application/json')
    ? new URLSearchParams(JSON.parse(raw || '{}'))
    : new URLSearchParams(raw);
}

async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : null;
    if (Buffer.isBuffer(req.body)) {
      const txt = req.body.toString('utf8');
      return txt ? JSON.parse(txt) : null;
    }
    return req.body;
  }
  const raw = await readRawBody(req);
  return raw ? JSON.parse(raw) : null;
}

function createRequestHandler(options = {}) {
  const store = options.store || createSlotStore({ filePath: options.storePath });
  const auth = options.auth || new AuthManager({ store, ...(options.authOptions || {}) });
  if (!auth.store) auth.store = store;
  const mcp = new McpHandler({ store });

  const mcpRateLimit =
    options.mcpRateLimit !== undefined ? Number(options.mcpRateLimit) : DEFAULT_MCP_RATE_LIMIT;
  const oauthRateLimit =
    options.oauthRateLimit !== undefined ? Number(options.oauthRateLimit) : DEFAULT_OAUTH_RATE_LIMIT;

  async function checkRateLimit(res, key, limit) {
    if (!limit || limit <= 0 || typeof store.incrementRateLimit !== 'function') return true;
    const result = await store.incrementRateLimit(key, 60);
    if (result.count > limit) {
      sendJson(
        res,
        429,
        { error: 'rate_limit_exceeded', message: 'Too many requests. Please slow down and try again shortly.' },
        { 'Retry-After': String(result.retryAfterSec) }
      );
      return false;
    }
    return true;
  }

  return async function handleRequest(req, res) {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        ...BASE_SECURITY_HEADERS,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
        'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version',
        'Access-Control-Max-Age': '86400'
      });
      res.end();
      return;
    }

    // Health check
    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        service: 'switchconvo-ai-plugin',
        protocol: 'mcp-streamable-http',
        authRequired: auth.requireAuth,
        authMode: auth.getAuthModeLabel(),
        storageMode: store.mode || 'custom',
        encryptedAtRest: Boolean(store.encryptionSecret),
        maxUsers: auth.maxUsers
      });
      return;
    }

    // Branded icon for marketplace & MCP connectors
    if (req.method === 'GET' && pathname === '/icon.svg') {
      const iconPath = path.join(__dirname, '..', 'assets', 'icon.svg');
      try {
        const svg = fs.readFileSync(iconPath, 'utf8');
        res.writeHead(200, {
          ...BASE_SECURITY_HEADERS,
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(svg);
      } catch (_err) {
        sendJson(res, 404, { error: 'NOT_FOUND' });
      }
      return;
    }

    // Legal pages
    if (req.method === 'GET' && pathname === '/privacy') {
      sendHtml(res, 200, Pages.renderPrivacyPage({ ttlHours: DEFAULT_TTL_HOURS }));
      return;
    }

    if (req.method === 'GET' && pathname === '/terms') {
      sendHtml(res, 200, Pages.renderTermsPage({ maxUsers: auth.maxUsers }));
      return;
    }

    // Self-service Account & Data Portal
    if (req.method === 'GET' && pathname === '/account') {
      const session = auth.authenticateWebSession(req);
      const notice = urlObj.searchParams.get('notice') || '';
      if (!session) {
        const googleSignInUrl = auth.isGoogleAuthEnabled()
          ? auth.createGoogleAuthorizeUrl(req, { flow: 'account' })
          : '';
        sendHtml(
          res,
          200,
          Pages.renderAccountPage({
            userId: null,
            slots: [],
            googleSignInUrl,
            isGoogleAuth: auth.isGoogleAuthEnabled(),
            notice
          })
        );
        return;
      }

      const slots = await store.listSlots(session.userId);
      sendHtml(
        res,
        200,
        Pages.renderAccountPage({
          userId: session.userId,
          slots,
          googleSignInUrl: '',
          isGoogleAuth: auth.isGoogleAuthEnabled(),
          notice
        })
      );
      return;
    }

    if (req.method === 'POST' && pathname === '/account/drop') {
      const session = auth.authenticateWebSession(req);
      if (!session) {
        sendRedirect(res, '/account');
        return;
      }
      const form = await readBodyParams(req);
      const slot = form.get('slot') || 'all';
      await store.dropSlot(session.userId, slot);
      sendRedirect(res, `/account?notice=${encodeURIComponent(slot === 'all' ? 'All saved chats wiped.' : `Deleted slot "${slot}".`)}`);
      return;
    }

    if (req.method === 'POST' && pathname === '/account/revoke') {
      const session = auth.authenticateWebSession(req);
      if (!session) {
        sendRedirect(res, '/account');
        return;
      }
      await auth.bumpTokenVersion(session.userId);
      sendRedirect(res, `/account?notice=${encodeURIComponent('All connected AI tokens have been revoked.')}`);
      return;
    }

    if (req.method === 'POST' && pathname === '/account/delete') {
      const session = auth.authenticateWebSession(req);
      if (!session) {
        sendRedirect(res, '/account');
        return;
      }
      if (typeof store.deleteUserAccount === 'function') {
        await store.deleteUserAccount(session.userId);
      } else {
        await store.dropSlot(session.userId, 'all');
        await auth.bumpTokenVersion(session.userId);
      }
      sendRedirect(res, `/account?notice=${encodeURIComponent('Your account and all saved data have been deleted.')}`, {
        'Set-Cookie': auth.clearSessionCookie(req)
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/account/logout') {
      sendRedirect(res, '/account', { 'Set-Cookie': auth.clearSessionCookie(req) });
      return;
    }

    // OAuth 2.1 + RFC 9728 Discovery
    if (
      req.method === 'GET' &&
      (pathname === '/.well-known/oauth-protected-resource' ||
        pathname === '/.well-known/oauth-protected-resource/mcp')
    ) {
      const meta = auth.handleProtectedResourceMetadata(req);
      sendJson(res, meta.status, meta.body);
      return;
    }

    if (req.method === 'GET' && pathname === '/.well-known/oauth-authorization-server') {
      const meta = auth.handleAuthServerMetadata(req);
      sendJson(res, meta.status, meta.body);
      return;
    }

    // OAuth Endpoints (IP rate limited)
    if (pathname.startsWith('/oauth/')) {
      const okRate = await checkRateLimit(res, `oauth:${getClientIp(req)}`, oauthRateLimit);
      if (!okRate) return;
    }

    if (req.method === 'POST' && pathname === '/oauth/register') {
      try {
        const body = (await readJsonBody(req)) || {};
        const client = await auth.registerClient(body);
        sendJson(res, 201, client);
      } catch (err) {
        sendJson(res, 400, { error: 'invalid_client_metadata', message: err.message });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/oauth/authorize') {
      const clientId = urlObj.searchParams.get('client_id') || '';
      const redirectUri = urlObj.searchParams.get('redirect_uri') || '';
      const check = await auth.validateRedirectUri(clientId, redirectUri);
      if (!check.ok) {
        sendJson(res, 400, { error: 'invalid_request', error_description: check.error });
        return;
      }
      sendHtml(res, 200, auth.renderAuthorizePage(req, urlObj.searchParams));
      return;
    }

    if (req.method === 'POST' && pathname === '/oauth/authorize') {
      try {
        const form = await readBodyParams(req);
        const result = await auth.completeAuthorization(form);
        if (!result.ok) {
          sendHtml(res, result.status, auth.renderAuthorizePage(req, form, result.error));
          return;
        }
        sendRedirect(res, result.redirectTo);
      } catch (_err) {
        sendJson(res, 400, { error: 'invalid_request' });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/oauth/callback/google') {
      try {
        const result = await auth.handleGoogleCallback(req, urlObj.searchParams);
        if (!result.ok) {
          if (result.capFull) {
            sendHtml(res, 403, Pages.renderBetaFullPage({ maxUsers: result.maxUsers || auth.maxUsers }));
            return;
          }
          sendHtml(res, result.status || 400, auth.renderAuthorizePage(req, new URLSearchParams(), result.error));
          return;
        }
        const headers = result.setCookie ? { 'Set-Cookie': result.setCookie } : {};
        sendRedirect(res, result.redirectTo, headers);
      } catch (_err) {
        sendJson(res, 500, { error: 'server_error', message: 'Failed to complete Google sign-in.' });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/oauth/token') {
      try {
        const params = await readBodyParams(req);
        const result = await auth.exchangeCodeForToken(params);
        sendJson(res, result.status, result.body, { 'Cache-Control': 'no-store' });
      } catch (_err) {
        sendJson(res, 400, { error: 'invalid_request' });
      }
      return;
    }

    // Streamable HTTP MCP Endpoint: /mcp or /mcp/:token
    const mcpMatch = pathname.match(/^\/mcp(?:\/([^/]+))?$/);
    if (mcpMatch) {
      const urlToken = mcpMatch[1] ? decodeURIComponent(mcpMatch[1]) : null;
      const authResult = await auth.authenticateRequest(req, urlToken);
      if (!authResult.ok) {
        auth.sendUnauthorized(req, res);
        return;
      }

      const okRate = await checkRateLimit(res, `mcp:${authResult.userId}`, mcpRateLimit);
      if (!okRate) return;

      if (req.method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          const status = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
          sendJson(res, status, {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: status === 413 ? 'Payload too large (300 KB max)' : 'Parse error' }
          });
          return;
        }

        try {
          await mcp.handlePost(req, res, body, authResult);
        } catch (err) {
          sendJson(res, 500, {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32603, message: 'Internal error', data: err.message }
          });
        }
        return;
      }

      if (req.method === 'GET') {
        mcp.handleGet(req, res);
        return;
      }

      if (req.method === 'DELETE') {
        mcp.handleDelete(req, res);
        return;
      }

      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }

    // Landing setup guide
    if (req.method === 'GET' && pathname === '/') {
      sendHtml(
        res,
        200,
        Pages.renderLandingPage({
          baseUrl: auth.getBaseUrl(req),
          authMode: auth.getAuthModeLabel(),
          maxUsers: auth.maxUsers,
          ttlHours: DEFAULT_TTL_HOURS
        })
      );
      return;
    }

    sendJson(res, 404, { error: 'NOT_FOUND' });
  };
}

function createSwitchconvoServer(options = {}) {
  const server = http.createServer(createRequestHandler(options));
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  return server;
}

if (require.main === module) {
  const server = createSwitchconvoServer();
  server.listen(DEFAULT_PORT, '0.0.0.0', () => {
    console.log(`switchconvo Remote MCP AI Plugin listening at http://localhost:${DEFAULT_PORT}`);
    console.log(`MCP Endpoint: http://localhost:${DEFAULT_PORT}/mcp`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down switchconvo MCP gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = {
  createSwitchconvoServer,
  createRequestHandler
};
