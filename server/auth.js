const crypto = require('crypto');
const { URL, URLSearchParams } = require('url');

const CODE_TTL_SEC = 5 * 60; // 5 minutes
const UPSTREAM_STATE_TTL_SEC = 10 * 60; // 10 minutes
const UPSTREAM_FETCH_TIMEOUT_MS = 10_000; // 10 seconds
const DEFAULT_ACCESS_TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days (avoids frequent MCP re-auth prompts)
const DEFAULT_REFRESH_TOKEN_TTL_SEC = 180 * 24 * 60 * 60; // 180 days
const SESSION_COOKIE_TTL_SEC = 30 * 24 * 60 * 60; // 30 days browser SSO session
const SESSION_COOKIE_NAME = 'switchconvo_session';
const PERSONAL_TOKEN_TTL_SEC = 90 * 24 * 60 * 60; // 90 days
const MAX_CACHED_CLIENTS = 1000;
const MAX_LOCAL_TRACKED_JTIS = 10_000;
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
  const emailNorm = String(verifiedEmail || '').trim().toLowerCase();
  if (emailNorm) {
    const digest = crypto.createHash('sha256').update(`email:${emailNorm}`).digest('hex').slice(0, 24);
    return `acct_${digest}`;
  }
  const cleanId = String(identifier || '').trim();
  if (!cleanId) {
    throw new Error('Cannot derive account user ID without a verified email or provider identifier');
  }
  const idNorm = `${provider}:${cleanId}`;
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

