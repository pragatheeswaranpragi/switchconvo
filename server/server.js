const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { URL, URLSearchParams } = require('url');
const Core = require('../shared/handoff-core');
const { createSlotStore } = require('./store');
const { AuthManager } = require('./auth');
const { McpHandler, SUPPORTED_VERSIONS } = require('./mcp-handler');
const { TieredRateLimiter, LoadShedder, IdempotencyManager } = require('./resilience');
const { StructuredLogger, MetricsRegistry, formatServerTiming, normalizeMetricRoute } = require('./observability');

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
  let stat;
  try {
    stat = fs.statSync(safePath);
  } catch (_err) {
    return false;
  }
  if (!stat.isFile()) {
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
  const stream = fs.createReadStream(safePath);
  let headersWritten = false;
  stream.on('open', () => {
    if (res.headersSent || res.writableEnded) {
      stream.destroy();
      return;
    }
    headersWritten = true;
    res.writeHead(200, headers);
    stream.pipe(res);
  });
  stream.on('error', (err) => {
    console.error('[switchconvo] Static file stream error:', err && err.code ? err.code : err);
    if (!headersWritten && !res.headersSent) {
      sendJson(res, 500, { error: 'internal_server_error', message: 'Failed to serve static asset.' });
    } else if (!res.writableEnded) {
      res.destroy();
    }
  });
  res.on('close', () => {
    if (!stream.destroyed) stream.destroy();
  });
  return true;
}

const SERVER_LOGO_PATH = path.resolve(__dirname, 'assets', 'switchconvo-logo.jpg');

function tryServeLogoAsset(res) {
  if (tryServeDistFile(res, 'switchconvo-logo.jpg', false)) return true;
  let stat;
  try {
    stat = fs.statSync(SERVER_LOGO_PATH);
  } catch (_err) {
    return false;
  }
  if (!stat.isFile()) return false;
  const stream = fs.createReadStream(SERVER_LOGO_PATH);
  let headersWritten = false;
  stream.on('open', () => {
    if (res.headersSent || res.writableEnded) {
      stream.destroy();
      return;
    }
    headersWritten = true;
    res.writeHead(200, {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*',
      ...BASE_SECURITY_HEADERS
    });
    stream.pipe(res);
  });
  stream.on('error', (err) => {
    console.error('[switchconvo] Logo asset stream error:', err && err.code ? err.code : err);
    if (!headersWritten && !res.headersSent) {
      sendJson(res, 500, { error: 'internal_server_error', message: 'Failed to serve logo asset.' });
    } else if (!res.writableEnded) {
      res.destroy();
    }
  });
  res.on('close', () => {
    if (!stream.destroyed) stream.destroy();
  });
  return true;
}

const APP_VERSION = '2.1.0';
const DEFAULT_PORT = Number(process.env.PORT || 3847);
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const BODY_READ_TIMEOUT_MS = 15_000; // 15 seconds

const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

function sendJson(res, statusCode, data, extraHeaders = {}) {
  if (res.headersSent || res.writableEnded) return;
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
  if (res.headersSent || res.writableEnded) return;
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

function sendBodyReadError(res, err, fallbackError = 'invalid_request') {
  if (err && err.message === 'CLIENT_ABORTED') return;
  if (err && err.message === 'PAYLOAD_TOO_LARGE') {
    sendJson(res, 413, { error: 'payload_too_large', message: 'Request body exceeds maximum allowed size.' });
    return;
  }
  if (err && err.message === 'BODY_READ_TIMEOUT') {
    sendJson(res, 408, { error: 'request_timeout', message: 'Timed out while reading request body.' });
    return;
  }
  sendJson(res, 400, { error: fallbackError });
}

function isTransientStorageError(err) {
  return Boolean(
    err &&
      err.name === 'StorageError' &&
      (err.code === 'STORAGE_UNAVAILABLE' ||
        err.code === 'STORAGE_TIMEOUT' ||
        err.code === 'STORAGE_RATE_LIMITED' ||
        err.code === 'STORAGE_CONFLICT')
  );
}

function sendRateLimited(res, retryAfterSec, extraHeaders = {}) {
  sendJson(
    res,
    429,
    {
      error: 'too_many_requests',
      message: `Rate limit exceeded. Retry in ${retryAfterSec}s.`
    },
    { 'Retry-After': String(retryAfterSec), ...extraHeaders }
  );
}

function readRawBody(req, timeoutMs = BODY_READ_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const contentLength = Number(req.headers && req.headers['content-length']);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      reject(new Error('PAYLOAD_TOO_LARGE'));
      req.resume();
      return;
    }
    let settled = false;
    let size = 0;
    const chunks = [];

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(value);
    };

    const timer = setTimeout(() => {
      finish(new Error('BODY_READ_TIMEOUT'));
      if (typeof req.destroy === 'function') req.destroy();
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        finish(new Error('PAYLOAD_TOO_LARGE'));
        if (typeof req.destroy === 'function') req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => finish(null, Buffer.concat(chunks).toString('utf8')));
    req.on('aborted', () => finish(new Error('CLIENT_ABORTED')));
    req.on('close', () => {
      if (!settled) finish(new Error('CLIENT_ABORTED'));
    });
    req.on('error', (err) => finish(err));
  });
}

async function readBodyParams(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return new URLSearchParams(req.body);
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      return new URLSearchParams(req.body);
    }
    throw new Error('INVALID_BODY_PARAMS');
  }
  const raw = await readRawBody(req);
  const contentType = String((req.headers && req.headers['content-type']) || '');
  if (contentType.includes('application/json')) {
    const parsed = JSON.parse(raw || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('INVALID_BODY_PARAMS');
    }
    return new URLSearchParams(parsed);
  }
  return new URLSearchParams(raw);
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

async function buildHealthReportAsync(auth, store) {
  const report = buildHealthReport(auth, store);
  if (store && typeof store.ping === 'function') {
    try {
      const ping = await store.ping();
      report.storage = { ...report.storage, reachable: Boolean(ping && ping.ok), latencyMs: ping ? ping.latencyMs : undefined };
      if (!ping || !ping.ok) {
        report.ok = false;
        report.status = 'degraded';
        report.warnings.push('Storage backend health ping failed.');
      }
    } catch (err) {
      console.error('[switchconvo] Health ping failed:', err && err.code ? `${err.code}: ${err.message}` : err);
      report.ok = false;
      report.status = 'degraded';
      report.storage = { ...report.storage, reachable: false };
      report.warnings.push('Storage backend is unreachable.');
    }
  }
  return report;
}

