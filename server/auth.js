const crypto = require('crypto');
const { URL, URLSearchParams } = require('url');

const CODE_TTL_SEC = 5 * 60; // 5 minutes
const UPSTREAM_STATE_TTL_SEC = 10 * 60; // 10 minutes
const DEFAULT_ACCESS_TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days (avoids frequent MCP re-auth prompts)
const DEFAULT_REFRESH_TOKEN_TTL_SEC = 180 * 24 * 60 * 60; // 180 days
const SESSION_COOKIE_TTL_SEC = 30 * 24 * 60 * 60; // 30 days browser SSO session
const SESSION_COOKIE_NAME = 'switchconvo_session';
const PERSONAL_TOKEN_TTL_SEC = 90 * 24 * 60 * 60; // 90 days
const SUPPORTED_SCOPES = ['mcp:tools', 'mcp:prompts', 'mcp:resources', 'offline_access'];

const DISALLOWED_SCHEMES = new Set(['javascript:', 'data:', 'vbscript:', 'file:', 'blob:']);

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

function isSafeRedirectUri(rawUri) {
  if (!rawUri || typeof rawUri !== 'string' || rawUri.length > 2048) return false;
  let parsed;
  try {
    parsed = new URL(rawUri);
  } catch (_err) {
    return false;
  }
  const protocol = parsed.protocol.toLowerCase();
  if (DISALLOWED_SCHEMES.has(protocol)) return false;
  if (parsed.username || parsed.password) return false;

  if (protocol === 'https:') {
    return Boolean(parsed.hostname);
  }
  if (protocol === 'http:') {
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  }
  // Allow native desktop/mobile app custom URI schemes (e.g. cursor://, claude://, vscode://)
  return /^[a-z][a-z0-9+.-]*:$/.test(protocol);
}

function deriveAccountUserId(provider, identifier, verifiedEmail) {
  if (verifiedEmail) {
    const emailNorm = String(verifiedEmail).trim().toLowerCase();
    const digest = crypto.createHash('sha256').update(`email:${emailNorm}`).digest('hex').slice(0, 24);
    return `acct_${digest}`;
  }
  const idNorm = `${provider}:${String(identifier || '').trim()}`;
  const digest = crypto.createHash('sha256').update(idNorm).digest('hex').slice(0, 24);
  return `acct_${digest}`;
}

function sanitizeWorkspaceUserId(rawWorkspace) {
  const cleaned = String(rawWorkspace || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return cleaned ? `ws_${cleaned}` : 'default';
}

function resolveUserIdentity(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { userId: 'default', displayName: 'Default Vault', email: '', provider: 'pin' };
  }
  if (trimmed.includes('@') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    const email = trimmed.toLowerCase();
    return {
      userId: deriveAccountUserId('email', email, email),
      displayName: email,
      email,
      provider: 'email-pin'
    };
  }
  const userId = sanitizeWorkspaceUserId(trimmed);
  return {
    userId,
    displayName: trimmed.slice(0, 48),
    email: '',
    provider: 'workspace-pin'
  };
}

function parseCookies(req) {
  const map = new Map();
  const header = String((req && req.headers && req.headers.cookie) || '');
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        map.set(key, decodeURIComponent(val));
      } catch (_err) {
        map.set(key, val);
      }
    }
  }
  return map;
}

function extractRedirectHost(redirectUri) {
  try {
    const parsed = new URL(redirectUri);
    return parsed.hostname || parsed.protocol.replace(/:$/, '');
  } catch (_err) {
    return '';
  }
}

class SlidingWindowRateLimiter {
  constructor({ windowMs = 60_000, max = 20 } = {}) {
    this.windowMs = windowMs;
    this.max = max;
    this.hits = new Map(); // key -> number[]
  }

  check(key, now = Date.now()) {
    const cutoff = now - this.windowMs;
    const prev = this.hits.get(key) || [];
    const active = prev.filter((ts) => ts > cutoff);
    if (active.length >= this.max) {
      this.hits.set(key, active);
      const retryAfterSec = Math.max(1, Math.ceil((active[0] + this.windowMs - now) / 1000));
      return { allowed: false, retryAfterSec };
    }
    active.push(now);
    this.hits.set(key, active);
    if (this.hits.size > 2000) {
      for (const [k, timestamps] of this.hits.entries()) {
        if (timestamps.every((ts) => ts <= cutoff)) this.hits.delete(k);
      }
    }
    return { allowed: true, remaining: this.max - active.length };
  }
}

class AuthManager {
  constructor(options = {}) {
    const explicitSecret =
      options.secret ||
      process.env.SWITCHCONVO_AUTH_SECRET ||
      process.env.BRAINER_AUTH_SECRET ||
      '';
    this.secretConfigured = Boolean(explicitSecret);
    this.secret = explicitSecret || crypto.randomBytes(32).toString('hex');

    this.pin =
      options.pin !== undefined
        ? options.pin
        : (process.env.SWITCHCONVO_PIN || process.env.BRAINER_PIN || '');
    this.staticToken = options.staticToken !== undefined
      ? options.staticToken
      : (process.env.SWITCHCONVO_ACCESS_TOKEN || process.env.BRAINER_ACCESS_TOKEN || '');
    this.requireAuth = options.requireAuth !== undefined
      ? Boolean(options.requireAuth)
      : (process.env.SWITCHCONVO_NO_AUTH !== '1' && process.env.BRAINER_NO_AUTH !== '1');

    this.accessTokenTtlSec =
      Number(
        options.accessTokenTtlSec ||
          process.env.SWITCHCONVO_ACCESS_TOKEN_TTL_SEC ||
          process.env.BRAINER_ACCESS_TOKEN_TTL_SEC
      ) ||
      DEFAULT_ACCESS_TOKEN_TTL_SEC;
    this.refreshTokenTtlSec =
      Number(
        options.refreshTokenTtlSec ||
          process.env.SWITCHCONVO_REFRESH_TOKEN_TTL_SEC ||
          process.env.BRAINER_REFRESH_TOKEN_TTL_SEC
      ) ||
      DEFAULT_REFRESH_TOKEN_TTL_SEC;

    // Optional Upstream Social OAuth 2.0 Providers (Google & GitHub)
    this.googleClientId = options.googleClientId || process.env.GOOGLE_CLIENT_ID || '';
    this.googleClientSecret = options.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET || '';
    this.githubClientId = options.githubClientId || process.env.GITHUB_CLIENT_ID || '';
    this.githubClientSecret = options.githubClientSecret || process.env.GITHUB_CLIENT_SECRET || '';

    const rawAllowedEmails =
      options.allowedEmails ||
      process.env.SWITCHCONVO_ALLOWED_EMAILS ||
      process.env.BRAINER_ALLOWED_EMAILS ||
      '';
    this.allowedEmails = new Set(
      String(rawAllowedEmails)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );

    this.store = options.store || null;
    this.clients = new Map(); // warm-instance cache in addition to stateless signed client_id
    this.usedCodes = new Map(); // jti -> expiresAtMs
    this.revokedJtis = new Map(); // jti -> expiresAtMs
    this.authRateLimiter = new SlidingWindowRateLimiter({
      windowMs: 60_000,
      max: Number(options.maxAuthAttemptsPerMin) || 20
    });
  }

