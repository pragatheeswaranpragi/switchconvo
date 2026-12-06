const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL, URLSearchParams } = require('url');
const { createSlotStore } = require('./store');
const { AuthManager } = require('./auth');
const { McpHandler, SUPPORTED_VERSIONS } = require('./mcp-handler');

const DIST_CANDIDATES = [
  path.resolve(__dirname, '..', 'dist'),
  path.resolve(process.cwd(), 'dist')
];

let cachedDistDir = null;

function resolveDistDir() {
  if (cachedDistDir !== null) return cachedDistDir;
  for (const dir of DIST_CANDIDATES) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      cachedDistDir = dir;
      return dir;
    }
  }
  return DIST_CANDIDATES[0];
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2'
};

function tryServeDistFile(res, relPath, isHtml = false) {
  const distDir = resolveDistDir();
  const safePath = path.resolve(distDir, relPath.replace(/^\/+/, ''));
  if (!safePath.startsWith(distDir + path.sep) && safePath !== distDir) {
    return false;
  }
  if (!fs.existsSync(safePath) || !fs.statSync(safePath).isFile()) {
    return false;
  }
  const ext = path.extname(safePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const headers = {
    'Content-Type': contentType,
    'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=31536000, immutable',
    ...BASE_SECURITY_HEADERS
  };
  if (isHtml) {
    headers['Content-Security-Policy'] =
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'";
  }
  res.writeHead(200, headers);
  fs.createReadStream(safePath).pipe(res);
  return true;
}

const APP_VERSION = '2.1.0';
const DEFAULT_PORT = Number(process.env.PORT || 3847);
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
};

function sendJson(res, statusCode, data, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
    ...BASE_SECURITY_HEADERS,
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function sendHtml(res, statusCode, html, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy':
      "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data:; form-action 'self' https: http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'",
    ...BASE_SECURITY_HEADERS,
    ...extraHeaders
  });
  res.end(html);
}

