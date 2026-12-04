const crypto = require('crypto');
const { URL, URLSearchParams } = require('url');

const CODE_TTL_SEC = 5 * 60; // 5 minutes
const ACCESS_TOKEN_TTL_SEC = 60 * 60; // 1 hour
const REFRESH_TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const WEB_SESSION_TTL_SEC = 7 * 24 * 60 * 60; // 7 days
const OAUTH_STATE_TTL_SEC = 10 * 60; // 10 minutes
const DEFAULT_MAX_USERS = Math.max(0, Number(process.env.SWITCHCONVO_MAX_USERS || 500));

const DEFAULT_ALLOWED_REDIRECT_HOSTS = [
  'claude.ai',
  'www.claude.ai',
  'gemini.google.com',
  'aistudio.google.com',
  'antigravity.google',
  'chatgpt.com',
  'chat.openai.com',
  'localhost',
  '127.0.0.1'
];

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

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function isLocalhostHost(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function parseAllowedHosts(extraHosts) {
  const set = new Set(DEFAULT_ALLOWED_REDIRECT_HOSTS);
  const raw = extraHosts || process.env.SWITCHCONVO_ALLOWED_REDIRECT_HOSTS || '';
  const list = Array.isArray(raw) ? raw : String(raw).split(',');
  for (const h of list) {
    const clean = String(h || '').trim().toLowerCase();
    if (clean) set.add(clean);
  }
  return set;
}

class AuthManager {
  constructor(options = {}) {
    this.secret = options.secret || process.env.SWITCHCONVO_AUTH_SECRET || crypto.randomBytes(32).toString('hex');
    this.pin = options.pin !== undefined ? options.pin : (process.env.SWITCHCONVO_PIN || '');
    this.staticToken = options.staticToken !== undefined
      ? options.staticToken
      : (process.env.SWITCHCONVO_ACCESS_TOKEN || '');
    this.requireAuth = options.requireAuth !== undefined
      ? Boolean(options.requireAuth)
      : process.env.SWITCHCONVO_NO_AUTH !== '1';

    this.googleClientId = options.googleClientId !== undefined
      ? options.googleClientId
      : (process.env.GOOGLE_CLIENT_ID || '');
    this.googleClientSecret = options.googleClientSecret !== undefined
      ? options.googleClientSecret
      : (process.env.GOOGLE_CLIENT_SECRET || '');
    this.maxUsers = options.maxUsers !== undefined ? Number(options.maxUsers) : DEFAULT_MAX_USERS;
    this.allowedRedirectHosts = parseAllowedHosts(options.allowedRedirectHosts);
    this.store = options.store || null;

    // In-memory fallbacks when no store is attached (e.g. unit tests)
    this._memClients = new Map();
    this._memUsedCodes = new Map();
    this._memTokenVersions = new Map();
    this._memUsers = new Set();
  }

  isGoogleAuthEnabled() {
    return Boolean(this.googleClientId && this.googleClientSecret);
  }

  getAuthModeLabel() {
    if (!this.requireAuth) return 'Open (Local Dev)';
    if (this.isGoogleAuthEnabled()) return 'Google OAuth 2.1 (Multi-User)';
    if (this.staticToken) return 'OAuth 2.1 + Bearer Token';
    return 'OAuth 2.1 (PIN / Self-Host)';
  }

  getBaseUrl(req) {
    const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    const host = (req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3847').split(',')[0].trim();
    return `${proto}://${host}`;
  }

  signToken(payload) {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'SWC' }));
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

  // --- Store-backed state helpers with in-memory fallback ---

  async _saveClient(clientId, client) {
    if (this.store && typeof this.store.saveOAuthClient === 'function') {
      await this.store.saveOAuthClient(clientId, client);
      return;
    }
    this._memClients.set(clientId, client);
  }

  async _getClient(clientId) {
    if (!clientId) return null;
    if (this.store && typeof this.store.getOAuthClient === 'function') {
      return await this.store.getOAuthClient(clientId);
    }
    return this._memClients.get(clientId) || null;
  }

  async _consumeJti(jti, ttlSec = CODE_TTL_SEC) {
    if (!jti) return true;
    if (this.store && typeof this.store.consumeAuthCodeJti === 'function') {
      return await this.store.consumeAuthCodeJti(jti, ttlSec);
    }
    const nowMs = Date.now();
    for (const [k, expMs] of this._memUsedCodes.entries()) {
      if (expMs <= nowMs) this._memUsedCodes.delete(k);
    }
    if (this._memUsedCodes.has(jti)) return false;
    this._memUsedCodes.set(jti, nowMs + ttlSec * 1000);
    return true;
  }

  async _getTokenVersion(userId) {
    if (this.store && typeof this.store.getTokenVersion === 'function') {
      return await this.store.getTokenVersion(userId);
    }
    return this._memTokenVersions.get(String(userId)) || 1;
  }

  async bumpTokenVersion(userId) {
    if (this.store && typeof this.store.bumpTokenVersion === 'function') {
      return await this.store.bumpTokenVersion(userId);
    }
    const next = (this._memTokenVersions.get(String(userId)) || 1) + 1;
    this._memTokenVersions.set(String(userId), next);
    return next;
  }

  async _registerUserWithCap(userId) {
    if (this.store && typeof this.store.registerUserWithCap === 'function') {
      return await this.store.registerUserWithCap(userId, this.maxUsers);
    }
    const uid = String(userId);
    if (this._memUsers.has(uid)) {
      return { allowed: true, isNew: false, userCount: this._memUsers.size, maxUsers: this.maxUsers };
    }
    if (this.maxUsers > 0 && this._memUsers.size >= this.maxUsers) {
      return { allowed: false, isNew: true, userCount: this._memUsers.size, maxUsers: this.maxUsers };
    }
    this._memUsers.add(uid);
    return { allowed: true, isNew: true, userCount: this._memUsers.size, maxUsers: this.maxUsers };
  }

  // --- Redirect URI Validation ---

  isSafeRedirectUri(uriStr) {
    try {
      const parsed = new URL(String(uriStr || ''));
      if (parsed.protocol === 'https:') return true;
      if (parsed.protocol === 'http:' && isLocalhostHost(parsed.hostname.toLowerCase())) return true;
      return false;
    } catch (_err) {
      return false;
    }
  }

  isAllowedRedirectHost(uriStr) {
    try {
      const parsed = new URL(String(uriStr || ''));
      const host = parsed.hostname.toLowerCase();
      if (this.allowedRedirectHosts.has(host)) return true;
      // Allow subdomains of claude.ai and google.com (e.g. mobile/web connector callbacks)
      if (host.endsWith('.claude.ai') || host.endsWith('.google.com') || host.endsWith('.openai.com')) {
        return true;
      }
      return false;
    } catch (_err) {
      return false;
    }
  }

  async validateRedirectUri(clientId, redirectUri) {
    if (!redirectUri || !this.isSafeRedirectUri(redirectUri)) {
      return { ok: false, error: 'Invalid redirect_uri: HTTPS (or localhost for dev) is required.' };
    }

    const client = await this._getClient(clientId);
    if (client && Array.isArray(client.redirect_uris) && client.redirect_uris.length > 0) {
      if (!client.redirect_uris.includes(redirectUri)) {
        return { ok: false, error: 'redirect_uri does not match registered client.' };
      }
      return { ok: true };
    }

    if (!this.isAllowedRedirectHost(redirectUri)) {
      return { ok: false, error: 'Untrusted redirect_uri host. Register your OAuth client first.' };
    }
    return { ok: true };
  }

  // --- Request Authentication ---

  async authenticateRequest(req, urlToken) {
    if (!this.requireAuth) {
      return { ok: true, userId: 'default', method: 'open' };
    }

    // 1. Optional URL path token (/mcp/<token>) — local/self-host only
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
    if (!claims || !claims.sub) {
      return { ok: false, error: 'INVALID_TOKEN' };
    }
    if (claims.kind && claims.kind !== 'access') {
      return { ok: false, error: 'INVALID_TOKEN_KIND' };
    }

    // Check revocation version
    const currentVer = await this._getTokenVersion(claims.sub);
    const tokenVer = Number(claims.ver || 1);
    if (tokenVer < currentVer) {
      return { ok: false, error: 'TOKEN_REVOKED' };
    }

    return { ok: true, userId: claims.sub, method: 'oauth-bearer', scope: claims.scope || 'mcp' };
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

  // --- OAuth 2.1 Discovery & Dynamic Client Registration ---

  handleProtectedResourceMetadata(req) {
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
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
        scopes_supported: ['mcp:tools', 'mcp:prompts']
      }
    };
  }

  async registerClient(body) {
    const rawUris = Array.isArray(body && body.redirect_uris) ? body.redirect_uris : [];
    const validUris = [];
    for (const u of rawUris) {
      if (!this.isSafeRedirectUri(u)) {
        throw new Error(`Invalid redirect_uri: ${u}`);
      }
      validUris.push(String(u));
    }

    const clientId = 'switchconvo_' + base64UrlEncode(crypto.randomBytes(12));
    const client = {
      client_id: clientId,
      client_name: String((body && body.client_name) || 'AI Connector Client').slice(0, 80),
      redirect_uris: validUris,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code']
    };
    await this._saveClient(clientId, client);
    return client;
  }

  // --- Google OAuth 2.0 Federation ---

  createGoogleAuthorizeUrl(req, flowPayload) {
    const baseUrl = this.getBaseUrl(req);
    const nowSec = Math.floor(Date.now() / 1000);
    const signedState = this.signToken({
      kind: 'google_state',
      nonce: base64UrlEncode(crypto.randomBytes(8)),
      ...flowPayload,
      iat: nowSec,
      exp: nowSec + OAUTH_STATE_TTL_SEC
    });

    const params = new URLSearchParams({
      client_id: this.googleClientId,
      redirect_uri: `${baseUrl}/oauth/callback/google`,
      response_type: 'code',
      scope: 'openid email',
      prompt: 'select_account',
      state: signedState
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleGoogleCallback(req, queryParams) {
    const error = queryParams.get('error');
    if (error) {
      return { ok: false, status: 400, error: `Google sign-in was cancelled or failed (${error}).` };
    }

    const code = queryParams.get('code') || '';
    const stateStr = queryParams.get('state') || '';
    const state = this.verifySignedToken(stateStr);
    if (!code || !state || state.kind !== 'google_state') {
      return { ok: false, status: 400, error: 'Invalid or expired login state. Please try connecting again.' };
    }

    const baseUrl = this.getBaseUrl(req);
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.googleClientId,
        client_secret: this.googleClientSecret,
        redirect_uri: `${baseUrl}/oauth/callback/google`,
        grant_type: 'authorization_code'
      })
    });

    if (!tokenRes.ok) {
      return { ok: false, status: 502, error: 'Failed to verify sign-in with Google. Please try again.' };
    }
    const tokenJson = await tokenRes.json();
    if (!tokenJson.access_token) {
      return { ok: false, status: 502, error: 'Google did not return an access token.' };
    }

    const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` }
    });
    if (!userRes.ok) {
      return { ok: false, status: 502, error: 'Failed to fetch verified user identity from Google.' };
    }
    const profile = await userRes.json();
    if (!profile || !profile.sub) {
      return { ok: false, status: 502, error: 'Google profile missing subject identifier.' };
    }

    // Anonymized deterministic user ID (same across Claude & Gemini for this Google account)
    const userHash = crypto
      .createHash('sha256')
      .update(`google:${profile.sub}`)
      .digest('hex')
      .slice(0, 24);
    const userId = `g_${userHash}`;

    // Enforce early-access user cap (default 500 users)
    const capCheck = await this._registerUserWithCap(userId);
    if (!capCheck.allowed) {
      return {
        ok: false,
        status: 403,
        capFull: true,
        userCount: capCheck.userCount,
        maxUsers: capCheck.maxUsers,
        error: 'Early Access is currently full.'
      };
    }

    // Web Account Console login flow
    if (state.flow === 'account') {
      const cookie = this.createSessionCookie(req, userId);
      return { ok: true, flow: 'account', redirectTo: '/account', setCookie: cookie };
    }

    // MCP OAuth 2.1 authorization flow
    const check = await this.validateRedirectUri(state.clientId, state.redirectUri);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }

    const authCode = this._issueAuthCode({
      clientId: state.clientId || '',
      redirectUri: state.redirectUri,
      codeChallenge: state.codeChallenge || '',
      codeChallengeMethod: state.codeChallengeMethod || 'S256',
      userId,
      scope: state.scope || 'mcp:tools mcp:prompts'
    });

    const target = new URL(state.redirectUri);
    target.searchParams.set('code', authCode);
    if (state.clientState) target.searchParams.set('state', state.clientState);
    return { ok: true, flow: 'mcp', redirectTo: target.toString() };
  }

  // --- Web Account Session Cookies ---

  createSessionCookie(req, userId) {
    const nowSec = Math.floor(Date.now() / 1000);
    const token = this.signToken({
      kind: 'web_session',
      sub: userId,
      iat: nowSec,
      exp: nowSec + WEB_SESSION_TTL_SEC
    });
    const isHttps = this.getBaseUrl(req).startsWith('https://');
    const parts = [
      `swc_session=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${WEB_SESSION_TTL_SEC}`
    ];
    if (isHttps) parts.push('Secure');
    return parts.join('; ');
  }

  clearSessionCookie(req) {
    const isHttps = this.getBaseUrl(req).startsWith('https://');
    const parts = ['swc_session=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
    if (isHttps) parts.push('Secure');
    return parts.join('; ');
  }

  authenticateWebSession(req) {
    const cookies = parseCookies(req.headers.cookie);
    const raw = cookies.swc_session;
    if (!raw) return null;
    const claims = this.verifySignedToken(raw);
    if (!claims || claims.kind !== 'web_session' || !claims.sub) return null;
    return { userId: claims.sub };
  }

  // --- Authorize Page & Code Issuance ---

  _issueAuthCode({ clientId, redirectUri, codeChallenge, codeChallengeMethod, userId, scope }) {
    const nowSec = Math.floor(Date.now() / 1000);
    return (
      'scode_' +
      this.signToken({
        kind: 'auth_code',
        jti: base64UrlEncode(crypto.randomBytes(12)),
        clientId,
        redirectUri,
        codeChallenge,
        codeChallengeMethod,
        userId,
        scope,
        iat: nowSec,
        exp: nowSec + CODE_TTL_SEC
      })
    );
  }

  renderAuthorizePage(req, query, errorMsg) {
    const clientId = query.get('client_id') || '';
    const redirectUri = query.get('redirect_uri') || '';
    const state = query.get('state') || '';
    const scope = query.get('scope') || 'mcp:tools mcp:prompts';
    const codeChallenge = query.get('code_challenge') || '';
    const codeChallengeMethod = query.get('code_challenge_method') || 'S256';
    const useGoogle = this.isGoogleAuthEnabled();
    const requiresPin = !useGoogle && Boolean(this.pin);

    let googleHref = '';
    if (useGoogle && redirectUri) {
      googleHref = this.createGoogleAuthorizeUrl(req, {
        flow: 'mcp',
        clientId,
        redirectUri,
        clientState: state,
        scope,
        codeChallenge,
        codeChallengeMethod
      });
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Connect switchconvo</title>
  <style>
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:#0b0f17; color:#eef2f8; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:16px; }
    .card { width:100%; max-width:420px; background:#131a26; border:1px solid #243147; border-radius:16px; padding:24px; box-shadow:0 16px 40px rgba(0,0,0,.45); }
    h1 { margin:0 0 6px; font-size:20px; }
    p { margin:0 0 14px; font-size:13px; color:#94a3b8; line-height:1.5; }
    .err { background:rgba(239,68,68,.15); border:1px solid rgba(239,68,68,.4); color:#fca5a5; padding:9px 12px; border-radius:9px; font-size:13px; margin-bottom:12px; }
    label { display:block; font-size:12px; color:#cbd5e1; margin-bottom:6px; }
    input[type=password] { width:100%; box-sizing:border-box; padding:10px 12px; border-radius:9px; border:1px solid #2b3850; background:#0a0f18; color:#fff; font-size:14px; margin-bottom:14px; }
    .btn { display:block; width:100%; box-sizing:border-box; text-align:center; text-decoration:none; border:0; border-radius:10px; padding:12px 14px; font-size:14px; font-weight:600; cursor:pointer; background:linear-gradient(135deg,#d97757,#4e8cff); color:#fff; }
    .btn-google { background:#fff; color:#111827; }
    .note { font-size:12px; color:#94a3b8; margin-top:12px; }
    .meta { font-size:11px; color:#64748b; margin-top:14px; border-top:1px solid #1e293b; padding-top:10px; word-break:break-all; }
    a.link { color:#93c5fd; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Connect switchconvo</h1>
    <p>Sign in once to hand off single conversations between Claude &amp; Gemini using <strong>convo grab this</strong> and <strong>convo continue this</strong>. Encrypted at rest &amp; auto-deleted in 6 hours.</p>
    ${errorMsg ? `<div class="err">${escapeHtml(errorMsg)}</div>` : ''}
    ${
      useGoogle
        ? `<a class="btn btn-google" href="${escapeHtml(googleHref)}">Continue with Google</a>
           <p class="note">Use the same Google account in Claude and Gemini so both apps share your private handoff slots.</p>`
        : `<form method="POST" action="/oauth/authorize">
             <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
             <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
             <input type="hidden" name="state" value="${escapeHtml(state)}" />
             <input type="hidden" name="scope" value="${escapeHtml(scope)}" />
             <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
             <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}" />
             ${
               requiresPin
                 ? '<label for="pin">Personal Access PIN</label><input id="pin" name="pin" type="password" placeholder="Enter your SWITCHCONVO_PIN" required autofocus />'
                 : ''
             }
             <button class="btn" type="submit">Authorize Connector</button>
           </form>`
    }
    <div class="meta">
      Client: ${escapeHtml(clientId || 'AI Connector')}<br/>
      Scope: ${escapeHtml(scope)} · <a class="link" href="/privacy">Privacy</a> · <a class="link" href="/terms">Terms</a>
    </div>
  </div>
</body>
</html>`;
  }

  async completeAuthorization(formParams) {
    if (this.isGoogleAuthEnabled()) {
      return { ok: false, status: 400, error: 'Please sign in with Google.' };
    }

    const params = formParams instanceof URLSearchParams ? formParams : new URLSearchParams(formParams);
    const clientId = params.get('client_id') || '';
    const redirectUri = params.get('redirect_uri') || '';
    const state = params.get('state') || '';
    const scope = params.get('scope') || 'mcp:tools mcp:prompts';
    const codeChallenge = params.get('code_challenge') || '';
    const codeChallengeMethod = params.get('code_challenge_method') || 'S256';
    const submittedPin = params.get('pin') || '';

    const check = await this.validateRedirectUri(clientId, redirectUri);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }

    if (this.pin && !timingSafeEqualStr(submittedPin, this.pin)) {
      return { ok: false, status: 403, error: 'Invalid PIN. Please try again.' };
    }

    const code = this._issueAuthCode({
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod,
      userId: 'default',
      scope
    });

    const target = new URL(redirectUri);
    target.searchParams.set('code', code);
    if (state) target.searchParams.set('state', state);
    return { ok: true, redirectTo: target.toString() };
  }

  async _issueTokenPair(userId, scope) {
    const nowSec = Math.floor(Date.now() / 1000);
    const ver = await this._getTokenVersion(userId);

    const accessToken = this.signToken({
      kind: 'access',
      sub: userId,
      ver,
      scope,
      iat: nowSec,
      exp: nowSec + ACCESS_TOKEN_TTL_SEC
    });

    const refreshToken =
      'sref_' +
      this.signToken({
        kind: 'refresh',
        jti: base64UrlEncode(crypto.randomBytes(12)),
        sub: userId,
        ver,
        scope,
        iat: nowSec,
        exp: nowSec + REFRESH_TOKEN_TTL_SEC
      });

    return {
      status: 200,
      body: {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SEC,
        scope
      }
    };
  }

  async exchangeCodeForToken(params) {
    const grantType = params.get('grant_type');

    if (grantType === 'refresh_token') {
      const rawRefresh = params.get('refresh_token') || '';
      const tokenStr = rawRefresh.startsWith('sref_') ? rawRefresh.slice(5) : '';
      const record = tokenStr ? this.verifySignedToken(tokenStr) : null;
      if (!record || record.kind !== 'refresh' || !record.sub) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'Refresh token invalid or expired' } };
      }

      const currentVer = await this._getTokenVersion(record.sub);
      if (Number(record.ver || 1) < currentVer) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'Token has been revoked' } };
      }

      const fresh = await this._consumeJti(`ref:${record.jti}`, REFRESH_TOKEN_TTL_SEC);
      if (!fresh) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'Refresh token already used' } };
      }

      return await this._issueTokenPair(record.sub, record.scope || 'mcp:tools mcp:prompts');
    }

    if (grantType !== 'authorization_code') {
      return { status: 400, body: { error: 'unsupported_grant_type' } };
    }

    const rawCode = params.get('code') || '';
    const redirectUri = params.get('redirect_uri') || '';
    const codeVerifier = params.get('code_verifier') || '';

    const tokenStr = rawCode.startsWith('scode_') ? rawCode.slice(6) : '';
    const record = tokenStr ? this.verifySignedToken(tokenStr) : null;

    if (!record || record.kind !== 'auth_code') {
      return { status: 400, body: { error: 'invalid_grant', error_description: 'Code invalid or expired' } };
    }

    const fresh = await this._consumeJti(record.jti, CODE_TTL_SEC);
    if (!fresh) {
      return { status: 400, body: { error: 'invalid_grant', error_description: 'Authorization code already used' } };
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

    return await this._issueTokenPair(record.userId, record.scope || 'mcp:tools mcp:prompts');
  }
}

module.exports = {
  AuthManager,
  base64UrlEncode,
  escapeHtml,
  ACCESS_TOKEN_TTL_SEC,
  REFRESH_TOKEN_TTL_SEC,
  DEFAULT_MAX_USERS
};
