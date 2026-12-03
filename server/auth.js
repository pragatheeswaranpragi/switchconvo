const crypto = require('crypto');
const { URLSearchParams } = require('url');

const CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

function base64UrlEncode(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const padded = String(str).replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

class AuthManager {
  constructor(options = {}) {
    this.secret = options.secret || process.env.BRAINER_AUTH_SECRET || crypto.randomBytes(32).toString('hex');
    this.pin = options.pin !== undefined ? options.pin : (process.env.BRAINER_PIN || '');
    this.staticToken = options.staticToken !== undefined
      ? options.staticToken
      : (process.env.BRAINER_ACCESS_TOKEN || '');
    this.requireAuth = options.requireAuth !== undefined
      ? Boolean(options.requireAuth)
      : process.env.BRAINER_NO_AUTH !== '1';

    this.clients = new Map(); // client_id -> { client_id, client_name, redirect_uris }
    this.usedCodes = new Map(); // jti -> expiresAtMs (replay guard on warm instances)
  }

  getBaseUrl(req) {
    const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    const host = (req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3847').split(',')[0].trim();
    return `${proto}://${host}`;
  }

  signToken(payload) {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'BRN' }));
    const body = base64UrlEncode(JSON.stringify(payload));
    const sig = base64UrlEncode(
      crypto.createHmac('sha256', this.secret).update(`${header}.${body}`).digest()
    );
    return `${header}.${body}.${sig}`;
  }

  verifySignedToken(token) {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', this.secret).update(`${header}.${body}`).digest()
    );
    if (!timingSafeEqualStr(sig, expectedSig)) return null;
    try {
      const payload = JSON.parse(base64UrlDecode(body).toString('utf8'));
      if (payload.exp && Date.now() / 1000 > payload.exp) return null;
      return payload;
    } catch (_err) {
      return null;
    }
  }

  authenticateRequest(req, urlToken) {
    if (!this.requireAuth) {
      return { ok: true, userId: 'default', method: 'open' };
    }

    // 1. Optional URL path token (/mcp/<token>)
    if (urlToken && this.staticToken && timingSafeEqualStr(urlToken, this.staticToken)) {
      return { ok: true, userId: 'default', method: 'url-token' };
    }

    // 2. Authorization: Bearer <token>
    const authHeader = String(req.headers.authorization || '');
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return { ok: false, error: 'MISSING_BEARER_TOKEN' };
    }

    const token = match[1].trim();
    if (this.staticToken && timingSafeEqualStr(token, this.staticToken)) {
      return { ok: true, userId: 'default', method: 'static-bearer' };
    }

    const claims = this.verifySignedToken(token);
    if (claims && claims.sub) {
      return { ok: true, userId: claims.sub, method: 'oauth-bearer', scope: claims.scope || 'mcp' };
    }

    return { ok: false, error: 'INVALID_TOKEN' };
  }

  sendUnauthorized(req, res) {
    const baseUrl = this.getBaseUrl(req);
    const metadataUrl = `${baseUrl}/.well-known/oauth-protected-resource`;
    res.writeHead(401, {
      'Content-Type': 'application/json; charset=utf-8',
      'WWW-Authenticate': `Bearer resource_metadata="${metadataUrl}"`,
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({ error: 'unauthorized', message: 'Valid Bearer token or OAuth 2.1 login required.' }));
  }

  handleProtectedResourceMetadata(req, res) {
    const baseUrl = this.getBaseUrl(req);
    return {
      status: 200,
      body: {
        resource: `${baseUrl}/mcp`,
        authorization_servers: [baseUrl],
        bearer_methods_supported: ['header'],
        scopes_supported: ['mcp:tools', 'mcp:prompts']
      }
    };
  }

  handleAuthServerMetadata(req) {
    const baseUrl = this.getBaseUrl(req);
    return {
      status: 200,
      body: {
        issuer: baseUrl,
        authorization_endpoint: `${baseUrl}/oauth/authorize`,
        token_endpoint: `${baseUrl}/oauth/token`,
        registration_endpoint: `${baseUrl}/oauth/register`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
        scopes_supported: ['mcp:tools', 'mcp:prompts']
      }
    };
  }

  registerClient(body) {
    const clientId = 'brainer_' + base64UrlEncode(crypto.randomBytes(12));
    const redirectUris = Array.isArray(body && body.redirect_uris) ? body.redirect_uris : [];
    const client = {
      client_id: clientId,
      client_name: String((body && body.client_name) || 'AI Connector Client'),
      redirect_uris: redirectUris,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code'],
      response_types: ['code']
    };
    this.clients.set(clientId, client);
    return client;
  }

  renderAuthorizePage(query, errorMsg) {
    const clientId = query.get('client_id') || '';
    const redirectUri = query.get('redirect_uri') || '';
    const state = query.get('state') || '';
    const scope = query.get('scope') || 'mcp:tools mcp:prompts';
    const codeChallenge = query.get('code_challenge') || '';
    const codeChallengeMethod = query.get('code_challenge_method') || 'S256';
    const requiresPin = Boolean(this.pin);

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Authorize Brainer AI Plugin</title>
  <style>
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:#0b0f17; color:#eef2f8; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:16px; }
    .card { width:100%; max-width:410px; background:#131a26; border:1px solid #243147; border-radius:16px; padding:22px; box-shadow:0 16px 40px rgba(0,0,0,.45); }
    h1 { margin:0 0 6px; font-size:19px; }
    p { margin:0 0 14px; font-size:13px; color:#94a3b8; line-height:1.5; }
    .err { background:rgba(239,68,68,.15); border:1px solid rgba(239,68,68,.4); color:#fca5a5; padding:9px 12px; border-radius:9px; font-size:13px; margin-bottom:12px; }
    label { display:block; font-size:12px; color:#cbd5e1; margin-bottom:6px; }
    input[type=password] { width:100%; box-sizing:border-box; padding:10px 12px; border-radius:9px; border:1px solid #2b3850; background:#0a0f18; color:#fff; font-size:14px; margin-bottom:14px; }
    button { width:100%; border:0; border-radius:10px; padding:11px 14px; font-size:14px; font-weight:600; cursor:pointer; background:linear-gradient(135deg,#d97757,#4e8cff); color:#fff; }
    .meta { font-size:11px; color:#64748b; margin-top:12px; word-break:break-all; }
  </style>
</head>
<body>
  <form class="card" method="POST" action="/oauth/authorize">
    <h1>Connect Brainer AI Plugin</h1>
    <p>Grant your Claude or Gemini connector permission to grab and continue single conversations (no unrelated memory).</p>
    ${errorMsg ? `<div class="err">${escapeHtml(errorMsg)}</div>` : ''}
    <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
    <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
    <input type="hidden" name="state" value="${escapeHtml(state)}" />
    <input type="hidden" name="scope" value="${escapeHtml(scope)}" />
    <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
    <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}" />
    ${
      requiresPin
        ? '<label for="pin">Personal Access PIN</label><input id="pin" name="pin" type="password" placeholder="Enter your BRAINER_PIN" required autofocus />'
        : ''
    }
    <button type="submit">Authorize Connector</button>
    <div class="meta">Client: ${escapeHtml(clientId || 'AI Connector')}<br/>Scope: ${escapeHtml(scope)}</div>
  </form>
</body>
</html>`;
  }

  completeAuthorization(formParams) {
    const params = formParams instanceof URLSearchParams ? formParams : new URLSearchParams(formParams);
    const clientId = params.get('client_id') || '';
    const redirectUri = params.get('redirect_uri') || '';
    const state = params.get('state') || '';
    const scope = params.get('scope') || 'mcp:tools mcp:prompts';
    const codeChallenge = params.get('code_challenge') || '';
    const codeChallengeMethod = params.get('code_challenge_method') || 'S256';
    const submittedPin = params.get('pin') || '';

    if (!redirectUri) {
      return { ok: false, status: 400, error: 'Missing redirect_uri' };
    }

    if (this.pin && !timingSafeEqualStr(submittedPin, this.pin)) {
      return { ok: false, status: 403, error: 'Invalid PIN. Please try again.' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const code = 'bcode_' + this.signToken({
      kind: 'auth_code',
      jti: base64UrlEncode(crypto.randomBytes(12)),
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod,
      userId: 'default',
      scope,
      iat: nowSec,
      exp: nowSec + Math.floor(CODE_TTL_MS / 1000)
    });

    const target = new URL(redirectUri);
    target.searchParams.set('code', code);
    if (state) target.searchParams.set('state', state);
    return { ok: true, redirectTo: target.toString() };
  }

  exchangeCodeForToken(params) {
    const grantType = params.get('grant_type');
    if (grantType !== 'authorization_code') {
      return { status: 400, body: { error: 'unsupported_grant_type' } };
    }

    const rawCode = params.get('code') || '';
    const redirectUri = params.get('redirect_uri') || '';
    const codeVerifier = params.get('code_verifier') || '';

    const tokenStr = rawCode.startsWith('bcode_') ? rawCode.slice(6) : '';
    const record = tokenStr ? this.verifySignedToken(tokenStr) : null;

    if (!record || record.kind !== 'auth_code') {
      return { status: 400, body: { error: 'invalid_grant', error_description: 'Code invalid or expired' } };
    }

    const nowMs = Date.now();
    for (const [jti, expMs] of this.usedCodes.entries()) {
      if (expMs <= nowMs) this.usedCodes.delete(jti);
    }
    if (record.jti && this.usedCodes.has(record.jti)) {
      return { status: 400, body: { error: 'invalid_grant', error_description: 'Authorization code already used' } };
    }
    if (record.jti) {
      this.usedCodes.set(record.jti, (record.exp || 0) * 1000);
    }

    if (record.redirectUri && redirectUri && record.redirectUri !== redirectUri) {
      return { status: 400, body: { error: 'invalid_grant', error_description: 'redirect_uri mismatch' } };
    }

    if (record.codeChallenge) {
      if (record.codeChallengeMethod && record.codeChallengeMethod !== 'S256') {
        return { status: 400, body: { error: 'invalid_request', error_description: 'Only S256 PKCE supported' } };
      }
      const computed = base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest());
      if (!timingSafeEqualStr(computed, record.codeChallenge)) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'PKCE verification failed' } };
      }
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const accessToken = this.signToken({
      sub: record.userId,
      scope: record.scope,
      iat: nowSec,
      exp: nowSec + TOKEN_TTL_SEC
    });

    return {
      status: 200,
      body: {
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: TOKEN_TTL_SEC,
        scope: record.scope
      }
    };
  }
}

module.exports = {
  AuthManager,
  base64UrlEncode
};