  getEnabledSocialProviders() {
    const providers = [];
    if (this.googleClientId && this.googleClientSecret) providers.push('google');
    if (this.githubClientId && this.githubClientSecret) providers.push('github');
    return providers;
  }

  getDiagnostics() {
    return {
      required: this.requireAuth,
      oauth21: true,
      pkce: 'S256',
      refreshTokens: true,
      revocation: true,
      browserSsoSession: true,
      accessTokenTtlDays: Math.round(this.accessTokenTtlSec / 86400),
      dynamicClientRegistration: 'stateless-hmac',
      socialProviders: this.getEnabledSocialProviders(),
      pinProtected: Boolean(this.pin),
      staticTokenEnabled: Boolean(this.staticToken),
      secretConfigured: this.secretConfigured
    };
  }

  getClientIp(req) {
    const xff = req && req.headers && req.headers['x-forwarded-for'];
    if (xff) return String(xff).split(',')[0].trim();
    return (req && req.socket && req.socket.remoteAddress) || 'unknown';
  }

  checkRateLimit(req, bucket = 'auth') {
    const key = `${bucket}:${this.getClientIp(req)}`;
    return this.authRateLimiter.check(key);
  }

  getBaseUrl(req) {
    const forwardedProto = req && req.headers && req.headers['x-forwarded-proto'];
    const hostHeader = (req && req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || 'localhost:3847';
    const host = String(hostHeader).split(',')[0].trim();
    const defaultProto = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https';
    const proto = forwardedProto ? String(forwardedProto).split(',')[0].trim() : defaultProto;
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

  _pruneLocalMaps(nowMs = Date.now()) {
    for (const [jti, expMs] of this.usedCodes.entries()) {
      if (expMs <= nowMs) this.usedCodes.delete(jti);
    }
    for (const [jti, expMs] of this.revokedJtis.entries()) {
      if (expMs <= nowMs) this.revokedJtis.delete(jti);
    }
  }

  _isLocallyRevoked(jti) {
    if (!jti) return false;
    const expMs = this.revokedJtis.get(jti);
    if (!expMs) return false;
    if (expMs <= Date.now()) {
      this.revokedJtis.delete(jti);
      return false;
    }
    return true;
  }

  _extractClientCredentials(req, params) {
    let clientId = params ? params.get('client_id') || '' : '';
    let clientSecret = params ? params.get('client_secret') || '' : '';
    const authHeader = String((req && req.headers && req.headers.authorization) || '');
    const basicMatch = authHeader.match(/^Basic\s+(.+)$/i);
    if (basicMatch) {
      try {
        const decoded = Buffer.from(basicMatch[1].trim(), 'base64').toString('utf8');
        const idx = decoded.indexOf(':');
        if (idx !== -1) {
          clientId = clientId || decodeURIComponent(decoded.slice(0, idx));
          clientSecret = clientSecret || decodeURIComponent(decoded.slice(idx + 1));
        }
      } catch (_err) {
        // Ignore malformed Basic header
      }
    }
    return { clientId, clientSecret };
  }

  authenticateRequest(req, urlToken) {
    if (!this.requireAuth) {
      return { ok: true, userId: 'default', method: 'open' };
    }

    if (urlToken && this.staticToken && timingSafeEqualStr(urlToken, this.staticToken)) {
      return { ok: true, userId: 'default', method: 'url-token' };
    }

    const authHeader = String((req && req.headers && req.headers.authorization) || '');
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return { ok: false, error: 'MISSING_BEARER_TOKEN' };
    }

    const token = match[1].trim();
    if (this.staticToken && timingSafeEqualStr(token, this.staticToken)) {
      return { ok: true, userId: 'default', method: 'static-bearer' };
    }

    const claims = this.verifySignedToken(token);
    if (claims && claims.sub && claims.kind !== 'auth_code' && claims.kind !== 'refresh_token' && claims.kind !== 'browser_session') {
      if (claims.jti && this._isLocallyRevoked(claims.jti)) {
        return { ok: false, error: 'TOKEN_REVOKED' };
      }
      return {
        ok: true,
        userId: claims.sub,
        displayName: claims.name || '',
        email: claims.email || '',
        provider: claims.provider || 'oauth',
        jti: claims.jti || null,
        method: claims.kind === 'personal_token' ? 'personal-bearer' : 'oauth-bearer',
        scope: claims.scope || 'mcp:tools mcp:prompts mcp:resources'
      };
    }

    return { ok: false, error: 'INVALID_TOKEN' };
  }

  getBrowserSession(req) {
    const cookies = parseCookies(req);
    const raw = cookies.get(SESSION_COOKIE_NAME) || cookies.get('brainer_session');
    if (!raw) return null;
    const claims = this.verifySignedToken(raw);
    if (!claims || claims.kind !== 'browser_session' || !claims.sub) return null;
    return {
      userId: claims.sub,
      displayName: claims.name || claims.email || claims.sub,
      email: claims.email || '',
      provider: claims.provider || 'pin',
      autoApprove: Boolean(claims.auto),
      trustedHosts: Array.isArray(claims.hosts) ? claims.hosts : [],
      exp: claims.exp
    };
  }

  buildSessionCookieHeader(req, { userId, displayName = '', email = '', provider = 'pin', autoApprove = true, trustedHosts = [] }) {
    const nowSec = Math.floor(Date.now() / 1000);
    const uniqueHosts = Array.from(new Set(trustedHosts.filter(Boolean))).slice(-15);
    const signed = this.signToken({
      kind: 'browser_session',
      sub: String(userId || 'default'),
      name: String(displayName || '').slice(0, 80),
      email: String(email || '').slice(0, 120),
      provider: String(provider || 'pin').slice(0, 24),
      auto: Boolean(autoApprove),
      hosts: uniqueHosts,
      iat: nowSec,
      exp: nowSec + SESSION_COOKIE_TTL_SEC
    });
    const isHttps = this.getBaseUrl(req).startsWith('https://');
    const attrs = [
      `${SESSION_COOKIE_NAME}=${signed}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${SESSION_COOKIE_TTL_SEC}`
    ];
    if (isHttps) attrs.push('Secure');
    return attrs.join('; ');
  }

  buildClearSessionCookieHeader(req) {
    const isHttps = this.getBaseUrl(req).startsWith('https://');
    const attrs = [
      `${SESSION_COOKIE_NAME}=`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      'Max-Age=0'
    ];
    if (isHttps) attrs.push('Secure');
    return attrs.join('; ');
  }

  handleUserInfo(authResult) {
    return {
      sub: authResult.userId,
      name: authResult.displayName || authResult.email || authResult.userId,
      email: authResult.email || undefined,
      provider: authResult.provider || authResult.method,
      scope: authResult.scope || SUPPORTED_SCOPES.join(' ')
    };
  }

  async authenticateRequestAsync(req, urlToken) {
    const syncResult = this.authenticateRequest(req, urlToken);
    if (!syncResult.ok) return syncResult;
    if (syncResult.jti && this.store && typeof this.store.isTokenRevoked === 'function') {
      const revoked = await this.store.isTokenRevoked(syncResult.jti);
      if (revoked) {
        return { ok: false, error: 'TOKEN_REVOKED' };
      }
    }
    return syncResult;
  }

  sendUnauthorized(req, res) {
    const baseUrl = this.getBaseUrl(req);
    const metadataUrl = `${baseUrl}/.well-known/oauth-protected-resource`;
    res.writeHead(401, {
      'Content-Type': 'application/json; charset=utf-8',
      'WWW-Authenticate': `Bearer resource_metadata="${metadataUrl}", scope="${SUPPORTED_SCOPES.join(' ')}"`,
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'WWW-Authenticate',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(
      JSON.stringify({
        error: 'unauthorized',
        message: 'Valid OAuth 2.1 Bearer token required. Discover OAuth metadata via WWW-Authenticate.'
      })
    );
  }

  handleProtectedResourceMetadata(req) {
    const baseUrl = this.getBaseUrl(req);
    return {
      status: 200,
      body: {
        resource: `${baseUrl}/mcp`,
        resource_name: 'SwitchConvo MCP Server',
        authorization_servers: [baseUrl],
        bearer_methods_supported: ['header'],
        scopes_supported: SUPPORTED_SCOPES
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
        userinfo_endpoint: `${baseUrl}/oauth/userinfo`,
        registration_endpoint: `${baseUrl}/oauth/register`,
        revocation_endpoint: `${baseUrl}/oauth/revoke`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
        revocation_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
        scopes_supported: SUPPORTED_SCOPES,
        client_id_metadata_document_supported: true
      }
    };
  }

  registerClient(body) {
    const rawUris = Array.isArray(body && body.redirect_uris) ? body.redirect_uris : [];
    if (rawUris.length === 0) {
      throw new Error('At least one redirect_uri is required');
    }
    for (const uri of rawUris) {
      if (!isSafeRedirectUri(uri)) {
        throw new Error(`Invalid or unsafe redirect_uri: ${uri}`);
      }
    }

    const clientName = String((body && body.client_name) || 'AI Connector Client').slice(0, 120);
    const nowSec = Math.floor(Date.now() / 1000);
    // Stateless HMAC-signed client_id so Vercel multi-instance deployments verify redirect_uris without shared RAM
    const clientId =
      'switchconvo_' +
      this.signToken({
        kind: 'oauth_client',
        name: clientName,
        uris: rawUris.slice(0, 10),
        iat: nowSec
      });

    const client = {
      client_id: clientId,
      client_id_issued_at: nowSec,
      client_name: clientName,
      redirect_uris: rawUris.slice(0, 10),
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code']
    };
    this.clients.set(clientId, client);
    return client;
  }

  validateClientRedirect(clientId, redirectUri) {
    if (!isSafeRedirectUri(redirectUri)) {
      return { ok: false, error: 'Invalid or unsafe redirect_uri' };
    }
    const prefix =
      clientId && clientId.startsWith('switchconvo_')
        ? 'switchconvo_'
        : clientId && clientId.startsWith('brainer_')
          ? 'brainer_'
          : '';
    if (prefix) {
      const signedPart = clientId.slice(prefix.length);
      const decoded = this.verifySignedToken(signedPart);
      if (decoded && decoded.kind === 'oauth_client' && Array.isArray(decoded.uris)) {
        if (!decoded.uris.includes(redirectUri)) {
          return { ok: false, error: 'redirect_uri does not match registered client redirect_uris' };
        }
        return { ok: true, clientName: decoded.name || 'AI Connector' };
      }
      const cached = this.clients.get(clientId);
      if (cached && Array.isArray(cached.redirect_uris)) {
        if (!cached.redirect_uris.includes(redirectUri)) {
          return { ok: false, error: 'redirect_uri does not match registered client redirect_uris' };
        }
        return { ok: true, clientName: cached.client_name };
      }
    }
    return { ok: true, clientName: clientId || 'AI Connector' };
  }

  createCsrfToken(clientId, redirectUri, state) {
    const nowSec = Math.floor(Date.now() / 1000);
    return this.signToken({
      kind: 'csrf',
      cid: String(clientId || ''),
      uri: String(redirectUri || ''),
      st: String(state || ''),
      iat: nowSec,
      exp: nowSec + 15 * 60
    });
  }

  verifyCsrfToken(token, clientId, redirectUri, state) {
    const claims = this.verifySignedToken(token);
    if (!claims || claims.kind !== 'csrf') return false;
    return (
      claims.cid === String(clientId || '') &&
      claims.uri === String(redirectUri || '') &&
      claims.st === String(state || '')
    );
  }

  tryAutoAuthorize(query, req) {
    const q = query instanceof URLSearchParams ? query : new URLSearchParams(query || {});
    if (q.get('prompt') === 'login' || q.get('prompt') === 'consent') {
      return { auto: false, session: this.getBrowserSession(req) };
    }
    const session = this.getBrowserSession(req);
    if (!session) return { auto: false, session: null };

    const clientId = q.get('client_id') || '';
    const redirectUri = q.get('redirect_uri') || '';
    if (!redirectUri) return { auto: false, session };

    const redirectCheck = this.validateClientRedirect(clientId, redirectUri);
    if (!redirectCheck.ok) return { auto: false, session };

    const redirectHost = extractRedirectHost(redirectUri);
    const isTrusted = session.autoApprove || (redirectHost && session.trustedHosts.includes(redirectHost));
    if (!isTrusted) {
      return { auto: false, session };
    }

    const scope = q.get('scope') || 'mcp:tools mcp:prompts mcp:resources';
    const state = q.get('state') || '';
    const codeChallenge = q.get('code_challenge') || '';
    const codeChallengeMethod = q.get('code_challenge_method') || 'S256';
    const resource = q.get('resource') || '';

    if (codeChallenge && codeChallengeMethod && codeChallengeMethod !== 'S256') {
      return { auto: false, session };
    }

    const issued = this._issueAuthorizationRedirect({
      clientId,
      redirectUri,
      state,
      scope,
      codeChallenge,
      codeChallengeMethod,
      resource,
      userId: session.userId,
      displayName: session.displayName,
      email: session.email,
      provider: session.provider
    });

    const setCookie = this.buildSessionCookieHeader(req, {
      userId: session.userId,
      displayName: session.displayName,
      email: session.email,
      provider: session.provider,
      autoApprove: session.autoApprove,
      trustedHosts: [...session.trustedHosts, redirectHost]
    });

    return { auto: true, redirectTo: issued.redirectTo, setCookie, session };
  }

  renderAuthorizePage(query, errorMsg, session = null) {
    const q = query instanceof URLSearchParams ? query : new URLSearchParams(query || {});
    const clientId = q.get('client_id') || '';
    const redirectUri = q.get('redirect_uri') || '';
    const state = q.get('state') || '';
    const scope = q.get('scope') || 'mcp:tools mcp:prompts mcp:resources';
    const codeChallenge = q.get('code_challenge') || '';
    const codeChallengeMethod = q.get('code_challenge_method') || 'S256';
    const resource = q.get('resource') || '';
    const workspace = q.get('workspace') || '';

    const redirectCheck = redirectUri ? this.validateClientRedirect(clientId, redirectUri) : { ok: false, error: 'Missing redirect_uri parameter.' };
    if (!redirectCheck.ok) {
      return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Invalid OAuth Request</title>
<style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#0b0f17;color:#eef2f8;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:16px}.card{max-width:420px;background:#131a26;border:1px solid rgba(239,68,68,.4);border-radius:16px;padding:24px}h1{margin:0 0 8px;font-size:18px;color:#fca5a5}p{margin:0;color:#cbd5e1;font-size:14px}</style></head>
<body><div class="card"><h1>Blocked Unsafe Authorization Request</h1><p>${escapeHtml(redirectCheck.error)}</p></div></body></html>`;
    }

    const csrfToken = this.createCsrfToken(clientId, redirectUri, state);
    const requiresPin = Boolean(this.pin);
    const socialProviders = this.getEnabledSocialProviders();

    const socialParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      state,
      scope,
      code_challenge: codeChallenge,
      code_challenge_method: codeChallengeMethod,
      resource
    }).toString();

    const hiddenFields = `
      <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken)}" />
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      <input type="hidden" name="scope" value="${escapeHtml(scope)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}" />
      <input type="hidden" name="resource" value="${escapeHtml(resource)}" />`;

    const quickSessionBlock = session
      ? `<div class="session-box">
          <div class="session-title">Signed in as <strong>${escapeHtml(session.displayName)}</strong></div>
          <div class="session-sub">Vault ID: <code>${escapeHtml(session.userId)}</code> · No re-login needed</div>
          <form method="POST" action="/oauth/authorize">
            ${hiddenFields}
            <input type="hidden" name="use_session" value="1" />
            <label class="check-row"><input type="checkbox" name="auto_approve" value="1" checked /> Auto-approve my AI connectors for 30 days (0-click connect)</label>
            <button type="submit">Continue as ${escapeHtml(session.displayName)}</button>
          </form>
          <a class="switch-link" href="/oauth/authorize?${escapeHtml(socialParams)}&amp;prompt=login">Switch account or sign out</a>
        </div>`
      : '';

    const googleBtn = socialProviders.includes('google')
      ? `<a class="oauth-btn google" href="/oauth/login/google?${escapeHtml(socialParams)}">Continue with Google</a>`
      : '';
    const githubBtn = socialProviders.includes('github')
      ? `<a class="oauth-btn github" href="/oauth/login/github?${escapeHtml(socialParams)}">Continue with GitHub</a>`
      : '';
    const divider = socialProviders.length > 0
      ? `<div class="divider"><span>or sign in with email / workspace key</span></div>`
      : '';

    const fullLoginBlock = session && q.get('prompt') !== 'login'
      ? ''
      : `${googleBtn}
    ${githubBtn}
    ${divider}
    <form method="POST" action="/oauth/authorize">
      ${hiddenFields}
      <label for="workspace">Your Email or Workspace Handle (keeps your vault private &amp; synced across Claude &amp; Gemini)</label>
      <input id="workspace" name="workspace" type="text" maxlength="120" value="${escapeHtml(workspace)}" placeholder="e.g. you@gmail.com or personal" />
      ${
        requiresPin
          ? '<label for="pin">Personal Access PIN</label><input id="pin" name="pin" type="password" placeholder="Enter your SWITCHCONVO_PIN" required autofocus />'
          : ''
      }
      <label class="check-row"><input type="checkbox" name="auto_approve" value="1" checked /> Keep me signed in &amp; auto-approve AI connectors for 30 days</label>
      <button type="submit">Authorize Connector</button>
    </form>`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Authorize SwitchConvo MCP</title>
  <style>
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:#090d16; color:#eef2f8; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:16px; }
    .card { width:100%; max-width:440px; background:#121927; border:1px solid #24324a; border-radius:18px; padding:26px; box-shadow:0 20px 50px rgba(0,0,0,.55); }
    .badge { display:inline-block; font-size:11px; font-weight:600; color:#93c5fd; background:rgba(59,130,246,.14); border:1px solid rgba(59,130,246,.3); padding:3px 9px; border-radius:999px; margin-bottom:10px; }
    h1 { margin:0 0 6px; font-size:20px; }
    p { margin:0 0 16px; font-size:13px; color:#94a3b8; line-height:1.5; }
    .err { background:rgba(239,68,68,.15); border:1px solid rgba(239,68,68,.4); color:#fca5a5; padding:10px 12px; border-radius:10px; font-size:13px; margin-bottom:14px; }
    .session-box { background:#0d1422; border:1px solid #273754; border-radius:14px; padding:16px; margin-bottom:12px; }
    .session-title { font-size:14px; color:#f8fafc; margin-bottom:4px; }
    .session-sub { font-size:12px; color:#94a3b8; margin-bottom:12px; }
    .switch-link { display:block; text-align:center; margin-top:10px; font-size:12px; color:#93c5fd; text-decoration:none; }
    .oauth-btn { display:flex; align-items:center; justify-content:center; width:100%; box-sizing:border-box; padding:11px 14px; border-radius:10px; font-size:14px; font-weight:600; text-decoration:none; margin-bottom:10px; border:1px solid #2e3d59; color:#f8fafc; background:#1a2436; }
    .oauth-btn:hover { background:#223049; }
    .divider { display:flex; align-items:center; text-align:center; color:#64748b; font-size:12px; margin:14px 0; }
    .divider::before, .divider::after { content:''; flex:1; border-bottom:1px solid #233047; }
    .divider span { padding:0 10px; }
    label { display:block; font-size:12px; color:#cbd5e1; margin-bottom:5px; font-weight:500; }
    .check-row { display:flex; align-items:center; gap:8px; font-size:12px; color:#94a3b8; margin:4px 0 12px; cursor:pointer; }
    input[type=password], input[type=text] { width:100%; box-sizing:border-box; padding:10px 12px; border-radius:9px; border:1px solid #2b3850; background:#0a0f18; color:#fff; font-size:14px; margin-bottom:12px; }
    button { width:100%; border:0; border-radius:10px; padding:12px 14px; font-size:14px; font-weight:600; cursor:pointer; background:linear-gradient(135deg,#2563eb,#7c3aed); color:#fff; margin-top:4px; }
    code { background:#0a0f18; padding:2px 6px; border-radius:5px; color:#93c5fd; font-size:11px; }
    .meta { font-size:11px; color:#64748b; margin-top:14px; padding-top:12px; border-top:1px solid #1e293b; word-break:break-all; line-height:1.5; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">OAuth 2.1 + PKCE · 30-Day Seamless SSO</span>
    <h1>Connect SwitchConvo MCP</h1>
    <p>Allow <strong>${escapeHtml(redirectCheck.clientName)}</strong> to grab and continue individual conversations without importing unrelated chat memory.</p>
    ${errorMsg ? `<div class="err">${escapeHtml(errorMsg)}</div>` : ''}
    ${quickSessionBlock}
    ${fullLoginBlock}
    <div class="meta">
      Redirect: ${escapeHtml(redirectUri)}<br/>
      Scopes: ${escapeHtml(scope)}
    </div>
  </div>
</body>
</html>`;
  }

  _issueAuthorizationRedirect({
    clientId,
    redirectUri,
    state,
    scope,
    codeChallenge,
    codeChallengeMethod,
    resource,
    userId,
    displayName = '',
    email = '',
    provider = 'pin'
  }) {
    const nowSec = Math.floor(Date.now() / 1000);
    const code =
      'bcode_' +
      this.signToken({
        kind: 'auth_code',
        jti: base64UrlEncode(crypto.randomBytes(12)),
        clientId: String(clientId || ''),
        redirectUri: String(redirectUri),
        codeChallenge: String(codeChallenge || ''),
        codeChallengeMethod: String(codeChallengeMethod || 'S256'),
        resource: String(resource || ''),
        userId: String(userId || 'default'),
        name: String(displayName || '').slice(0, 80),
        email: String(email || '').slice(0, 120),
        provider: String(provider || 'pin').slice(0, 24),
        scope: String(scope || 'mcp:tools mcp:prompts mcp:resources'),
        iat: nowSec,
        exp: nowSec + CODE_TTL_SEC
      });

    const target = new URL(redirectUri);
    target.searchParams.set('code', code);
    if (state) target.searchParams.set('state', state);
    return { ok: true, redirectTo: target.toString(), code };
  }

  completeAuthorization(formParams, req) {
    const params = formParams instanceof URLSearchParams ? formParams : new URLSearchParams(formParams || {});
    const clientId = params.get('client_id') || '';
    const redirectUri = params.get('redirect_uri') || '';
    const state = params.get('state') || '';
    const scope = params.get('scope') || 'mcp:tools mcp:prompts mcp:resources';
    const codeChallenge = params.get('code_challenge') || '';
    const codeChallengeMethod = params.get('code_challenge_method') || 'S256';
    const resource = params.get('resource') || '';
    const submittedPin = params.get('pin') || '';
    const csrfToken = params.get('csrf_token') || '';
    const workspace = params.get('workspace') || '';
    const useSession = params.get('use_session') === '1';
    const autoApprove = params.get('auto_approve') !== '0';

    if (!redirectUri) {
      return { ok: false, status: 400, error: 'Missing redirect_uri' };
    }

    const redirectCheck = this.validateClientRedirect(clientId, redirectUri);
    if (!redirectCheck.ok) {
      return { ok: false, status: 400, error: redirectCheck.error };
    }

    // Enforce CSRF token whenever submitted by browser form or on cross-site fetch metadata
    const secFetchSite = req && req.headers && req.headers['sec-fetch-site'];
    if (csrfToken || secFetchSite === 'cross-site') {
      if (!this.verifyCsrfToken(csrfToken, clientId, redirectUri, state)) {
        return { ok: false, status: 403, error: 'Authorization session expired or invalid CSRF token. Please reload and try again.' };
      }
    }

    if (codeChallenge && codeChallengeMethod && codeChallengeMethod !== 'S256') {
      return { ok: false, status: 400, error: 'Only S256 PKCE code_challenge_method is supported.' };
    }

    let identity;
    let existingTrustedHosts = [];
    if (useSession) {
      const existingSession = this.getBrowserSession(req);
      if (!existingSession) {
        return { ok: false, status: 401, error: 'Browser session expired. Please sign in again.' };
      }
      identity = {
        userId: existingSession.userId,
        displayName: existingSession.displayName,
        email: existingSession.email,
        provider: existingSession.provider
      };
      existingTrustedHosts = existingSession.trustedHosts || [];
    } else {
      if (this.pin && !timingSafeEqualStr(submittedPin, this.pin)) {
        return { ok: false, status: 403, error: 'Invalid PIN. Please try again.' };
      }
      identity = resolveUserIdentity(workspace);
    }

    const issued = this._issueAuthorizationRedirect({
      clientId,
      redirectUri,
      state,
      scope,
      codeChallenge,
      codeChallengeMethod,
      resource,
      userId: identity.userId,
      displayName: identity.displayName,
      email: identity.email,
      provider: identity.provider
    });

    const redirectHost = extractRedirectHost(redirectUri);
    const setCookie = req
      ? this.buildSessionCookieHeader(req, {
          userId: identity.userId,
          displayName: identity.displayName,
          email: identity.email,
          provider: identity.provider,
          autoApprove,
          trustedHosts: [...existingTrustedHosts, redirectHost]
        })
      : null;

    return { ...issued, setCookie };
  }

  /**
   * Starts upstream Google or GitHub OAuth 2.0 login flow from /oauth/authorize.
   */
  startSocialLogin(provider, query, req) {
    const q = query instanceof URLSearchParams ? query : new URLSearchParams(query || {});
    const clientId = q.get('client_id') || '';
    const redirectUri = q.get('redirect_uri') || '';
    const state = q.get('state') || '';
    const scope = q.get('scope') || 'mcp:tools mcp:prompts mcp:resources';
    const codeChallenge = q.get('code_challenge') || '';
    const codeChallengeMethod = q.get('code_challenge_method') || 'S256';
    const resource = q.get('resource') || '';

    const redirectCheck = this.validateClientRedirect(clientId, redirectUri);
    if (!redirectCheck.ok) {
      return { ok: false, status: 400, error: redirectCheck.error };
    }

    const baseUrl = this.getBaseUrl(req);
    const nowSec = Math.floor(Date.now() / 1000);
    const upstreamState = this.signToken({
      kind: 'upstream_oauth',
      provider,
      nonce: base64UrlEncode(crypto.randomBytes(12)),
      clientId,
      redirectUri,
      state,
      scope,
      codeChallenge,
      codeChallengeMethod,
      resource,
      iat: nowSec,
      exp: nowSec + UPSTREAM_STATE_TTL_SEC
    });

    if (provider === 'google') {
      if (!this.googleClientId || !this.googleClientSecret) {
        return { ok: false, status: 400, error: 'Google OAuth is not configured on this server.' };
      }
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', this.googleClientId);
      authUrl.searchParams.set('redirect_uri', `${baseUrl}/oauth/callback/google`);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('state', upstreamState);
      authUrl.searchParams.set('prompt', 'select_account');
      return { ok: true, redirectTo: authUrl.toString() };
    }

    if (provider === 'github') {
      if (!this.githubClientId || !this.githubClientSecret) {
        return { ok: false, status: 400, error: 'GitHub OAuth is not configured on this server.' };
      }
      const authUrl = new URL('https://github.com/login/oauth/authorize');
      authUrl.searchParams.set('client_id', this.githubClientId);
      authUrl.searchParams.set('redirect_uri', `${baseUrl}/oauth/callback/github`);
      authUrl.searchParams.set('scope', 'read:user user:email');
      authUrl.searchParams.set('state', upstreamState);
      return { ok: true, redirectTo: authUrl.toString() };
    }

    return { ok: false, status: 404, error: 'Unknown OAuth provider' };
  }

  async handleSocialCallback(provider, query, req) {
    const q = query instanceof URLSearchParams ? query : new URLSearchParams(query || {});
    const code = q.get('code') || '';
    const rawState = q.get('state') || '';
    const oauthError = q.get('error') || '';

    if (oauthError) {
      return { ok: false, status: 400, error: `Upstream OAuth denied: ${oauthError}` };
    }
    const pending = this.verifySignedToken(rawState);
    if (!pending || pending.kind !== 'upstream_oauth' || pending.provider !== provider) {
      return { ok: false, status: 400, error: 'Invalid or expired OAuth state.' };
    }
    if (!code) {
      return { ok: false, status: 400, error: 'Missing authorization code from OAuth provider.' };
    }

    // One-time state replay guard
    if (pending.nonce) {
      if (this.usedCodes.has(`state:${pending.nonce}`)) {
        return { ok: false, status: 400, error: 'OAuth callback state already consumed.' };
      }
      this.usedCodes.set(`state:${pending.nonce}`, (pending.exp || 0) * 1000);
      if (this.store && typeof this.store.consumeOnce === 'function') {
        const fresh = await this.store.consumeOnce(`state:${pending.nonce}`, UPSTREAM_STATE_TTL_SEC);
        if (!fresh) {
          return { ok: false, status: 400, error: 'OAuth callback state already consumed.' };
        }
      }
    }

    const baseUrl = this.getBaseUrl(req);
    let verifiedEmail = '';
    let providerSub = '';
    let displayName = '';

    if (provider === 'google') {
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
        return { ok: false, status: 502, error: 'Failed to exchange Google authorization code.' };
      }
      const tokenData = await tokenRes.json();
      const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` }
      });
      if (!userRes.ok) {
        return { ok: false, status: 502, error: 'Failed to fetch Google user profile.' };
      }
      const profile = await userRes.json();
      providerSub = String(profile.sub || '');
      displayName = String(profile.name || profile.email || '').trim();
      if (profile.email && profile.email_verified) {
        verifiedEmail = String(profile.email).toLowerCase();
      }
    } else if (provider === 'github') {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          code,
          client_id: this.githubClientId,
          client_secret: this.githubClientSecret,
          redirect_uri: `${baseUrl}/oauth/callback/github`
        })
      });
      if (!tokenRes.ok) {
        return { ok: false, status: 502, error: 'Failed to exchange GitHub authorization code.' };
      }
      const tokenData = await tokenRes.json();
      if (!tokenData.access_token) {
        return { ok: false, status: 400, error: 'GitHub did not return an access token.' };
      }
      const ghHeaders = {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'SwitchConvo-MCP/2.1'
      };
      const userRes = await fetch('https://api.github.com/user', { headers: ghHeaders });
      if (!userRes.ok) {
        return { ok: false, status: 502, error: 'Failed to fetch GitHub user profile.' };
      }
      const profile = await userRes.json();
      providerSub = String(profile.id || '');
      displayName = String(profile.name || profile.login || '').trim();

      const emailsRes = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
      if (emailsRes.ok) {
        const emails = await emailsRes.json();
        if (Array.isArray(emails)) {
          const primary = emails.find((e) => e && e.verified && e.primary) || emails.find((e) => e && e.verified);
          if (primary && primary.email) {
            verifiedEmail = String(primary.email).toLowerCase();
          }
        }
      }
    } else {
      return { ok: false, status: 400, error: 'Unsupported OAuth provider' };
    }

    if (this.allowedEmails.size > 0) {
      if (!verifiedEmail || !this.allowedEmails.has(verifiedEmail)) {
        return { ok: false, status: 403, error: 'Your account email is not authorized for this SwitchConvo instance.' };
      }
    }

    const userId = deriveAccountUserId(provider, providerSub, verifiedEmail);
    const resolvedName = displayName || verifiedEmail || `${provider}:${providerSub}`;
    const issued = this._issueAuthorizationRedirect({
      clientId: pending.clientId,
      redirectUri: pending.redirectUri,
      state: pending.state,
      scope: pending.scope,
      codeChallenge: pending.codeChallenge,
      codeChallengeMethod: pending.codeChallengeMethod,
      resource: pending.resource,
      userId,
      displayName: resolvedName,
      email: verifiedEmail,
      provider
    });

    const redirectHost = extractRedirectHost(pending.redirectUri);
    const setCookie = req
      ? this.buildSessionCookieHeader(req, {
          userId,
          displayName: resolvedName,
          email: verifiedEmail,
          provider,
          autoApprove: true,
          trustedHosts: [redirectHost]
        })
      : null;

    return { ...issued, setCookie };
  }

  _mintTokenPair({ userId, scope, clientId, resource, displayName = '', email = '', provider = 'oauth' }) {
    const nowSec = Math.floor(Date.now() / 1000);
    const accessJti = base64UrlEncode(crypto.randomBytes(12));
    const refreshJti = base64UrlEncode(crypto.randomBytes(12));

    const accessPayload = {
      kind: 'access_token',
      jti: accessJti,
      sub: userId,
      name: displayName || undefined,
      email: email || undefined,
      provider: provider || undefined,
      scope: scope || 'mcp:tools mcp:prompts mcp:resources',
      cid: clientId || '',
      iat: nowSec,
      exp: nowSec + this.accessTokenTtlSec
    };
    if (resource) accessPayload.aud = resource;

    const refreshPayload = {
      kind: 'refresh_token',
      jti: refreshJti,
      sub: userId,
      name: displayName || undefined,
      email: email || undefined,
      provider: provider || undefined,
      scope: scope || 'mcp:tools mcp:prompts mcp:resources',
      cid: clientId || '',
      aud: resource || '',
      iat: nowSec,
      exp: nowSec + this.refreshTokenTtlSec
    };

    const accessToken = this.signToken(accessPayload);
    const refreshToken = 'brt_' + this.signToken(refreshPayload);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer',
      expires_in: this.accessTokenTtlSec,
      scope: accessPayload.scope
    };
  }

  exchangeCodeForToken(rawParams, req) {
    const params = rawParams instanceof URLSearchParams ? rawParams : new URLSearchParams(rawParams || {});
    const grantType = params.get('grant_type');
    const { clientId } = this._extractClientCredentials(req, params);
    this._pruneLocalMaps();

    if (grantType === 'authorization_code') {
      const rawCode = params.get('code') || '';
      const redirectUri = params.get('redirect_uri') || '';
      const codeVerifier = params.get('code_verifier') || '';
      const requestedResource = params.get('resource') || '';

      const tokenStr = rawCode.startsWith('bcode_') ? rawCode.slice(6) : '';
      const record = tokenStr ? this.verifySignedToken(tokenStr) : null;

      if (!record || record.kind !== 'auth_code') {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'Code invalid or expired' } };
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

      if (record.clientId && clientId && record.clientId !== clientId) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'client_id mismatch' } };
      }

      if (record.codeChallenge) {
        if (record.codeChallengeMethod && record.codeChallengeMethod !== 'S256') {
          return { status: 400, body: { error: 'invalid_request', error_description: 'Only S256 PKCE supported' } };
        }
        if (!codeVerifier) {
          return { status: 400, body: { error: 'invalid_request', error_description: 'Missing code_verifier' } };
        }
        const computed = base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest());
        if (!timingSafeEqualStr(computed, record.codeChallenge)) {
          return { status: 400, body: { error: 'invalid_grant', error_description: 'PKCE verification failed' } };
        }
      }

      const body = this._mintTokenPair({
        userId: record.userId,
        displayName: record.name || '',
        email: record.email || '',
        provider: record.provider || 'oauth',
        scope: record.scope,
        clientId: record.clientId || clientId,
        resource: requestedResource || record.resource || ''
      });
      return { status: 200, body, consumedCodeJti: record.jti, consumedExp: record.exp };
    }

    if (grantType === 'refresh_token') {
      const rawRefresh = params.get('refresh_token') || '';
      const tokenStr = rawRefresh.startsWith('brt_') ? rawRefresh.slice(4) : rawRefresh;
      const record = tokenStr ? this.verifySignedToken(tokenStr) : null;

      if (!record || record.kind !== 'refresh_token' || !record.sub) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'Invalid or expired refresh_token' } };
      }
      if (record.jti && this._isLocallyRevoked(record.jti)) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'Refresh token already rotated or revoked' } };
      }
      if (record.cid && clientId && record.cid !== clientId) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'client_id mismatch' } };
      }

      // Rotate refresh token: revoke previous jti immediately
      if (record.jti) {
        this.revokedJtis.set(record.jti, (record.exp || 0) * 1000);
      }

      const body = this._mintTokenPair({
        userId: record.sub,
        displayName: record.name || '',
        email: record.email || '',
        provider: record.provider || 'oauth',
        scope: params.get('scope') || record.scope,
        clientId: record.cid || clientId,
        resource: params.get('resource') || record.aud || ''
      });
      return { status: 200, body, rotatedRefreshJti: record.jti, rotatedExp: record.exp };
    }

    return { status: 400, body: { error: 'unsupported_grant_type' } };
  }

  async exchangeTokenAsync(rawParams, req) {
    const params = rawParams instanceof URLSearchParams ? rawParams : new URLSearchParams(rawParams || {});
    const grantType = params.get('grant_type');

    if (grantType === 'refresh_token' && this.store && typeof this.store.isTokenRevoked === 'function') {
      const rawRefresh = params.get('refresh_token') || '';
      const tokenStr = rawRefresh.startsWith('brt_') ? rawRefresh.slice(4) : rawRefresh;
      const record = tokenStr ? this.verifySignedToken(tokenStr) : null;
      if (record && record.jti && (await this.store.isTokenRevoked(record.jti))) {
        return { status: 400, body: { error: 'invalid_grant', error_description: 'Refresh token already rotated or revoked' } };
      }
    }

    if (grantType === 'authorization_code' && this.store && typeof this.store.consumeOnce === 'function') {
      const rawCode = params.get('code') || '';
      const tokenStr = rawCode.startsWith('bcode_') ? rawCode.slice(6) : '';
      const record = tokenStr ? this.verifySignedToken(tokenStr) : null;
      if (record && record.jti) {
        const fresh = await this.store.consumeOnce(`code:${record.jti}`, CODE_TTL_SEC);
        if (!fresh) {
          return { status: 400, body: { error: 'invalid_grant', error_description: 'Authorization code already used' } };
        }
      }
    }

    const result = this.exchangeCodeForToken(params, req);
    if (
      result.status === 200 &&
      result.rotatedRefreshJti &&
      this.store &&
      typeof this.store.revokeTokenId === 'function'
    ) {
      const ttlSec = Math.max(60, (result.rotatedExp || Math.floor(Date.now() / 1000) + 3600) - Math.floor(Date.now() / 1000));
      await this.store.revokeTokenId(result.rotatedRefreshJti, ttlSec);
    }

    return { status: result.status, body: result.body };
  }

  async revokeToken(rawParams) {
    const params = rawParams instanceof URLSearchParams ? rawParams : new URLSearchParams(rawParams || {});
    const raw = params.get('token') || '';
    if (!raw) return { status: 200, body: { ok: true } };

    const stripped = raw.startsWith('brt_') ? raw.slice(4) : raw;
    const claims = this.verifySignedToken(stripped);
    if (claims && claims.jti) {
      const expMs = (claims.exp || Math.floor(Date.now() / 1000) + 86400) * 1000;
      this.revokedJtis.set(claims.jti, expMs);
      if (this.store && typeof this.store.revokeTokenId === 'function') {
        const ttlSec = Math.max(60, Math.ceil((expMs - Date.now()) / 1000));
        await this.store.revokeTokenId(claims.jti, ttlSec);
      }
    }
    return { status: 200, body: { ok: true } };
  }

  mintPersonalAccessToken({ pin, workspace = '' }) {
    if (!this.pin) {
      return {
        status: 403,
        body: { error: 'pin_not_configured', message: 'Set SWITCHCONVO_PIN on the server to mint personal access tokens.' }
      };
    }
    if (!timingSafeEqualStr(String(pin || ''), this.pin)) {
      return { status: 403, body: { error: 'invalid_pin', message: 'Invalid SWITCHCONVO_PIN.' } };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    const identity = resolveUserIdentity(workspace);
    const token = this.signToken({
      kind: 'personal_token',
      jti: base64UrlEncode(crypto.randomBytes(12)),
      sub: identity.userId,
      name: identity.displayName || undefined,
      email: identity.email || undefined,
      provider: identity.provider,
      scope: SUPPORTED_SCOPES.join(' '),
      iat: nowSec,
      exp: nowSec + PERSONAL_TOKEN_TTL_SEC
    });
    return {
      status: 200,
      body: {
        access_token: token,
        token_type: 'Bearer',
        expires_in: PERSONAL_TOKEN_TTL_SEC,
        workspace: identity.userId
      }
    };
  }
}

module.exports = {
  AuthManager,
  SlidingWindowRateLimiter,
  base64UrlEncode,
  isSafeRedirectUri,
  deriveAccountUserId,
  sanitizeWorkspaceUserId,
  resolveUserIdentity,
  SESSION_COOKIE_NAME
};