function sendRateLimited(res, retryAfterSec) {
  sendJson(
    res,
    429,
    {
      error: 'too_many_requests',
      message: `Rate limit exceeded. Retry in ${retryAfterSec}s.`
    },
    { 'Retry-After': String(retryAfterSec) }
  );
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

function buildHealthReport(auth, store) {
  const authDiag = auth.getDiagnostics();
  const storeDiag = typeof store.getDiagnostics === 'function'
    ? store.getDiagnostics()
    : { backend: 'custom', persistent: true, encryptedAtRest: false };

  const warnings = [];
  if (process.env.VERCEL && !authDiag.secretConfigured) {
    warnings.push('Set SWITCHCONVO_AUTH_SECRET in your environment variables so OAuth tokens persist across cold starts.');
  }
  if (process.env.VERCEL && storeDiag.backend !== 'redis') {
    warnings.push('Connect Upstash Redis / Vercel KV so grabbed conversations persist across all serverless instances.');
  }

  return {
    ok: true,
    status: warnings.length === 0 ? 'healthy' : 'needs-env-config',
    service: 'switchconvo-mcp',
    version: APP_VERSION,
    protocol: 'mcp-streamable-http',
    supportedProtocolVersions: SUPPORTED_VERSIONS,
    authRequired: auth.requireAuth,
    auth: authDiag,
    storage: storeDiag,
    warnings
  };
}

function renderDashboardHtml(baseUrl, auth, store) {
  const mcpUrl = `${baseUrl}/mcp`;
  const health = buildHealthReport(auth, store);
  const social = health.auth.socialProviders;
  const authBadge = !auth.requireAuth
    ? 'Open Mode (Local Dev)'
    : social.length > 0
      ? `OAuth 2.1 + ${social.map((p) => p[0].toUpperCase() + p.slice(1)).join('/')} SSO`
      : health.auth.pinProtected
        ? 'OAuth 2.1 + PKCE + PIN'
        : 'OAuth 2.1 + PKCE';

  const warningHtml =
    health.warnings.length > 0
      ? `<div class="warn"><strong>Production Checklist:</strong><ul>${health.warnings
          .map((w) => `<li>${w}</li>`)
          .join('')}</ul></div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SwitchConvo — Cloud MCP Connector</title>
  <style>
    :root { --bg:#090d16; --card:#121927; --border:#24324a; --text:#eef2f8; --muted:#94a3b8; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.55; padding:28px 16px; }
    .wrap { max-width:740px; margin:0 auto; }
    .hero { margin-bottom:22px; }
    .hero h1 { margin:0 0 6px; font-size:26px; letter-spacing:-0.02em; }
    .hero p { margin:0; color:var(--muted); font-size:14px; }
    .badges { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
    .pill { display:inline-block; font-size:12px; font-weight:600; padding:3px 10px; border-radius:999px; background:rgba(34,197,94,.14); color:#86efac; border:1px solid rgba(34,197,94,.32); }
    .pill.blue { background:rgba(59,130,246,.14); color:#93c5fd; border-color:rgba(59,130,246,.32); }
    .card { background:var(--card); border:1px solid var(--border); border-radius:16px; padding:20px; margin-bottom:16px; }
    .card h2 { margin:0 0 10px; font-size:16px; }
    .url-box { display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin:10px 0; }
    code { background:#0a0f18; border:1px solid #26344b; padding:5px 9px; border-radius:8px; font-size:13px; color:#93c5fd; word-break:break-all; }
    pre { background:#0a0f18; border:1px solid #26344b; padding:12px; border-radius:10px; overflow-x:auto; font-size:12.5px; color:#cbd5e1; margin:8px 0 0; }
    .btn { border:1px solid #3b82f6; background:#1d4ed8; color:#fff; border-radius:8px; padding:6px 12px; font-size:12px; font-weight:600; cursor:pointer; }
    .warn { background:rgba(245,158,11,.12); border:1px solid rgba(245,158,11,.38); color:#fde68a; border-radius:12px; padding:12px 16px; margin-bottom:16px; font-size:13px; }
    .warn ul { margin:6px 0 0; padding-left:18px; }
    ol { margin:8px 0 0; padding-left:20px; color:#cbd5e1; font-size:14px; }
    li { margin-bottom:7px; }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="hero">
      <h1>SwitchConvo MCP v${APP_VERSION}</h1>
      <p>Production Streamable HTTP MCP Server for Bidirectional Conversation-Only Handoff across Claude, Gemini, ChatGPT, Cursor &amp; Antigravity</p>
      <div class="badges">
        <span class="pill">Online · ${authBadge}</span>
        <span class="pill blue">Storage: ${health.storage.backend}${health.storage.encryptedAtRest ? ' (AES-256-GCM)' : ''}</span>
        <span class="pill blue">MCP 2025-06-18 · Tools + Prompts + Resources</span>
      </div>
    </div>

    ${warningHtml}

    <section class="card">
      <h2>Remote MCP Endpoint</h2>
      <div class="url-box">
        <code id="mcp-url">${mcpUrl}</code>
        <button class="btn" onclick="navigator.clipboard.writeText('${mcpUrl}');this.textContent='Copied!';setTimeout(()=>this.textContent='Copy URL',1500)">Copy URL</button>
      </div>
      <p style="font-size:13px;color:#94a3b8;margin:6px 0 0;">OAuth 2.1 Discovery: <code>${baseUrl}/.well-known/oauth-protected-resource</code> · Health: <code>${baseUrl}/api/health</code></p>
    </section>

    <section class="card">
      <h2>Connect on Web, Mobile &amp; IDE</h2>
      <ol>
        <li><strong>Claude (Web / Desktop / iOS &amp; Android):</strong> Open <em>Settings → Connectors → Add custom connector</em>, paste <code>${mcpUrl}</code>, and sign in via OAuth 2.1.</li>
        <li><strong>Gemini (Web &amp; Mobile):</strong> Open <em>Customization → Connected Services → Add custom MCP connector</em>, paste <code>${mcpUrl}</code>, and authorize.</li>
        <li><strong>Grab &amp; Continue:</strong> Say <code>"convo grab this"</code> in one AI, then open the other AI and say <code>"convo continue"</code> — transfers messages, code artifacts, and decisions with strict isolation.</li>
      </ol>
      <pre>{
  "mcpServers": {
    "switchconvo": {
      "url": "${mcpUrl}"
    }
  }
}</pre>
    </section>
  </main>
</body>
</html>`;
}

function createRequestHandler(options = {}) {
  const store = options.store || createSlotStore({ filePath: options.storePath });
  const auth = options.auth || new AuthManager({ store, ...(options.authOptions || {}) });
  if (!auth.store) auth.store = store;
  const mcp = new McpHandler({ store });

  return async function handleRequest(req, res) {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
        'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version, WWW-Authenticate',
        'Access-Control-Max-Age': '86400',
        ...BASE_SECURITY_HEADERS
      });
      res.end();
      return;
    }

    // Health & production readiness check
    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, buildHealthReport(auth, store));
      return;
    }

    // OAuth 2.1 + RFC 9728 Protected Resource Discovery
    if (
      req.method === 'GET' &&
      (pathname === '/.well-known/oauth-protected-resource' ||
        pathname === '/.well-known/oauth-protected-resource/mcp')
    ) {
      const meta = auth.handleProtectedResourceMetadata(req);
      sendJson(res, meta.status, meta.body);
      return;
    }

    // OAuth 2.1 Authorization Server Metadata + OpenID Discovery alias
    if (
      req.method === 'GET' &&
      (pathname === '/.well-known/oauth-authorization-server' ||
        pathname === '/.well-known/openid-configuration')
    ) {
      const meta = auth.handleAuthServerMetadata(req);
      sendJson(res, meta.status, meta.body);
      return;
    }

    // Stateless Dynamic Client Registration (RFC 7591)
    if (req.method === 'POST' && pathname === '/oauth/register') {
      const rl = auth.checkRateLimit(req, 'register');
      if (!rl.allowed) {
        sendRateLimited(res, rl.retryAfterSec);
        return;
      }
      try {
        const body = (await readJsonBody(req)) || {};
        const client = auth.registerClient(body);
        sendJson(res, 201, client);
      } catch (err) {
        sendJson(res, 400, { error: 'invalid_client_metadata', error_description: err.message });
      }
      return;
    }

    // Authorization Consent Screen (with 0-click silent SSO re-auth when browser session is active)
    if (req.method === 'GET' && pathname === '/oauth/authorize') {
      const autoResult = auth.tryAutoAuthorize(urlObj.searchParams, req);
      if (autoResult.auto) {
        const headers = { Location: autoResult.redirectTo, ...BASE_SECURITY_HEADERS };
        if (autoResult.setCookie) headers['Set-Cookie'] = autoResult.setCookie;
        res.writeHead(302, headers);
        res.end();
        return;
      }
      sendHtml(res, 200, auth.renderAuthorizePage(urlObj.searchParams, null, autoResult.session));
      return;
    }

    if (req.method === 'POST' && pathname === '/oauth/authorize') {
      const rl = auth.checkRateLimit(req, 'authorize');
      if (!rl.allowed) {
        sendRateLimited(res, rl.retryAfterSec);
        return;
      }
      try {
        const form = await readBodyParams(req);
        const result = auth.completeAuthorization(form, req);
        if (!result.ok) {
          sendHtml(res, result.status, auth.renderAuthorizePage(form, result.error, auth.getBrowserSession(req)));
          return;
        }
        const headers = { Location: result.redirectTo, ...BASE_SECURITY_HEADERS };
        if (result.setCookie) headers['Set-Cookie'] = result.setCookie;
        res.writeHead(302, headers);
        res.end();
      } catch (_err) {
        sendJson(res, 400, { error: 'invalid_request' });
      }
      return;
    }

    // Upstream Social OAuth Login (Google / GitHub)
    const loginMatch = pathname.match(/^\/oauth\/login\/(google|github)$/);
    if (req.method === 'GET' && loginMatch) {
      const result = auth.startSocialLogin(loginMatch[1], urlObj.searchParams, req);
      if (!result.ok) {
        sendJson(res, result.status, { error: 'oauth_login_failed', error_description: result.error });
        return;
      }
      res.writeHead(302, { Location: result.redirectTo, ...BASE_SECURITY_HEADERS });
      res.end();
      return;
    }

    const callbackMatch = pathname.match(/^\/oauth\/callback\/(google|github)$/);
    if (req.method === 'GET' && callbackMatch) {
      const rl = auth.checkRateLimit(req, 'oauth_callback');
      if (!rl.allowed) {
        sendRateLimited(res, rl.retryAfterSec);
        return;
      }
      try {
        const result = await auth.handleSocialCallback(callbackMatch[1], urlObj.searchParams, req);
        if (!result.ok) {
          sendJson(res, result.status, { error: 'oauth_callback_failed', error_description: result.error });
          return;
        }
        const headers = { Location: result.redirectTo, ...BASE_SECURITY_HEADERS };
        if (result.setCookie) headers['Set-Cookie'] = result.setCookie;
        res.writeHead(302, headers);
        res.end();
      } catch (err) {
        sendJson(res, 502, { error: 'upstream_oauth_error', error_description: err.message });
      }
      return;
    }

    // OAuth 2.1 Token Endpoint (authorization_code & refresh_token rotation)
    if (req.method === 'POST' && pathname === '/oauth/token') {
      const rl = auth.checkRateLimit(req, 'token');
      if (!rl.allowed) {
        sendRateLimited(res, rl.retryAfterSec);
        return;
      }
      try {
        const params = await readBodyParams(req);
        const result = await auth.exchangeTokenAsync(params, req);
        sendJson(res, result.status, result.body, { 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      } catch (_err) {
        sendJson(res, 400, { error: 'invalid_request' });
      }
      return;
    }

    // OAuth 2.1 Token Revocation (RFC 7009)
    if (req.method === 'POST' && pathname === '/oauth/revoke') {
      try {
        const params = await readBodyParams(req);
        const result = await auth.revokeToken(params);
        sendJson(res, result.status, result.body, { 'Cache-Control': 'no-store' });
      } catch (_err) {
        sendJson(res, 400, { error: 'invalid_request' });
      }
      return;
    }

    // OIDC UserInfo endpoint (authenticated via OAuth Bearer token)
    if (req.method === 'GET' && pathname === '/oauth/userinfo') {
      const authResult = await auth.authenticateRequestAsync(req, null);
      if (!authResult.ok) {
        auth.sendUnauthorized(req, res);
        return;
      }
      sendJson(res, 200, auth.handleUserInfo(authResult), { 'Cache-Control': 'no-store' });
      return;
    }

    // Current browser SSO session status (for dashboard UI)
    if (req.method === 'GET' && pathname === '/oauth/session') {
      const session = auth.getBrowserSession(req);
      sendJson(
        res,
        200,
        session
          ? {
              authenticated: true,
              user: {
                sub: session.userId,
                name: session.displayName,
                email: session.email || undefined,
                provider: session.provider,
                autoApprove: session.autoApprove
              }
            }
          : { authenticated: false },
        { 'Cache-Control': 'no-store' }
      );
      return;
    }

    // Clear browser SSO session cookie
    if ((req.method === 'POST' || req.method === 'GET') && pathname === '/oauth/logout') {
      const clearCookie = auth.buildClearSessionCookieHeader(req);
      const redirectTo = urlObj.searchParams.get('redirect');
      if (redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')) {
        res.writeHead(302, {
          Location: redirectTo,
          'Set-Cookie': clearCookie,
          ...BASE_SECURITY_HEADERS
        });
        res.end();
        return;
      }
      sendJson(res, 200, { ok: true, signedOut: true }, { 'Set-Cookie': clearCookie, 'Cache-Control': 'no-store' });
      return;
    }

    // Personal Access Token Minting for CLI / IDE MCP Clients
    if (req.method === 'POST' && pathname === '/oauth/personal-token') {
      const rl = auth.checkRateLimit(req, 'personal_token');
      if (!rl.allowed) {
        sendRateLimited(res, rl.retryAfterSec);
        return;
      }
      try {
        const body = (await readJsonBody(req)) || {};
        const result = auth.mintPersonalAccessToken(body);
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
      const authResult = await auth.authenticateRequestAsync(req, urlToken);
      if (!authResult.ok) {
        auth.sendUnauthorized(req, res);
        return;
      }

      if (req.method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          const status = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
          sendJson(res, status, {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error' }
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

    // Built Vite landing page & static assets (falls back to built-in HTML dashboard if dist/ is absent)
    if (req.method === 'GET') {
      if (
        pathname === '/' ||
        pathname === '/index.html' ||
        pathname === '/docs' ||
        pathname === '/docs/'
      ) {
        if (tryServeDistFile(res, 'index.html', true)) return;
        sendHtml(res, 200, renderDashboardHtml(auth.getBaseUrl(req), auth, store));
        return;
      }
      if (pathname.startsWith('/assets/') || pathname === '/favicon.ico' || pathname === '/favicon.svg') {
        if (tryServeDistFile(res, pathname, false)) return;
      }
    }

    sendJson(res, 404, { error: 'NOT_FOUND' });
  };
}

function createSwitchConvoServer(options = {}) {
  const server = http.createServer(createRequestHandler(options));
  // Match Cloud Run / ALB 60s idle timeouts cleanly to prevent 502 keep-alive races
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  return server;
}

if (require.main === module) {
  const server = createSwitchConvoServer();
  server.listen(DEFAULT_PORT, '0.0.0.0', () => {
    console.log(`SwitchConvo MCP v${APP_VERSION} listening at http://localhost:${DEFAULT_PORT}`);
    console.log(`MCP Endpoint: http://localhost:${DEFAULT_PORT}/mcp`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down SwitchConvo MCP gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = {
  APP_VERSION,
  createSwitchConvoServer,
  createBrainerServer: createSwitchConvoServer,
  createRequestHandler
};