async function fetchUpstreamJson(url, init = {}, timeoutMs = UPSTREAM_FETCH_TIMEOUT_MS) {
  const fetchOpts = { ...init };
  if (!fetchOpts.signal && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    fetchOpts.signal = AbortSignal.timeout(timeoutMs);
  }
  const res = await fetch(url, fetchOpts);
  if (!res.ok) {
    return { ok: false, status: res.status, data: null, parseError: false };
  }
  try {
    const data = await res.json();
    return { ok: true, status: res.status, data, parseError: false };
  } catch (_err) {
    return { ok: false, status: res.status, data: null, parseError: true };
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
    this.requireAuth = true;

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
    const rawHost = String(hostHeader).split(',')[0].trim();
    const isValidHost =
      rawHost.length > 0 &&
      rawHost.length <= 255 &&
      /^(?:\[[0-9a-fA-F:]+\]|[a-zA-Z0-9.-]+)(?::\d{1,5})?$/.test(rawHost);
    const host = isValidHost ? rawHost : 'localhost:3847';
    const defaultProto = host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]') ? 'http' : 'https';
    const rawProto = forwardedProto ? String(forwardedProto).split(',')[0].trim().toLowerCase() : '';
    const proto = rawProto === 'http' || rawProto === 'https' ? rawProto : defaultProto;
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
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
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
    while (this.usedCodes.size > MAX_LOCAL_TRACKED_JTIS) {
      const oldest = this.usedCodes.keys().next().value;
      if (oldest === undefined) break;
      this.usedCodes.delete(oldest);
    }
    for (const [jti, expMs] of this.revokedJtis.entries()) {
      if (expMs <= nowMs) this.revokedJtis.delete(jti);
    }
    while (this.revokedJtis.size > MAX_LOCAL_TRACKED_JTIS) {
      const oldest = this.revokedJtis.keys().next().value;
      if (oldest === undefined) break;
      this.revokedJtis.delete(oldest);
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

  authenticateRequest(req) {
    const authHeader = String((req && req.headers && req.headers.authorization) || '');
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return { ok: false, error: 'MISSING_BEARER_TOKEN' };
    }

    const token = match[1].trim();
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

  async authenticateRequestAsync(req) {
    const syncResult = this.authenticateRequest(req);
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
    if (this.clients.size >= MAX_CACHED_CLIENTS) {
      const oldestClient = this.clients.keys().next().value;
      if (oldestClient !== undefined) this.clients.delete(oldestClient);
    }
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

    const redirectCheck = redirectUri
      ? this.validateClientRedirect(clientId, redirectUri)
      : { ok: false, error: 'Missing redirect_uri parameter.' };
    if (!redirectCheck.ok) {
      return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Invalid OAuth Request — SwitchConvo</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",system-ui,sans-serif; background:radial-gradient(circle at top,#ffffff 0%,#f5f5f7 55%,#e8eaef 100%); color:#1d1d1f; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:20px; -webkit-font-smoothing:antialiased; }
  .card { width:100%; max-width:410px; background:rgba(255,255,255,0.86); backdrop-filter:blur(36px) saturate(180%); -webkit-backdrop-filter:blur(36px) saturate(180%); border:1px solid rgba(255,59,48,0.22); border-radius:20px; padding:26px; box-shadow:0 24px 60px rgba(15,23,42,0.08),0 2px 8px rgba(15,23,42,0.04); }
  h1 { margin:0 0 8px; font-size:18px; font-weight:600; color:#d70015; letter-spacing:-0.015em; }
  p { margin:0; color:#6e6e73; font-size:14px; line-height:1.5; }
</style></head>
<body><div class="card"><h1>Blocked Unsafe Authorization Request</h1><p>${escapeHtml(redirectCheck.error)}</p></div></body></html>`;
    }

    const csrfToken = this.createCsrfToken(clientId, redirectUri, state);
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

    const avatarInitial = session
      ? escapeHtml((session.displayName || session.email || 'U').trim().charAt(0).toUpperCase())
      : '';

    const quickSessionBlock = session
      ? `<div class="session-box">
          <div class="session-head">
            <div class="avatar">${avatarInitial}</div>
            <div class="session-info">
              <div class="session-title">${escapeHtml(session.displayName)}</div>
              <div class="session-sub">${escapeHtml(session.email || session.userId)}</div>
            </div>
          </div>
          <form method="POST" action="/oauth/authorize">
            ${hiddenFields}
            <input type="hidden" name="use_session" value="1" />
            <label class="check-row"><input type="checkbox" name="auto_approve" value="1" checked /> <span>Auto-approve my AI connectors for 30 days</span></label>
            <button type="submit" class="primary-btn">Continue as ${escapeHtml(session.displayName)}</button>
          </form>
          <a class="switch-link" href="/oauth/authorize?${escapeHtml(socialParams)}&amp;prompt=login">Use another account</a>
        </div>`
      : '';

    const googleIcon = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.28 14.29A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1z"/><path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.96 6.72-4.96z"/></svg>`;
    const githubIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.08 11.08 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>`;

    const googleBtn = socialProviders.includes('google')
      ? `<a class="oauth-btn google" href="/oauth/login/google?${escapeHtml(socialParams)}">${googleIcon}<span>Continue with Google</span></a>`
      : '';
    const githubBtn = socialProviders.includes('github')
      ? `<a class="oauth-btn github" href="/oauth/login/github?${escapeHtml(socialParams)}">${githubIcon}<span>Continue with GitHub</span></a>`
      : '';
    const noProviderNotice =
      socialProviders.length === 0
        ? `<div class="notice">No OAuth SSO provider is configured on this server. Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to enable sign-in.</div>`
        : '';

    const fullLoginBlock =
      session && q.get('prompt') !== 'login'
        ? ''
        : `<div class="oauth-stack">
            ${googleBtn}
            ${githubBtn}
            ${noProviderNotice}
          </div>`;

    const brandIcon = `<img src="/switchconvo-logo.jpg" alt="SwitchConvo" width="36" height="36" class="brand-logo" />`;

    const boltIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1b6e58" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
    const terminalIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1b6e58" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="7 9 10 12 7 15"/><line x1="12" y1="15" x2="17" y2="15"/></svg>`;
    const chatIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1b6e58" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="13" y2="13"/></svg>`;
    const shieldIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1b6e58" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign in — SwitchConvo MCP</title>
  <link rel="icon" type="image/jpeg" href="/switchconvo-logo.jpg" />
  <link rel="apple-touch-icon" href="/switchconvo-logo.jpg" />
  <style>
    * { box-sizing: border-box; }
    :root {
      color-scheme: light;
      --bg-left: #f5f5f7;
      --bg-right: #f9f9fa;
      --surface: #ffffff;
      --surface-subtle: #f3f4f6;
      --border: #e5e7eb;
      --border-strong: #d5d9df;
      --text: #111827;
      --text-secondary: #4b5563;
      --text-muted: #6b7280;
      --teal: #1b6e58;
      --teal-bg: #e4f0ed;
      --teal-border: #d2e4df;
    }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "SF Pro Display", "SF Pro Text", "Segoe UI", system-ui, sans-serif;
      color: var(--text);
      background: var(--bg-left);
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    .split-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.38fr) minmax(380px, 1fr);
      min-height: 100vh;
      width: 100%;
    }
    .left-pane {
      background: var(--bg-left);
      padding: 28px 52px 48px;
      display: flex;
      flex-direction: column;
      border-right: 1px solid var(--border);
    }
    .left-inner {
      width: 100%;
      max-width: 660px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      flex: 1;
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 48px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-icon-wrap {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: #ffffff;
      border: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
      flex-shrink: 0;
    }
    .brand-logo {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .brand-name {
      font-size: 15px;
      font-weight: 600;
      color: var(--text);
      letter-spacing: -0.015em;
      line-height: 1.25;
    }
    .brand-sub {
      font-size: 12px;
      color: var(--text-muted);
      line-height: 1.25;
    }
    .connector-pill {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
      font-size: 12px;
      font-weight: 500;
      color: #2f4f4a;
      background: var(--teal-bg);
      border: 1px solid var(--teal-border);
      padding: 5px 11px;
      border-radius: 6px;
      white-space: nowrap;
    }
    .hero-block {
      margin: auto 0;
      padding: 16px 0 32px;
    }
    .hero-title {
      margin: 0 0 18px;
      font-size: clamp(30px, 3.3vw, 42px);
      font-weight: 700;
      letter-spacing: -0.03em;
      line-height: 1.14;
      color: var(--text);
    }
    .hero-desc {
      margin: 0 0 26px;
      font-size: 15px;
      color: var(--text-secondary);
      line-height: 1.62;
      max-width: 600px;
    }
    .flow-strip {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px 18px;
      margin-bottom: 24px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
      font-size: 13px;
      color: var(--text-secondary);
    }
    .cmd-chip {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--teal);
      background: var(--teal-bg);
      padding: 4px 10px;
      border-radius: 5px;
      white-space: nowrap;
    }
    .flow-arrow {
      color: var(--text-muted);
      font-size: 14px;
      padding: 0 2px;
    }
    .feature-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    .feature-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 16px 18px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
    }
    .feature-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
    }
    .feature-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--text);
      letter-spacing: -0.01em;
    }
    .feature-body {
      margin: 0;
      font-size: 12.8px;
      color: var(--text-secondary);
      line-height: 1.5;
    }
    .right-pane {
      background: var(--bg-right);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 36px 28px;
    }
    .auth-card {
      width: 100%;
      max-width: 396px;
      background: var(--surface);
      border: 1px solid #e2e5e9;
      border-radius: 14px;
      padding: 32px 28px 26px;
      box-shadow: 0 4px 24px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03);
    }
    .auth-eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--teal);
      margin-bottom: 12px;
    }
    .auth-eyebrow::before {
      content: '';
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--teal);
      flex-shrink: 0;
    }
    .auth-title {
      margin: 0 0 10px;
      font-size: 25px;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: var(--text);
      line-height: 1.2;
    }
    .auth-subtitle {
      margin: 0 0 24px;
      font-size: 13.5px;
      color: var(--text-secondary);
      line-height: 1.55;
    }
    .err {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 16px;
      line-height: 1.45;
    }
    .notice {
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      color: var(--text-secondary);
      padding: 12px 14px;
      border-radius: 8px;
      font-size: 13px;
      line-height: 1.5;
    }
    .oauth-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .oauth-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      padding: 12px 16px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      color: var(--text);
      background: #ffffff;
      border: 1px solid var(--border-strong);
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
      transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
    }
    .oauth-btn:hover {
      background: #f9fafb;
      border-color: #b8bfc9;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
      transform: translateY(-0.5px);
    }
    .oauth-btn:active {
      background: #f3f4f6;
      transform: translateY(0);
    }
    .oauth-btn.github {
      background: #ffffff;
      color: var(--text);
      border-color: var(--border-strong);
    }
    .oauth-btn.github:hover {
      background: #f9fafb;
      border-color: #b8bfc9;
    }
    .session-box {
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 16px;
      margin-bottom: 12px;
    }
    .session-head {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--teal);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      font-weight: 600;
      flex-shrink: 0;
    }
    .session-info { min-width: 0; }
    .session-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .session-sub {
      font-size: 12px;
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .check-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12.5px;
      color: var(--text-secondary);
      margin: 0 0 14px;
      cursor: pointer;
    }
    .check-row input {
      accent-color: var(--teal);
      width: 15px;
      height: 15px;
      margin: 0;
    }
    .primary-btn {
      width: 100%;
      border: 0;
      border-radius: 8px;
      padding: 11px 16px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      background: var(--teal);
      color: #ffffff;
      transition: background 0.15s ease, transform 0.12s ease;
    }
    .primary-btn:hover { background: #155947; }
    .primary-btn:active { transform: scale(0.99); }
    .switch-link {
      display: block;
      text-align: center;
      margin-top: 11px;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--teal);
      text-decoration: none;
    }
    .switch-link:hover { text-decoration: underline; }
    .card-footer {
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #eceef1;
      font-size: 12px;
      color: var(--text-muted);
      line-height: 1.5;
    }
    .card-author {
      margin-top: 6px;
      font-weight: 600;
      color: #1f2937;
    }
    code {
      background: rgba(0, 0, 0, 0.05);
      padding: 2px 6px;
      border-radius: 5px;
      color: var(--text);
      font-size: 11.5px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    @media (max-width: 960px) {
      .split-layout {
        grid-template-columns: 1fr;
      }
      .left-pane {
        border-right: 0;
        border-bottom: 1px solid var(--border);
        padding: 24px 22px 32px;
      }
      .top-bar {
        margin-bottom: 28px;
      }
      .hero-block {
        padding: 0;
      }
      .right-pane {
        padding: 32px 20px 44px;
      }
    }
    @media (max-width: 560px) {
      .feature-grid {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>
<body>
  <div class="split-layout">
    <section class="left-pane">
      <div class="left-inner">
        <header class="top-bar">
          <div class="brand">
            <div class="brand-icon-wrap">${brandIcon}</div>
            <div>
              <div class="brand-name">SwitchConvo</div>
              <div class="brand-sub">Context Handoff</div>
            </div>
          </div>
          <span class="connector-pill">MCP Connector</span>
        </header>

        <div class="hero-block">
          <h1 class="hero-title">Carry your exact coding context across every AI tool.</h1>
          <p class="hero-desc">SwitchConvo transfers a compact, structured snapshot &mdash; recent turns, exact code/file artifacts, architectural decisions, current state, and open questions &mdash; instead of bloated transcripts or forcing a full repo re-scan.</p>

          <div class="flow-strip">
            <span>Current tool</span>
            <span class="cmd-chip">switchconvo grab</span>
            <span class="flow-arrow">&rarr;</span>
            <span>Next tool</span>
            <span class="cmd-chip">switchconvo continue</span>
          </div>

          <div class="feature-grid">
            <div class="feature-card">
              <div class="feature-head">${boltIcon}<span class="feature-title">Cuts rework &amp; token burn</span></div>
              <p class="feature-body">Saves 10&ndash;15 min per switch and reduces context-rebuilding tokens by ~60&ndash;80%.</p>
            </div>
            <div class="feature-card">
              <div class="feature-head">${terminalIcon}<span class="feature-title">Built for IDEs &amp; CLIs</span></div>
              <p class="feature-body">Claude Code, Cursor, Antigravity, OpenCode, and headless CLIs with MCP attachment.</p>
            </div>
            <div class="feature-card">
              <div class="feature-head">${chatIcon}<span class="feature-title">Works across AI chats</span></div>
              <p class="feature-body">Hand off between ChatGPT, Gemini, and Claude (Web, Desktop, Mobile) and your IDE.</p>
            </div>
            <div class="feature-card">
              <div class="feature-head">${shieldIcon}<span class="feature-title">Strict isolation &amp; lineage</span></div>
              <p class="feature-body">Transfers only the grabbed conversation, never global memory, with clean revision history.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <main class="right-pane">
      <div class="auth-card">
        <div class="auth-eyebrow">MCP Connector Authentication</div>
        <h2 class="auth-title">Sign in to SwitchConvo</h2>
        <p class="auth-subtitle">Authenticate with Google or GitHub to connect your IDE, CLI, and AI chat sessions.</p>
        ${errorMsg ? `<div class="err">${escapeHtml(errorMsg)}</div>` : ''}
        ${quickSessionBlock}
        ${fullLoginBlock}
        <div class="card-footer">
          <div>Authorizing grants session-scoped snapshot transfer only.</div>
          <div class="card-author">MCP by Pragatheeswaran Kasinathan</div>
        </div>
      </div>
    </main>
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
    if (!useSession) {
      return { ok: false, status: 403, error: 'Please sign in with Google or GitHub to authorize this connector.' };
    }
    const existingSession = this.getBrowserSession(req);
    if (!existingSession) {
      return { ok: false, status: 401, error: 'Browser session expired. Please sign in with Google or GitHub.' };
    }
    identity = {
      userId: existingSession.userId,
      displayName: existingSession.displayName,
      email: existingSession.email,
      provider: existingSession.provider
    };
    existingTrustedHosts = existingSession.trustedHosts || [];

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
      if (this.store && typeof this.store.consumeOnce === 'function') {
        const fresh = await this.store.consumeOnce(`state:${pending.nonce}`, UPSTREAM_STATE_TTL_SEC);
        if (!fresh) {
          return { ok: false, status: 400, error: 'OAuth callback state already consumed.' };
        }
      }
      this.usedCodes.set(`state:${pending.nonce}`, (pending.exp || 0) * 1000);
    }

    const baseUrl = this.getBaseUrl(req);
    let verifiedEmail = '';
    let providerSub = '';
    let displayName = '';

    if (provider === 'google') {
      const tokenRes = await fetchUpstreamJson('https://oauth2.googleapis.com/token', {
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
      if (!tokenRes.ok || !tokenRes.data || typeof tokenRes.data !== 'object') {
        return { ok: false, status: 502, error: 'Failed to exchange Google authorization code.' };
      }
      const tokenData = tokenRes.data;
      if (!tokenData.access_token) {
        return { ok: false, status: 502, error: 'Google did not return an access token.' };
      }
      const userRes = await fetchUpstreamJson('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` }
      });
      if (!userRes.ok || !userRes.data || typeof userRes.data !== 'object') {
        return { ok: false, status: 502, error: 'Failed to fetch Google user profile.' };
      }
      const profile = userRes.data;
      providerSub = String(profile.sub || '');
      displayName = String(profile.name || profile.email || '').trim();
      if (profile.email && profile.email_verified) {
        verifiedEmail = String(profile.email).toLowerCase();
      }
    } else if (provider === 'github') {
      const tokenRes = await fetchUpstreamJson('https://github.com/login/oauth/access_token', {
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
      if (!tokenRes.ok || !tokenRes.data || typeof tokenRes.data !== 'object') {
        return { ok: false, status: 502, error: 'Failed to exchange GitHub authorization code.' };
      }
      const tokenData = tokenRes.data;
      if (!tokenData.access_token) {
        return { ok: false, status: 400, error: 'GitHub did not return an access token.' };
      }
      const ghHeaders = {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'SwitchConvo-MCP/2.1'
      };
      const userRes = await fetchUpstreamJson('https://api.github.com/user', { headers: ghHeaders });
      if (!userRes.ok || !userRes.data || typeof userRes.data !== 'object') {
        return { ok: false, status: 502, error: 'Failed to fetch GitHub user profile.' };
      }
      const profile = userRes.data;
      providerSub = String(profile.id || '');
      displayName = String(profile.name || profile.login || '').trim();

      const emailsRes = await fetchUpstreamJson('https://api.github.com/user/emails', { headers: ghHeaders });
      if (emailsRes.ok && Array.isArray(emailsRes.data)) {
        const primary =
          emailsRes.data.find((e) => e && e.verified && e.primary) ||
          emailsRes.data.find((e) => e && e.verified);
        if (primary && primary.email) {
          verifiedEmail = String(primary.email).toLowerCase();
        }
      } else if (!emailsRes.ok && this.allowedEmails.size > 0) {
        return { ok: false, status: 502, error: 'Failed to fetch verified GitHub email addresses.' };
      }
    } else {
      return { ok: false, status: 400, error: 'Unsupported OAuth provider' };
    }

    if (!providerSub && !verifiedEmail) {
      return { ok: false, status: 502, error: 'OAuth provider returned an incomplete user identity.' };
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

  _validateAuthCodeGrant(params, clientId) {
    const rawCode = params.get('code') || '';
    const redirectUri = params.get('redirect_uri') || '';
    const codeVerifier = params.get('code_verifier') || '';
    const requestedResource = params.get('resource') || '';

    const tokenStr = rawCode.startsWith('bcode_') ? rawCode.slice(6) : '';
    const record = tokenStr ? this.verifySignedToken(tokenStr) : null;

    if (!record || record.kind !== 'auth_code') {
      return { ok: false, status: 400, body: { error: 'invalid_grant', error_description: 'Code invalid or expired' } };
    }

    if (record.jti && this.usedCodes.has(record.jti)) {
      return { ok: false, status: 400, body: { error: 'invalid_grant', error_description: 'Authorization code already used' } };
    }

    if (record.redirectUri && redirectUri && record.redirectUri !== redirectUri) {
      return { ok: false, status: 400, body: { error: 'invalid_grant', error_description: 'redirect_uri mismatch' } };
    }

    if (record.clientId && clientId && record.clientId !== clientId) {
      return { ok: false, status: 400, body: { error: 'invalid_grant', error_description: 'client_id mismatch' } };
    }

    if (record.codeChallenge) {
      if (record.codeChallengeMethod && record.codeChallengeMethod !== 'S256') {
        return { ok: false, status: 400, body: { error: 'invalid_request', error_description: 'Only S256 PKCE supported' } };
      }
      if (!codeVerifier) {
        return { ok: false, status: 400, body: { error: 'invalid_request', error_description: 'Missing code_verifier' } };
      }
      const computed = base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest());
      if (!timingSafeEqualStr(computed, record.codeChallenge)) {
        return { ok: false, status: 400, body: { error: 'invalid_grant', error_description: 'PKCE verification failed' } };
      }
    }

    return { ok: true, record, requestedResource };
  }

  _validateRefreshTokenGrant(params, clientId) {
    const rawRefresh = params.get('refresh_token') || '';
    const tokenStr = rawRefresh.startsWith('brt_') ? rawRefresh.slice(4) : rawRefresh;
    const record = tokenStr ? this.verifySignedToken(tokenStr) : null;

    if (!record || record.kind !== 'refresh_token' || !record.sub) {
      return { ok: false, status: 400, body: { error: 'invalid_grant', error_description: 'Invalid or expired refresh_token' } };
    }
    if (record.jti && this._isLocallyRevoked(record.jti)) {
      return { ok: false, status: 400, body: { error: 'invalid_grant', error_description: 'Refresh token already rotated or revoked' } };
    }
    if (record.cid && clientId && record.cid !== clientId) {
      return { ok: false, status: 400, body: { error: 'invalid_grant', error_description: 'client_id mismatch' } };
    }
    return { ok: true, record };
  }

  exchangeCodeForToken(rawParams, req) {
    const params = rawParams instanceof URLSearchParams ? rawParams : new URLSearchParams(rawParams || {});
    const grantType = params.get('grant_type');
    const { clientId } = this._extractClientCredentials(req, params);
    this._pruneLocalMaps();

    if (grantType === 'authorization_code') {
      const check = this._validateAuthCodeGrant(params, clientId);
      if (!check.ok) return { status: check.status, body: check.body };

      const { record, requestedResource } = check;
      if (record.jti) {
        this.usedCodes.set(record.jti, (record.exp || 0) * 1000);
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
      const check = this._validateRefreshTokenGrant(params, clientId);
      if (!check.ok) return { status: check.status, body: check.body };

      const { record } = check;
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
    const { clientId } = this._extractClientCredentials(req, params);
    this._pruneLocalMaps();

    if (grantType === 'authorization_code') {
      const check = this._validateAuthCodeGrant(params, clientId);
      if (!check.ok) return { status: check.status, body: check.body };

      const { record, requestedResource } = check;
      if (record.jti && this.store && typeof this.store.consumeOnce === 'function') {
        const fresh = await this.store.consumeOnce(`code:${record.jti}`, CODE_TTL_SEC);
        if (!fresh) {
          return { status: 400, body: { error: 'invalid_grant', error_description: 'Authorization code already used' } };
        }
      }
      if (record.jti) {
        this.usedCodes.set(record.jti, (record.exp || 0) * 1000);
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
      return { status: 200, body };
    }

    if (grantType === 'refresh_token') {
      const check = this._validateRefreshTokenGrant(params, clientId);
      if (!check.ok) return { status: check.status, body: check.body };

      const { record } = check;
      const ttlSec = Math.max(
        60,
        (record.exp || Math.floor(Date.now() / 1000) + 3600) - Math.floor(Date.now() / 1000)
      );

      if (record.jti && this.store) {
        if (typeof this.store.isTokenRevoked === 'function' && (await this.store.isTokenRevoked(record.jti))) {
          return { status: 400, body: { error: 'invalid_grant', error_description: 'Refresh token already rotated or revoked' } };
        }
        if (typeof this.store.consumeOnce === 'function') {
          const claimed = await this.store.consumeOnce(`rt:${record.jti}`, ttlSec);
          if (!claimed) {
            return { status: 400, body: { error: 'invalid_grant', error_description: 'Refresh token already rotated or revoked' } };
          }
        }
        if (typeof this.store.revokeTokenId === 'function') {
          await this.store.revokeTokenId(record.jti, ttlSec);
        }
      }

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
      return { status: 200, body };
    }

    return { status: 400, body: { error: 'unsupported_grant_type' } };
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
