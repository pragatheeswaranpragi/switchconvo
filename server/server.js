const http = require('http');
const { URL, URLSearchParams } = require('url');
const { createSlotStore } = require('./store');
const { AuthManager } = require('./auth');
const { McpHandler } = require('./mcp-handler');

const DEFAULT_PORT = Number(process.env.PORT || 3847);
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

function sendJson(res, statusCode, data, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function sendHtml(res, statusCode, html) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache'
  });
  res.end(html);
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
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

function renderDashboardHtml(baseUrl, auth) {
  const mcpUrl = `${baseUrl}/mcp`;
  const authMode = !auth.requireAuth
    ? 'Open (Local Dev)'
    : auth.staticToken
      ? 'OAuth 2.1 + Bearer Token'
      : 'OAuth 2.1 (PKCE)';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Brainer AI Plugin — Remote MCP Connector</title>
  <style>
    :root { --bg:#0b0f17; --card:#131a26; --border:#243147; --text:#eef2f8; --muted:#94a3b8; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; padding:24px 16px; }
    .wrap { max-width:680px; margin:0 auto; }
    .hero { margin-bottom:20px; }
    .hero h1 { margin:0 0 4px; font-size:24px; }
    .hero p { margin:0; color:var(--muted); font-size:14px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:18px; margin-bottom:16px; }
    .card h2 { margin:0 0 10px; font-size:16px; }
    code { background:#0a0f18; border:1px solid #26344b; padding:3px 7px; border-radius:6px; font-size:13px; color:#93c5fd; word-break:break-all; }
    .pill { display:inline-block; font-size:12px; padding:3px 10px; border-radius:999px; background:rgba(34,197,94,.16); color:#86efac; border:1px solid rgba(34,197,94,.35); }
    ol { margin:8px 0 0; padding-left:20px; color:#cbd5e1; font-size:14px; }
    li { margin-bottom:6px; }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="hero">
      <h1>Brainer AI Plugin</h1>
      <p>Remote Streamable HTTP MCP Connector for Claude &amp; Gemini (Web + Mobile Apps)</p>
    </div>

    <section class="card">
      <h2>Connector Endpoint</h2>
      <p><span class="pill">Online · ${authMode}</span></p>
      <p>MCP URL: <code>${mcpUrl}</code></p>
      <p style="font-size:13px;color:#94a3b8;margin:0;">Note: Claude &amp; Gemini cloud apps require a public <strong>HTTPS</strong> URL (e.g. via <code>cloudflared tunnel --url http://localhost:3847</code> or Cloud Run / Render).</p>
    </section>

    <section class="card">
      <h2>How to Connect (Works on Web &amp; Mobile Apps)</h2>
      <ol>
        <li><strong>Claude (Web / Desktop / Mobile):</strong> Open <em>Settings → Connectors → Add custom connector</em> and paste your HTTPS <code>/mcp</code> URL.</li>
        <li><strong>Gemini (Web / Mobile):</strong> Open <em>Customization → Connected Services → Add custom MCP connector</em> and paste the same HTTPS <code>/mcp</code> URL.</li>
        <li><strong>Grab &amp; Continue:</strong> In Claude say <code>"Brainer grab this"</code>, then open Gemini (Web or Mobile) and say <code>"Brainer continue"</code> — only that conversation transfers, with zero unrelated memory.</li>
      </ol>
    </section>
  </main>
</body>
</html>`;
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
  const auth = options.auth || new AuthManager(options.authOptions || {});
  const mcp = new McpHandler({ store });

  return async function handleRequest(req, res) {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
        'Access-Control-Expose-Headers': 'Mcp-Session-Id'
      });
      res.end();
      return;
    }

    // Health check
    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        service: 'brainer-ai-plugin',
        protocol: 'mcp-streamable-http',
        authRequired: auth.requireAuth
      });
      return;
    }

    // OAuth 2.1 + RFC 9728 Discovery
    if (
      req.method === 'GET' &&
      (pathname === '/.well-known/oauth-protected-resource' ||
        pathname === '/.well-known/oauth-protected-resource/mcp')
    ) {
      const meta = auth.handleProtectedResourceMetadata(req, res);
      sendJson(res, meta.status, meta.body);
      return;
    }

    if (req.method === 'GET' && pathname === '/.well-known/oauth-authorization-server') {
      const meta = auth.handleAuthServerMetadata(req);
      sendJson(res, meta.status, meta.body);
      return;
    }

    if (req.method === 'POST' && pathname === '/oauth/register') {
      try {
        const body = (await readJsonBody(req)) || {};
        const client = auth.registerClient(body);
        sendJson(res, 201, client);
      } catch (err) {
        sendJson(res, 400, { error: 'invalid_client_metadata', message: err.message });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/oauth/authorize') {
      sendHtml(res, 200, auth.renderAuthorizePage(urlObj.searchParams));
      return;
    }

    if (req.method === 'POST' && pathname === '/oauth/authorize') {
      try {
        const form = await readBodyParams(req);
        const result = auth.completeAuthorization(form);
        if (!result.ok) {
          sendHtml(res, result.status, auth.renderAuthorizePage(form, result.error));
          return;
        }
        res.writeHead(302, { Location: result.redirectTo });
        res.end();
      } catch (_err) {
        sendJson(res, 400, { error: 'invalid_request' });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/oauth/token') {
      try {
        const params = await readBodyParams(req);
        const result = auth.exchangeCodeForToken(params);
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
      const authResult = auth.authenticateRequest(req, urlToken);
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

    // Landing setup guide
    if (req.method === 'GET' && pathname === '/') {
      sendHtml(res, 200, renderDashboardHtml(auth.getBaseUrl(req), auth));
      return;
    }

    sendJson(res, 404, { error: 'NOT_FOUND' });
  };
}

function createBrainerServer(options = {}) {
  return http.createServer(createRequestHandler(options));
}

if (require.main === module) {
  const server = createBrainerServer();
  server.listen(DEFAULT_PORT, '0.0.0.0', () => {
    console.log(`Brainer Remote MCP AI Plugin listening at http://localhost:${DEFAULT_PORT}`);
    console.log(`MCP Endpoint: http://localhost:${DEFAULT_PORT}/mcp`);
  });
}

module.exports = {
  createBrainerServer,
  createRequestHandler
};