function renderDashboardHtml(baseUrl, auth, store) {
  const mcpUrl = `${baseUrl}/mcp`;
  const health = buildHealthReport(auth, store);
  const social = health.auth.socialProviders;
  const authBadge =
    social.length > 0
      ? `OAuth 2.1 + ${social.map((p) => p[0].toUpperCase() + p.slice(1)).join('/')} SSO`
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
  <link rel="icon" type="image/jpeg" href="/switchconvo-logo.jpg" />
  <link rel="apple-touch-icon" href="/switchconvo-logo.jpg" />
  <style>
    :root { --bg:#f5f5f7; --card:rgba(255,255,255,0.82); --border:rgba(0,0,0,0.08); --text:#1d1d1f; --muted:#6e6e73; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",system-ui,sans-serif; background:radial-gradient(circle at top,#ffffff 0%,#f5f5f7 55%,#eceef2 100%); color:var(--text); line-height:1.55; padding:32px 16px; min-height:100vh; -webkit-font-smoothing:antialiased; }
    .wrap { max-width:740px; margin:0 auto; }
    .hero { margin-bottom:22px; }
    .hero h1 { margin:0 0 6px; font-size:26px; letter-spacing:-0.025em; color:#1d1d1f; }
    .hero p { margin:0; color:var(--muted); font-size:14px; }
    .badges { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
    .pill { display:inline-block; font-size:12px; font-weight:600; padding:4px 11px; border-radius:999px; background:rgba(52,199,89,.12); color:#1f7a38; border:1px solid rgba(52,199,89,.28); }
    .pill.blue { background:rgba(0,113,227,.09); color:#0066cc; border-color:rgba(0,113,227,.2); }
    .card { background:var(--card); backdrop-filter:blur(32px) saturate(180%); -webkit-backdrop-filter:blur(32px) saturate(180%); border:1px solid var(--border); border-top-color:rgba(255,255,255,0.95); border-radius:18px; padding:22px; margin-bottom:16px; box-shadow:0 12px 32px rgba(15,23,42,.06),0 1px 3px rgba(15,23,42,.04); }
    .card h2 { margin:0 0 10px; font-size:16px; color:#1d1d1f; }
    .url-box { display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin:10px 0; }
    code { background:#f0f1f4; border:1px solid rgba(0,0,0,.07); padding:4px 8px; border-radius:8px; font-size:13px; color:#0066cc; word-break:break-all; }
    pre { background:#f0f1f4; border:1px solid rgba(0,0,0,.07); padding:12px; border-radius:12px; overflow-x:auto; font-size:12.5px; color:#1d1d1f; margin:10px 0 0; }
    .btn { border:0; background:#0071e3; color:#fff; border-radius:9px; padding:7px 14px; font-size:12px; font-weight:600; cursor:pointer; }
    .btn:hover { background:#0077ed; }
    .warn { background:rgba(255,159,10,.12); border:1px solid rgba(255,159,10,.32); color:#8a5200; border-radius:14px; padding:12px 16px; margin-bottom:16px; font-size:13px; }
    .warn ul { margin:6px 0 0; padding-left:18px; }
    ol { margin:8px 0 0; padding-left:20px; color:#424245; font-size:14px; }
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
        <button class="btn" onclick="const b=this;if(!navigator.clipboard){b.textContent='Copy failed';setTimeout(()=>b.textContent='Copy URL',1500);return;}navigator.clipboard.writeText('${mcpUrl}').then(()=>{b.textContent='Copied!';setTimeout(()=>b.textContent='Copy URL',1500)}).catch(()=>{b.textContent='Copy failed';setTimeout(()=>b.textContent='Copy URL',1500)})">Copy URL</button>
      </div>
      <p style="font-size:13px;color:#94a3b8;margin:6px 0 0;">OAuth 2.1 Discovery: <code>${baseUrl}/.well-known/oauth-protected-resource</code> · Health: <code>${baseUrl}/api/health</code></p>
    </section>

    <section class="card">
      <h2>Connect on Web, Mobile &amp; IDE</h2>
      <ol>
        <li><strong>Claude (Web / Desktop / iOS &amp; Android):</strong> Open <em>Settings → Connectors → Add custom connector</em>, paste <code>${mcpUrl}</code>, and sign in via OAuth 2.1.</li>
        <li><strong>Gemini (Web &amp; Mobile):</strong> Open <em>Customization → Connected Services → Add custom MCP connector</em>, paste <code>${mcpUrl}</code>, and authorize.</li>
        <li><strong>Grab &amp; Continue:</strong> Say <code>"switchconvo grab"</code> in one AI, then open the other AI and say <code>"switchconvo continue"</code> — transfers messages, code artifacts, and decisions with strict isolation.</li>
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
  const store = options.store || createSlotStore();
  const auth = options.auth || new AuthManager({ store, ...(options.authOptions || {}) });
  if (!auth.store) auth.store = store;

  const logger = options.logger || new StructuredLogger(options.loggerOptions || {});
  const metrics = options.metrics || new MetricsRegistry({ instanceId: logger.instanceId });
  const rateLimiter = options.rateLimiter || new TieredRateLimiter({ store, ...(options.rateLimitOptions || {}) });
  const loadShedder = options.loadShedder || new LoadShedder(options.loadShedOptions || {});
  const idempotency = options.idempotency || new IdempotencyManager({ store, ...(options.idempotencyOptions || {}) });
  const mcp = new McpHandler({
    store,
    metrics,
    logger,
    idempotency,
    toolTimeoutMs: options.toolTimeoutMs,
    maxGrabTokens: options.maxGrabTokens
  });

  if (store && store.circuitBreaker && !store.circuitBreaker.onStateChange) {
    store.circuitBreaker.onStateChange = (name, prev, next) => {
      if (next === 'OPEN') metrics.increment('circuitBreakerTrips');
      logger.warn('circuit_breaker.transition', { breaker: name, from: prev, to: next });
    };
  }

  async function handleRequest(req, res) {
    const startHr = process.hrtime.bigint();
    const incomingReqId = req.headers && req.headers['x-request-id'];
    const requestId =
      incomingReqId && /^[A-Za-z0-9._-]{4,128}$/.test(String(incomingReqId))
        ? String(incomingReqId)
        : crypto.randomUUID();

    if (typeof res.setHeader === 'function') {
      res.setHeader('X-Request-Id', requestId);
      res.setHeader('Permissions-Policy', BASE_SECURITY_HEADERS['Permissions-Policy']);
      res.setHeader('Referrer-Policy', BASE_SECURITY_HEADERS['Referrer-Policy']);
      const fwdProto = String((req.headers && req.headers['x-forwarded-proto']) || '').split(',')[0].trim().toLowerCase();
      if (fwdProto === 'https') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      }
    }

    let urlObj;
    try {
      urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch (_err) {
      sendJson(res, 400, { error: 'invalid_request', message: 'Malformed request URL or Host header.' });
      return;
    }
    const pathname = urlObj.pathname;
    const metricRoute = normalizeMetricRoute(pathname);

    let finishedRecorded = false;
    const recordFinish = () => {
      if (finishedRecorded) return;
      finishedRecorded = true;
      const elapsedMs = Number(process.hrtime.bigint() - startHr) / 1e6;
      metrics.recordHttp(req.method || 'GET', metricRoute, res.statusCode || 200, elapsedMs);
    };
    if (typeof res.on === 'function') {
      res.on('finish', recordFinish);
      res.on('close', recordFinish);
    }

    // Attach Server-Timing right before headers are flushed
    const origWriteHead = typeof res.writeHead === 'function' ? res.writeHead.bind(res) : null;
    if (origWriteHead) {
      res.writeHead = (statusCode, ...rest) => {
        const elapsedMs = Number(process.hrtime.bigint() - startHr) / 1e6;
        if (!res.headersSent) {
          res.setHeader('Server-Timing', formatServerTiming(elapsedMs));
        }
        return origWriteHead(statusCode, ...rest);
      };
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Idempotency-Key, X-Request-Id',
        'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version, WWW-Authenticate, X-Request-Id, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-SwitchConvo-Tokens, X-Idempotency-Replayed, Server-Timing',
        'Access-Control-Max-Age': '86400',
        ...BASE_SECURITY_HEADERS
      });
      res.end();
      return;
    }

    // Health & production readiness check (exempt from load shedding so orchestrators can probe draining)
    if (req.method === 'GET' && pathname === '/api/health') {
      const report = await buildHealthReportAsync(auth, store);
      const loadSnap = loadShedder.getSnapshot();
      report.load = loadSnap;
      report.instanceId = logger.instanceId;
      if (loadSnap.draining) {
        report.ok = false;
        report.status = 'draining';
      }
      sendJson(res, report.ok ? 200 : 503, report, { 'Cache-Control': 'no-store' });
      return;
    }

    // Observability metrics endpoint (JSON default, Prometheus text via ?format=prometheus or Accept: text/plain)
    if (req.method === 'GET' && pathname === '/api/metrics') {
      const storeDiag = typeof store.getDiagnostics === 'function' ? store.getDiagnostics() : null;
      const extras = { load: loadShedder.getSnapshot(), storage: storeDiag };
      const accept = String((req.headers && req.headers.accept) || '').toLowerCase();
      const wantProm =
        urlObj.searchParams.get('format') === 'prometheus' ||
        (accept.includes('text/plain') && !accept.includes('application/json'));
      if (wantProm) {
        res.writeHead(200, {
          'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
          'Cache-Control': 'no-store',
          ...BASE_SECURITY_HEADERS
        });
        res.end(metrics.toPrometheusText(extras));
        return;
      }
      sendJson(res, 200, metrics.getSnapshot(extras), { 'Cache-Control': 'no-store' });
      return;
    }

    // Load shedding / backpressure guard for all non-probe traffic
    const acquired = loadShedder.tryAcquire();
    if (!acquired.acquired) {
      metrics.increment('loadShedRejected');
      sendJson(
        res,
        503,
        {
          error: 'service_overloaded',
          reason: acquired.reason,
          message: acquired.reason === 'draining' ? 'Server is draining for shutdown. Please retry.' : 'Server is temporarily overloaded. Please retry.'
        },
        { 'Retry-After': String(acquired.retryAfterSec), 'Cache-Control': 'no-store' }
      );
      return;
    }

    try {

    // OAuth 2.1 + RFC 9728 Protected Resource Discovery
    if (
      req.method === 'GET' &&
      (pathname === '/.well-known/oauth-protected-resource' ||
        pathname === '/.well-known/oauth-protected-resource/mcp')
    ) {
      const meta = auth.handleProtectedResourceMetadata(req);
      sendJson(res, meta.status, meta.body, { 'Cache-Control': 'public, max-age=300' });
      return;
    }

    // OAuth 2.1 Authorization Server Metadata + OpenID Discovery alias
    if (
      req.method === 'GET' &&
      (pathname === '/.well-known/oauth-authorization-server' ||
        pathname === '/.well-known/openid-configuration')
    ) {
      const meta = auth.handleAuthServerMetadata(req);
      sendJson(res, meta.status, meta.body, { 'Cache-Control': 'public, max-age=300' });
      return;
    }

    // Stateless Dynamic Client Registration (RFC 7591)
    if (req.method === 'POST' && pathname === '/oauth/register') {
      const rl = auth.checkRateLimit(req, 'register');
      if (!rl.allowed) {
        sendRateLimited(res, rl.retryAfterSec);
        return;
      }
      let body;
      try {
        body = (await readJsonBody(req)) || {};
      } catch (err) {
        sendBodyReadError(res, err, 'invalid_client_metadata');
        return;
      }
      try {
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
      let form;
      try {
        form = await readBodyParams(req);
      } catch (err) {
        sendBodyReadError(res, err);
        return;
      }
      const result = auth.completeAuthorization(form, req);
      if (!result.ok) {
        sendHtml(res, result.status, auth.renderAuthorizePage(form, result.error, auth.getBrowserSession(req)));
        return;
      }
      const headers = { Location: result.redirectTo, ...BASE_SECURITY_HEADERS };
      if (result.setCookie) headers['Set-Cookie'] = result.setCookie;
      res.writeHead(302, headers);
      res.end();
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
        console.error('[switchconvo] Upstream OAuth callback error:', err && err.message ? err.message : err);
        sendJson(res, 502, {
          error: 'upstream_oauth_error',
          error_description: 'Upstream OAuth provider request failed.'
        });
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
      let params;
      try {
        params = await readBodyParams(req);
      } catch (err) {
        sendBodyReadError(res, err);
        return;
      }
      const result = await auth.exchangeTokenAsync(params, req);
      sendJson(res, result.status, result.body, { 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      return;
    }

    // OAuth 2.1 Token Revocation (RFC 7009)
    if (req.method === 'POST' && pathname === '/oauth/revoke') {
      let params;
      try {
        params = await readBodyParams(req);
      } catch (err) {
        sendBodyReadError(res, err);
        return;
      }
      const result = await auth.revokeToken(params);
      sendJson(res, result.status, result.body, { 'Cache-Control': 'no-store' });
      return;
    }

    // OIDC UserInfo endpoint (authenticated via OAuth Bearer token)
    if (req.method === 'GET' && pathname === '/oauth/userinfo') {
      const authResult = await auth.authenticateRequestAsync(req);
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
      let body;
      try {
        body = (await readJsonBody(req)) || {};
      } catch (err) {
        sendBodyReadError(res, err);
        return;
      }
      const result = auth.mintPersonalAccessToken(body);
      sendJson(res, result.status, result.body, { 'Cache-Control': 'no-store' });
      return;
    }

    // Direct Encrypted Patch Upload/Download Endpoints (Mode B: bypasses LLM context window for large diffs)
    if (pathname === '/api/patches' && req.method === 'POST') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }
      const rl = await rateLimiter.check('patch_upload', `${authResult.userId}:${auth.getClientIp(req)}`);
      const rlHeaders = rateLimiter.toHeaders(rl);
      if (!rl.allowed) {
        metrics.increment('rateLimitRejected');
        sendRateLimited(res, rl.retryAfterSec, rlHeaders);
        return;
      }
      const contentType = String((req.headers && req.headers['content-type']) || '').toLowerCase();
      let patchInput;
      let ttlHours = urlObj.searchParams.get('ttl_hours') || undefined;
      try {
        if (contentType.includes('application/json')) {
          const body = (await readJsonBody(req)) || {};
          patchInput = body;
          if (body.ttl_hours !== undefined) ttlHours = body.ttl_hours;
          else if (body.ttlHours !== undefined) ttlHours = body.ttlHours;
        } else {
          const rawDiff = typeof req.body === 'string' ? req.body : await readRawBody(req);
          patchInput = {
            diff: rawDiff,
            branch: urlObj.searchParams.get('branch') || '',
            baseCommit: urlObj.searchParams.get('base_commit') || '',
            workspaceName: urlObj.searchParams.get('workspace_name') || ''
          };
        }
      } catch (err) {
        sendBodyReadError(res, err, 'invalid_patch_body');
        return;
      }

      const idemHeader = req.headers && req.headers['idempotency-key'];
      try {
        const exec = await idempotency.execute(
          authResult.userId,
          idemHeader ? `http:patch:${idemHeader}` : '',
          { patchInput, ttlHours },
          async () => {
            const saved = await store.savePatch(authResult.userId, patchInput, { ttlHours });
            metrics.recordTokens(authResult.userId, { patchBytes: saved.byteSize });
            if (saved.redactedCount > 0) metrics.increment('secretsRedacted', saved.redactedCount);
            return {
              patch_id: saved.patchId,
              sha256: saved.sha256,
              byte_size: saved.byteSize,
              file_count: saved.fileCount,
              skipped_sensitive_files: saved.skippedSensitiveFiles,
              redacted_count: saved.redactedCount,
              redacted_categories: saved.redactedCategories,
              expires_at: new Date(saved.expiresAtMs).toISOString()
            };
          }
        );
        if (exec.conflict) {
          metrics.increment('idempotencyConflicts');
          sendJson(
            res,
            409,
            { error: 'idempotency_conflict', message: 'Idempotency-Key was already used with a different patch payload.' },
            { 'Cache-Control': 'no-store', ...rlHeaders }
          );
          return;
        }
        const extraRespHeaders = { 'Cache-Control': 'no-store', ...rlHeaders };
        if (exec.replayed) {
          metrics.increment('idempotencyReplayed');
          extraRespHeaders['X-Idempotency-Replayed'] = 'true';
        }
        sendJson(res, 201, exec.result, extraRespHeaders);
      } catch (err) {
        if (err && err.name === 'StorageError' && err.code === 'STORAGE_PAYLOAD_TOO_LARGE') {
          sendJson(res, 413, { error: 'payload_too_large', message: err.message });
          return;
        }
        if (err && err.name === 'StorageError' && err.code === 'STORAGE_EMPTY_PATCH') {
          sendJson(res, 400, { error: 'empty_patch', message: err.message });
          return;
        }
        throw err;
      }
      return;
    }

    const patchMatch = pathname.match(/^\/api\/patches\/([A-Za-z0-9_-]{6,80})$/);
    if (patchMatch) {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        auth.sendUnauthorized(req, res);
        return;
      }
      const patchId = patchMatch[1];
      if (req.method === 'GET') {
        const patch = await store.getPatch(authResult.userId, patchId);
        if (!patch) {
          sendJson(res, 404, { error: 'patch_not_found', message: 'Patch not found or expired.' });
          return;
        }
        const etag = patch.sha256 ? `"${patch.sha256}"` : '';
        const ifNoneMatch = String((req.headers && req.headers['if-none-match']) || '').trim();
        if (etag && ifNoneMatch && (ifNoneMatch === etag || ifNoneMatch === `W/${etag}`)) {
          res.writeHead(304, {
            ETag: etag,
            'Cache-Control': 'private, max-age=60',
            ...BASE_SECURITY_HEADERS
          });
          res.end();
          return;
        }
        const accept = String((req.headers && req.headers.accept) || '').toLowerCase();
        const wantRaw =
          urlObj.searchParams.get('format') === 'raw' ||
          accept.includes('text/x-diff') ||
          (accept.includes('text/plain') && !accept.includes('application/json'));
        if (wantRaw) {
          const rawHeaders = {
            'Content-Type': 'text/x-diff; charset=utf-8',
            'Cache-Control': 'private, no-cache',
            'X-Patch-SHA256': patch.sha256 || '',
            ...BASE_SECURITY_HEADERS
          };
          if (etag) rawHeaders.ETag = etag;
          res.writeHead(200, rawHeaders);
          res.end(patch.diff || '');
          return;
        }
        const jsonHeaders = { 'Cache-Control': 'private, no-cache' };
        if (etag) jsonHeaders.ETag = etag;
        sendJson(
          res,
          200,
          {
            patch_id: patch.patchId,
            diff: patch.diff,
            untracked_files: patch.untrackedFiles || [],
            base_commit: patch.baseCommit || '',
            branch: patch.branch || '',
            workspace_name: patch.workspaceName || '',
            sha256: patch.sha256,
            byte_size: patch.byteSize,
            file_count: patch.fileCount,
            created_at: patch.createdAt,
            expires_at: patch.expiresAtMs ? new Date(patch.expiresAtMs).toISOString() : undefined
          },
          jsonHeaders
        );
        return;
      }
      if (req.method === 'DELETE') {
        const deleted = await store.deletePatch(authResult.userId, patchId);
        sendJson(res, deleted ? 200 : 404, { ok: deleted, patch_id: patchId }, { 'Cache-Control': 'no-store' });
        return;
      }
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }

    const sharePatchMatch = pathname.match(/^\/api\/shares\/([^/]+)\/patch$/);
    if (sharePatchMatch && req.method === 'GET') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }
      const rl = await rateLimiter.check('share_consume', `${authResult.userId}:${auth.getClientIp(req)}`);
      const rlHeaders = rateLimiter.toHeaders(rl);
      if (!rl.allowed) {
        metrics.increment('rateLimitRejected');
        sendRateLimited(res, rl.retryAfterSec, rlHeaders);
        return;
      }
      let shareCode;
      try {
        shareCode = decodeURIComponent(sharePatchMatch[1]);
      } catch (_err) {
        sendJson(res, 400, { error: 'invalid_share_code' });
        return;
      }
      const consumed = await store.consumeShare(shareCode, { readType: 'patch' });
      if (!consumed || !consumed.patch) {
        sendJson(res, 404, { error: 'share_patch_not_found', message: 'Shared patch not found, expired, or already consumed.' });
        return;
      }
      const patch = consumed.patch;
      const accept = String((req.headers && req.headers.accept) || '').toLowerCase();
      const wantRaw =
        urlObj.searchParams.get('format') === 'raw' ||
        accept.includes('text/x-diff') ||
        (accept.includes('text/plain') && !accept.includes('application/json'));
      if (wantRaw) {
        res.writeHead(200, {
          'Content-Type': 'text/x-diff; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Patch-SHA256': patch.sha256 || '',
          ...BASE_SECURITY_HEADERS
        });
        res.end(patch.diff || '');
        return;
      }
      sendJson(
        res,
        200,
        {
          share_id: consumed.shareId,
          patch_id: patch.patchId,
          diff: patch.diff,
          untracked_files: patch.untrackedFiles || [],
          base_commit: patch.baseCommit || '',
          branch: patch.branch || '',
          workspace_name: patch.workspaceName || '',
          sha256: patch.sha256,
          byte_size: patch.byteSize,
          file_count: patch.fileCount,
          remaining_reads: consumed.remainingReads
        },
        { 'Cache-Control': 'no-store' }
      );
      return;
    }

    // Shared Team Vault Endpoints: create, list, join, list slots, download team patch
    if (pathname === '/api/teams' && req.method === 'POST') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }
      let body;
      try {
        body = (await readJsonBody(req)) || {};
      } catch (err) {
        sendBodyReadError(res, err, 'invalid_team_body');
        return;
      }
      try {
        const team = await store.createTeam(authResult.userId, {
          name: body.name || '',
          slug: body.slug || ''
        });
        logger.audit('team_created', {
          requestId,
          teamId: team.teamId,
          slug: team.slug
        });
        sendJson(
          res,
          201,
          {
            team_id: team.teamId,
            slug: team.slug,
            name: team.name,
            role: team.role,
            invite_code: team.inviteCode,
            member_count: team.memberCount,
            created_at: team.createdAt
          },
          { 'Cache-Control': 'no-store' }
        );
      } catch (err) {
        if (err && err.name === 'StorageError' && err.code === 'STORAGE_TEAM_EXISTS') {
          sendJson(res, 409, { error: 'team_exists', message: err.message });
          return;
        }
        throw err;
      }
      return;
    }

    if (pathname === '/api/teams' && req.method === 'GET') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }
      const teams = await store.listUserTeams(authResult.userId);
      sendJson(
        res,
        200,
        {
          teams: teams.map((t) => ({
            team_id: t.teamId,
            slug: t.slug,
            name: t.name,
            role: t.role,
            member_count: t.memberCount,
            invite_code: t.inviteCode,
            created_at: t.createdAt
          }))
        },
        { 'Cache-Control': 'no-store' }
      );
      return;
    }

    if (pathname === '/api/teams/join' && req.method === 'POST') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }
      let body;
      try {
        body = (await readJsonBody(req)) || {};
      } catch (err) {
        sendBodyReadError(res, err, 'invalid_join_body');
        return;
      }
      const inviteCode = String(body.invite_code || body.inviteCode || '').trim();
      if (!inviteCode) {
        sendJson(res, 400, { error: 'missing_invite_code', message: 'invite_code is required.' });
        return;
      }
      const joined = await store.joinTeam(authResult.userId, inviteCode);
      if (!joined) {
        sendJson(res, 404, { error: 'invalid_invite_code', message: 'Team invite code not found.' });
        return;
      }
      logger.audit('team_joined', {
        requestId,
        teamId: joined.teamId,
        slug: joined.slug
      });
      sendJson(
        res,
        200,
        {
          team_id: joined.teamId,
          slug: joined.slug,
          name: joined.name,
          role: joined.role,
          member_count: joined.memberCount
        },
        { 'Cache-Control': 'no-store' }
      );
      return;
    }

    const teamSlotsMatch = pathname.match(/^\/api\/teams\/([A-Za-z0-9_-]{1,64})\/slots$/);
    if (teamSlotsMatch && req.method === 'GET') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }
      const resolved = await store.resolveTeamVault(authResult.userId, teamSlotsMatch[1]);
      if (!resolved.ok) {
        sendJson(res, resolved.reason === 'forbidden' ? 403 : 404, {
          error: resolved.reason === 'forbidden' ? 'team_access_denied' : 'team_not_found',
          message:
            resolved.reason === 'forbidden'
              ? 'You are not a member of this team.'
              : 'Team not found.'
        });
        return;
      }
      const slots = await store.listSlots(resolved.vaultId);
      sendJson(
        res,
        200,
        {
          team: resolved.team.slug,
          slots: slots.map((s) => ({
            slot: s.slot,
            title: s.title,
            revision: s.revision || 1,
            source_platform: s.sourcePlatform,
            message_count: s.messageCount,
            branch: s.workspace && s.workspace.repo ? s.workspace.repo.branch : '',
            workspace_name: s.workspace && s.workspace.repo ? s.workspace.repo.workspaceName : '',
            touched_file_count: s.workspace && Array.isArray(s.workspace.touchedFiles) ? s.workspace.touchedFiles.length : 0,
            has_patch: Boolean(s.workspace && s.workspace.patch),
            last_synced_by: s.syncMeta ? s.syncMeta.lastSyncedBy : undefined,
            last_synced_at: s.syncMeta ? s.syncMeta.lastSyncedAt : undefined,
            changed_file: s.syncMeta ? s.syncMeta.changedFile : undefined,
            grabbed_at: s.grabbedAt
          }))
        },
        { 'Cache-Control': 'no-store' }
      );
      return;
    }

    const teamPatchMatch = pathname.match(/^\/api\/teams\/([A-Za-z0-9_-]{1,64})\/patches\/([A-Za-z0-9_-]{6,80})$/);
    if (teamPatchMatch && req.method === 'GET') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }
      const resolved = await store.resolveTeamVault(authResult.userId, teamPatchMatch[1]);
      if (!resolved.ok) {
        sendJson(res, resolved.reason === 'forbidden' ? 403 : 404, {
          error: resolved.reason === 'forbidden' ? 'team_access_denied' : 'team_not_found',
          message:
            resolved.reason === 'forbidden'
              ? 'You are not a member of this team.'
              : 'Team not found.'
        });
        return;
      }
      const patch = await store.getPatch(resolved.vaultId, teamPatchMatch[2]);
      if (!patch) {
        sendJson(res, 404, { error: 'patch_not_found', message: 'Team patch not found or expired.' });
        return;
      }
      const etag = patch.sha256 ? `"${patch.sha256}"` : '';
      const ifNoneMatch = String((req.headers && req.headers['if-none-match']) || '').trim();
      if (etag && ifNoneMatch && (ifNoneMatch === etag || ifNoneMatch === `W/${etag}`)) {
        res.writeHead(304, {
          ETag: etag,
          'Cache-Control': 'private, max-age=60',
          ...BASE_SECURITY_HEADERS
        });
        res.end();
        return;
      }
      const accept = String((req.headers && req.headers.accept) || '').toLowerCase();
      const wantRaw =
        urlObj.searchParams.get('format') === 'raw' ||
        accept.includes('text/x-diff') ||
        (accept.includes('text/plain') && !accept.includes('application/json'));
      if (wantRaw) {
        const rawHeaders = {
          'Content-Type': 'text/x-diff; charset=utf-8',
          'Cache-Control': 'private, no-cache',
          'X-Patch-SHA256': patch.sha256 || '',
          ...BASE_SECURITY_HEADERS
        };
        if (etag) rawHeaders.ETag = etag;
        res.writeHead(200, rawHeaders);
        res.end(patch.diff || '');
        return;
      }
      const jsonHeaders = { 'Cache-Control': 'private, no-cache' };
      if (etag) jsonHeaders.ETag = etag;
      sendJson(
        res,
        200,
        {
          team: resolved.team.slug,
          patch_id: patch.patchId,
          diff: patch.diff,
          untracked_files: patch.untrackedFiles || [],
          base_commit: patch.baseCommit || '',
          branch: patch.branch || '',
          workspace_name: patch.workspaceName || '',
          sha256: patch.sha256,
          byte_size: patch.byteSize,
          file_count: patch.fileCount,
          created_at: patch.createdAt,
          expires_at: patch.expiresAtMs ? new Date(patch.expiresAtMs).toISOString() : undefined
        },
        jsonHeaders
      );
      return;
    }

    // File-Save Auto-Sync Endpoint: continuously checkpoints workspace changes into a personal or shared team slot
    if (pathname === '/api/sync' && req.method === 'POST') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }
      const rl = await rateLimiter.check('patch_upload', `${authResult.userId}:${auth.getClientIp(req)}`);
      const rlHeaders = rateLimiter.toHeaders(rl);
      if (!rl.allowed) {
        metrics.increment('rateLimitRejected');
        sendRateLimited(res, rl.retryAfterSec, rlHeaders);
        return;
      }
      let body;
      try {
        body = (await readJsonBody(req)) || {};
      } catch (err) {
        sendBodyReadError(res, err, 'invalid_sync_body');
        return;
      }

      const rawTeam = String(body.team || '').trim();
      let targetVaultId = authResult.userId;
      let resolvedTeam = null;
      if (rawTeam) {
        const resolved = await store.resolveTeamVault(authResult.userId, rawTeam);
        if (!resolved.ok) {
          sendJson(
            res,
            resolved.reason === 'forbidden' ? 403 : 404,
            {
              error: resolved.reason === 'forbidden' ? 'team_access_denied' : 'team_not_found',
              message:
                resolved.reason === 'forbidden'
                  ? `You are not a member of team "${rawTeam}". Join it first with an invite code.`
                  : `Team "${rawTeam}" not found.`
            },
            { 'Cache-Control': 'no-store', ...rlHeaders }
          );
          return;
        }
        targetVaultId = resolved.vaultId;
        resolvedTeam = resolved.team;
      }

      const repoObj = body.repo && typeof body.repo === 'object' && !Array.isArray(body.repo) ? body.repo : {};
      const workspaceName = String(repoObj.workspace_name || repoObj.workspaceName || body.workspace_name || '').trim();
      const branch = String(repoObj.branch || body.branch || '').trim();
      const autoSlotRaw =
        body.slot ||
        (workspaceName && branch ? `${workspaceName}-${branch}` : branch || workspaceName || Core.DEFAULT_SLOT);
      const slotName = Core.sanitizeSlotName(autoSlotRaw);

      const rawDiff = typeof body.diff === 'string' ? body.diff : '';
      const rawUntracked = Array.isArray(body.untracked_files || body.untrackedFiles)
        ? (body.untracked_files || body.untrackedFiles)
        : [];
      const rawTouched = Array.isArray(body.touched_files || body.touchedFiles)
        ? (body.touched_files || body.touchedFiles)
        : [];
      const changedFile = Core.normalizeRepoPath(body.changed_file || body.changedFile || '');

      const computedHash =
        String(body.content_hash || body.contentHash || '').trim() ||
        crypto
          .createHash('sha256')
          .update(
            JSON.stringify({
              branch,
              baseCommit: repoObj.base_commit || repoObj.baseCommit || '',
              diff: rawDiff,
              touched: rawTouched,
              untracked: rawUntracked
            })
          )
          .digest('hex');

      const existingSlot = await store.getSlot(targetVaultId, slotName);
      if (
        existingSlot &&
        existingSlot.syncMeta &&
        existingSlot.syncMeta.contentHash &&
        existingSlot.syncMeta.contentHash === computedHash
      ) {
        sendJson(
          res,
          200,
          {
            ok: true,
            unchanged: true,
            team: resolvedTeam ? resolvedTeam.slug : undefined,
            slot: existingSlot.slot,
            revision: existingSlot.revision || 1,
            continue_command: resolvedTeam
              ? `switchconvo continue team:${resolvedTeam.slug}/${existingSlot.slot}`
              : `switchconvo continue ${existingSlot.slot}`
          },
          { 'Cache-Control': 'no-store', ...rlHeaders }
        );
        return;
      }

      const ttlHours = body.ttl_hours !== undefined ? body.ttl_hours : body.ttlHours;
      const INLINE_DIFF_THRESHOLD = 32 * 1024;
      let patchPayload = null;
      let savedPatchMeta = null;

      if (rawDiff.trim() || rawUntracked.length > 0) {
        const shouldStoreExternalPatch =
          body.store_as_patch === true || Buffer.byteLength(rawDiff, 'utf8') > INLINE_DIFF_THRESHOLD;
        if (shouldStoreExternalPatch && typeof store.savePatch === 'function') {
          try {
            savedPatchMeta = await store.savePatch(
              targetVaultId,
              {
                diff: rawDiff,
                untrackedFiles: rawUntracked,
                branch,
                baseCommit: repoObj.base_commit || repoObj.baseCommit || '',
                workspaceName
              },
              { ttlHours }
            );
            metrics.recordTokens(authResult.userId, { patchBytes: savedPatchMeta.byteSize });
            if (savedPatchMeta.redactedCount > 0) {
              metrics.increment('secretsRedacted', savedPatchMeta.redactedCount);
            }
            patchPayload = {
              patchId: savedPatchMeta.patchId,
              sha256: savedPatchMeta.sha256,
              byteSize: savedPatchMeta.byteSize,
              fileCount: savedPatchMeta.fileCount
            };
          } catch (err) {
            if (err && err.name === 'StorageError' && err.code === 'STORAGE_EMPTY_PATCH') {
              patchPayload = null;
            } else if (err && err.name === 'StorageError' && err.code === 'STORAGE_PAYLOAD_TOO_LARGE') {
              sendJson(res, 413, { error: 'payload_too_large', message: err.message }, { ...rlHeaders });
              return;
            } else {
              throw err;
            }
          }
        } else {
          patchPayload = {
            inlineDiff: rawDiff,
            untrackedFiles: rawUntracked
          };
        }
      }

      const actorLabel = authResult.displayName || authResult.email || authResult.userId;
      const nowIso = new Date().toISOString();
      const autoTitle =
        body.title ||
        (existingSlot && existingSlot.title) ||
        `Auto-synced workspace${workspaceName ? `: ${workspaceName}` : ''}${branch ? ` (${branch})` : ''}`;
      const autoState =
        body.current_state ||
        body.currentState ||
        `Auto-synced on file save by ${actorLabel}${changedFile ? ` (${changedFile})` : ''}${branch ? ` on branch "${branch}"` : ''}.`;
      const tags = Array.isArray(body.tags) && body.tags.length > 0 ? body.tags : ['auto-sync'];

      const workspaceInput = {
        repo: {
          remoteUrl: repoObj.remote_url || repoObj.remoteUrl || '',
          branch,
          baseCommit: repoObj.base_commit || repoObj.baseCommit || '',
          workspaceName,
          rootPath: repoObj.root_path || repoObj.rootPath || ''
        },
        touchedFiles: rawTouched,
        taskPlan: body.task_plan || body.taskPlan || undefined,
        diagnostics: body.diagnostics || undefined,
        patch: patchPayload || undefined
      };

      const saved = await store.saveSlot(
        targetVaultId,
        {
          sourcePlatform: body.source_ai || body.sourcePlatform || 'file-sync',
          title: autoTitle,
          currentState: autoState,
          tags,
          slot: slotName,
          workspace: workspaceInput,
          syncMeta: {
            mode: 'file-save',
            lastSyncedBy: actorLabel,
            lastSyncedAt: nowIso,
            changedFile,
            contentHash: computedHash
          }
        },
        {
          mode: 'append',
          ttlHours
        }
      );

      if (saved.security && saved.security.redactedCount > 0) {
        metrics.increment('secretsRedacted', saved.security.redactedCount);
      }

      sendJson(
        res,
        200,
        {
          ok: true,
          unchanged: false,
          team: resolvedTeam ? resolvedTeam.slug : undefined,
          slot: saved.slot,
          revision: saved.revision || 1,
          patch_id: savedPatchMeta ? savedPatchMeta.patchId : undefined,
          file_count:
            (saved.workspace && Array.isArray(saved.workspace.touchedFiles) && saved.workspace.touchedFiles.length) || 0,
          redacted_count:
            ((saved.security && saved.security.redactedCount) || 0) +
            ((savedPatchMeta && savedPatchMeta.redactedCount) || 0),
          skipped_sensitive_files: Array.from(
            new Set([
              ...((saved.security && saved.security.skippedSensitiveFiles) || []),
              ...((savedPatchMeta && savedPatchMeta.skippedSensitiveFiles) || [])
            ])
          ),
          last_synced_by: actorLabel,
          last_synced_at: nowIso,
          continue_command: resolvedTeam
            ? `switchconvo continue team:${resolvedTeam.slug}/${saved.slot}`
            : `switchconvo continue ${saved.slot}`
        },
        { 'Cache-Control': 'no-store', ...rlHeaders }
      );
      return;
    }

    // Streamable HTTP MCP Endpoint: /mcp
    if (pathname === '/mcp') {
      const authResult = await auth.authenticateRequestAsync(req);
      if (!authResult.ok) {
        metrics.increment('authFailures');
        auth.sendUnauthorized(req, res);
        return;
      }

      if (req.method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          if (err && err.message === 'CLIENT_ABORTED') return;
          const status =
            err && err.message === 'PAYLOAD_TOO_LARGE'
              ? 413
              : err && err.message === 'BODY_READ_TIMEOUT'
                ? 408
                : 400;
          sendJson(res, status, {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error' }
          });
          return;
        }

        const isWriteCall = (() => {
          const list = Array.isArray(body) ? body : [body];
          return list.some(
            (m) =>
              m &&
              m.method === 'tools/call' &&
              m.params &&
              ['grab_conversation', 'drop_conversation', 'share_conversation', 'revoke_share'].includes(m.params.name)
          );
        })();

        const rlTier = isWriteCall ? 'mcp_write' : 'mcp_read';
        const rl = await rateLimiter.check(rlTier, `${authResult.userId}:${auth.getClientIp(req)}`);
        const rlHeaders = rateLimiter.toHeaders(rl);
        if (!rl.allowed) {
          metrics.increment('rateLimitRejected');
          sendRateLimited(res, rl.retryAfterSec, rlHeaders);
          return;
        }

        const idemHeader = req.headers && req.headers['idempotency-key'];
        if (idemHeader && isWriteCall) {
          // Capture response for HTTP-level Idempotency-Key replay on mutating MCP calls
          const exec = await idempotency.execute(
            authResult.userId,
            `http:mcp:${idemHeader}`,
            body,
            async () => {
              let capturedStatus = 200;
              let capturedHeaders = {};
              const chunks = [];
              const fakeRes = {
                headersSent: false,
                writableEnded: false,
                setHeader(k, v) {
                  capturedHeaders[k] = v;
                },
                writeHead(code, hdrs = {}) {
                  capturedStatus = code;
                  capturedHeaders = { ...capturedHeaders, ...hdrs };
                  this.headersSent = true;
                },
                end(chunk) {
                  if (chunk !== undefined) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
                  this.writableEnded = true;
                }
              };
              const fakeReq = { headers: { ...req.headers, 'accept-encoding': '' } };
              await mcp.handlePost(fakeReq, fakeRes, body, authResult, auth.getBaseUrl(req), {
                requestId,
                extraHeaders: rlHeaders
              });
              return {
                status: capturedStatus,
                headers: capturedHeaders,
                bodyText: Buffer.concat(chunks).toString('utf8')
              };
            }
          );
          if (exec.conflict) {
            metrics.increment('idempotencyConflicts');
            sendJson(
              res,
              409,
              {
                jsonrpc: '2.0',
                id: null,
                error: { code: -32009, message: 'Idempotency-Key conflict: key already used with a different request payload.' }
              },
              rlHeaders
            );
            return;
          }
          const respHeaders = { ...exec.result.headers, ...rlHeaders };
          if (exec.replayed) {
            metrics.increment('idempotencyReplayed');
            respHeaders['X-Idempotency-Replayed'] = 'true';
          }
          delete respHeaders['Content-Length'];
          const buf = Buffer.from(exec.result.bodyText || '', 'utf8');
          respHeaders['Content-Length'] = buf.length;
          res.writeHead(exec.result.status, respHeaders);
          res.end(buf);
          return;
        }

        try {
          await mcp.handlePost(req, res, body, authResult, auth.getBaseUrl(req), {
            requestId,
            extraHeaders: rlHeaders
          });
        } catch (err) {
          console.error('[switchconvo] MCP POST error:', err && err.code ? `${err.code}: ${err.message}` : err);
          if (!res.headersSent) {
            sendJson(res, 500, {
              jsonrpc: '2.0',
              id: null,
              error: { code: -32603, message: 'Internal error' }
            });
          } else if (!res.writableEnded) {
            res.end();
          }
        }
        return;
      }

      if (req.method === 'GET') {
        mcp.handleGet(req, res, authResult);
        return;
      }

      if (req.method === 'DELETE') {
        await mcp.handleDelete(req, res, authResult);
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
        pathname === '/docs/' ||
        pathname === '/problems' ||
        pathname === '/problems/'
      ) {
        if (tryServeDistFile(res, 'index.html', true)) return;
        sendHtml(res, 200, renderDashboardHtml(auth.getBaseUrl(req), auth, store));
        return;
      }
      if (
        pathname === '/switchconvo-logo.jpg' ||
        pathname === '/logo.jpg' ||
        pathname === '/favicon.ico' ||
        pathname === '/apple-touch-icon.png'
      ) {
        if (tryServeLogoAsset(res)) return;
      }
      if (pathname.startsWith('/assets/') || pathname === '/favicon.svg') {
        if (tryServeDistFile(res, pathname, false)) return;
      }
    }

    sendJson(res, 404, { error: 'NOT_FOUND' });
    } catch (err) {
      console.error(`[switchconvo] Unhandled error on ${req.method} ${pathname}:`, err && err.code ? `${err.code}: ${err.message}` : (err && err.message ? err.message : err));
      if (res.headersSent) {
        if (!res.writableEnded) res.end();
        return;
      }
      if (isTransientStorageError(err)) {
        sendJson(res, 503, {
          error: 'temporarily_unavailable',
          message: 'Storage service temporarily unavailable. Please retry.'
        });
        return;
      }
      sendJson(res, 500, {
        error: 'internal_server_error',
        message: 'An unexpected server error occurred.'
      });
    } finally {
      loadShedder.release();
    }
  }

  handleRequest.startDraining = () => loadShedder.startDraining();
  handleRequest.metrics = metrics;
  handleRequest.loadShedder = loadShedder;
  return handleRequest;
}

function createSwitchConvoServer(options = {}) {
  const handler = createRequestHandler(options);
  const server = http.createServer(handler);
  server.startDraining = handler.startDraining;
  server.metrics = handler.metrics;
  server.loadShedder = handler.loadShedder;
  // Match Cloud Run / ALB 60s idle timeouts cleanly to prevent 502 keep-alive races
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  return server;
}

if (require.main === module) {
  const server = createSwitchConvoServer();

  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`Port ${DEFAULT_PORT} is already in use.`);
    } else if (err && err.code === 'EACCES') {
      console.error(`Insufficient privileges to bind to port ${DEFAULT_PORT}.`);
    } else {
      console.error('Server error:', err);
    }
    process.exit(1);
  });

  server.listen(DEFAULT_PORT, '0.0.0.0', () => {
    console.log(`SwitchConvo MCP v${APP_VERSION} listening at http://localhost:${DEFAULT_PORT}`);
    console.log(`MCP Endpoint: http://localhost:${DEFAULT_PORT}/mcp`);
  });

  let shuttingDown = false;
  const shutdown = (signal, exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (typeof server.startDraining === 'function') server.startDraining();
    console.log(`Received ${signal}, draining and shutting down SwitchConvo MCP gracefully...`);
    server.close(() => process.exit(exitCode));
    setTimeout(() => process.exit(exitCode), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
  process.on('SIGINT', () => shutdown('SIGINT', 0));
  process.on('unhandledRejection', (reason) => {
    console.error('[switchconvo] Unhandled promise rejection:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[switchconvo] Uncaught exception:', err);
    shutdown('uncaughtException', 1);
  });
}

module.exports = {
  APP_VERSION,
  createSwitchConvoServer,
  createBrainerServer: createSwitchConvoServer,
  createRequestHandler
};
