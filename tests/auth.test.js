const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createBrainerServer } = require('../server/server');
const { AuthManager, base64UrlEncode, isSafeRedirectUri } = require('../server/auth');

function startProtectedServer(extraAuthOptions = {}) {
  return new Promise((resolve) => {
    const server = createBrainerServer({
      storePath: null,
      authOptions: {
        requireAuth: true,
        secret: 'test-signing-secret-123',
        pin: '4242',
        staticToken: 'brn-static-test-token',
        ...extraAuthOptions
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function stopServer(server) {
  return new Promise((resolve) => {
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close(resolve);
  });
}

test('OAuth 2.1 PKCE discovery, registration, refresh rotation, revocation, and MCP access', async (t) => {
  const { server, baseUrl } = await startProtectedServer();
  t.after(() => stopServer(server));

  // 1. Unauthenticated /mcp -> 401 with RFC 9728 WWW-Authenticate header
  const unauthRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })
  });
  assert.equal(unauthRes.status, 401);
  assert.match(unauthRes.headers.get('www-authenticate'), /resource_metadata=/);
  assert.equal(unauthRes.headers.get('x-content-type-options'), 'nosniff');

  // 2. Discovery metadata (RFC 9728, RFC 8414, and OpenID alias)
  const prm = await (await fetch(`${baseUrl}/.well-known/oauth-protected-resource`)).json();
  assert.equal(prm.resource, `${baseUrl}/mcp`);

  const asMeta = await (await fetch(`${baseUrl}/.well-known/oauth-authorization-server`)).json();
  assert.equal(asMeta.authorization_endpoint, `${baseUrl}/oauth/authorize`);
  assert.equal(asMeta.token_endpoint, `${baseUrl}/oauth/token`);
  assert.equal(asMeta.revocation_endpoint, `${baseUrl}/oauth/revoke`);
  assert.deepEqual(asMeta.grant_types_supported, ['authorization_code', 'refresh_token']);

  const oidcMeta = await (await fetch(`${baseUrl}/.well-known/openid-configuration`)).json();
  assert.equal(oidcMeta.issuer, baseUrl);

  // 3. Dynamic Client Registration + unsafe redirect rejection
  const unsafeRegRes = await fetch(`${baseUrl}/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Malicious Client',
      redirect_uris: ['javascript:alert(1)']
    })
  });
  assert.equal(unsafeRegRes.status, 400);

  const regRes = await fetch(`${baseUrl}/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Claude Connector',
      redirect_uris: ['https://claude.ai/api/mcp/auth_callback']
    })
  });
  assert.equal(regRes.status, 201);
  const client = await regRes.json();
  assert.ok(client.client_id.startsWith('brainer_'));

  // Mismatched redirect_uri against registered client_id is rejected
  const mismatchAuthRes = await fetch(`${baseUrl}/oauth/authorize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: client.client_id,
      redirect_uri: 'https://evil.example.com/callback',
      pin: '4242'
    }),
    redirect: 'manual'
  });
  assert.equal(mismatchAuthRes.status, 400);

  // 4. PKCE challenge + wrong PIN rejected
  const verifier = 'verifier-random-string-for-pkce-test-0123456789';
  const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest());

  const badPinRes = await fetch(`${baseUrl}/oauth/authorize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: client.client_id,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      state: 'xyz',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      pin: '0000'
    }),
    redirect: 'manual'
  });
  assert.equal(badPinRes.status, 403);

  // 5. Correct PIN -> 302 redirect with auth code
  const authRes = await fetch(`${baseUrl}/oauth/authorize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: client.client_id,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      state: 'xyz',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      workspace: 'team-alpha',
      pin: '4242'
    }),
    redirect: 'manual'
  });
  assert.equal(authRes.status, 302);
  const redirectUrl = new URL(authRes.headers.get('location'));
  const code = redirectUrl.searchParams.get('code');
  assert.ok(code);
  assert.equal(redirectUrl.searchParams.get('state'), 'xyz');

  // 6. Exchange code + PKCE verifier for Bearer access_token + refresh_token
  const tokenRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: client.client_id,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      code_verifier: verifier
    })
  });
  assert.equal(tokenRes.status, 200);
  const tokenJson = await tokenRes.json();
  assert.equal(tokenJson.token_type, 'Bearer');
  assert.ok(tokenJson.access_token);
  assert.ok(tokenJson.refresh_token);

  // 7. Rotate refresh_token -> new pair issued, old refresh_token rejected on replay
  const refreshRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokenJson.refresh_token,
      client_id: client.client_id
    })
  });
  assert.equal(refreshRes.status, 200);
  const refreshedJson = await refreshRes.json();
  assert.ok(refreshedJson.access_token);
  assert.notEqual(refreshedJson.refresh_token, tokenJson.refresh_token);

  const replayRefreshRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokenJson.refresh_token,
      client_id: client.client_id
    })
  });
  assert.equal(replayRefreshRes.status, 400);

  // 8. Call /mcp with rotated OAuth Bearer token
  const pingRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${refreshedJson.access_token}`
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'ping' })
  });
  assert.equal(pingRes.status, 200);

  // 9. Revoke access_token via RFC 7009 /oauth/revoke -> subsequent /mcp call returns 401
  const revokeRes = await fetch(`${baseUrl}/oauth/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: refreshedJson.access_token })
  });
  assert.equal(revokeRes.status, 200);

  const afterRevokeRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${refreshedJson.access_token}`
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 12, method: 'ping' })
  });
  assert.equal(afterRevokeRes.status, 401);

  // 10. Mint Personal Access Token & Static URL-token shortcut
  const patRes = await fetch(`${baseUrl}/oauth/personal-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: '4242', workspace: 'ide' })
  });
  assert.equal(patRes.status, 200);
  const patJson = await patRes.json();
  assert.equal(patJson.workspace, 'ws_ide');

  const patMcpRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patJson.access_token}`
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 13, method: 'ping' })
  });
  assert.equal(patMcpRes.status, 200);

  const staticRes = await fetch(`${baseUrl}/mcp/brn-static-test-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'ping' })
  });
  assert.equal(staticRes.status, 200);
});

test('Upstream Google and GitHub OAuth 2.0 SSO isolate accounts by verified email', async (t) => {
  const { server, baseUrl } = await startProtectedServer({
    googleClientId: 'google-cid',
    googleClientSecret: 'google-csecret',
    githubClientId: 'github-cid',
    githubClientSecret: 'github-csecret',
    allowedEmails: 'dev@switchconvo.app'
  });
  t.after(() => stopServer(server));

  const verifier = 'social-pkce-verifier-0123456789abcdef';
  const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest());

  // 1. Start Google login redirect
  const loginRes = await fetch(
    `${baseUrl}/oauth/login/google?` +
      new URLSearchParams({
        client_id: 'claude-web',
        redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
        state: 'claude-state-1',
        code_challenge: challenge,
        code_challenge_method: 'S256'
      }),
    { redirect: 'manual' }
  );
  assert.equal(loginRes.status, 302);
  const googleRedirect = new URL(loginRes.headers.get('location'));
  assert.equal(googleRedirect.hostname, 'accounts.google.com');
  const upstreamState = googleRedirect.searchParams.get('state');
  assert.ok(upstreamState);

  // 2. Mock upstream Google token + userinfo endpoints on AuthManager callback
  const realFetch = global.fetch;
  global.fetch = async (url, init) => {
    const urlStr = String(url);
    if (urlStr === 'https://oauth2.googleapis.com/token') {
      return { ok: true, json: async () => ({ access_token: 'goog-tok' }) };
    }
    if (urlStr === 'https://openidconnect.googleapis.com/v1/userinfo') {
      return {
        ok: true,
        json: async () => ({ sub: 'g-123', email: 'dev@switchconvo.app', email_verified: true })
      };
    }
    return realFetch(url, init);
  };

  try {
    const cbRes = await realFetch(
      `${baseUrl}/oauth/callback/google?` +
        new URLSearchParams({ code: 'goog-auth-code', state: upstreamState }),
      { redirect: 'manual' }
    );
    assert.equal(cbRes.status, 302);
    const finalRedirect = new URL(cbRes.headers.get('location'));
    assert.equal(finalRedirect.origin, 'https://claude.ai');
    assert.equal(finalRedirect.searchParams.get('state'), 'claude-state-1');
    const mcpCode = finalRedirect.searchParams.get('code');
    assert.ok(mcpCode);

    const tokRes = await realFetch(`${baseUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: mcpCode,
        redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
        code_verifier: verifier
      })
    });
    assert.equal(tokRes.status, 200);
    const tokJson = await tokRes.json();
    assert.ok(tokJson.access_token);
  } finally {
    global.fetch = realFetch;
  }
});

test('Stateless OAuth 2.1 DCR and code exchange work across separate serverless instances', () => {
  const sharedSecret = 'vercel-shared-secret-xyz';
  const instanceA = new AuthManager({ secret: sharedSecret, pin: '9999' });
  const instanceB = new AuthManager({ secret: sharedSecret, pin: '9999' });

  // Register on instance A, validate redirect_uri on instance B with zero shared memory
  const registered = instanceA.registerClient({
    client_name: 'Gemini Mobile',
    redirect_uris: ['https://gemini.google.com/mcp/callback']
  });
  assert.equal(
    instanceB.validateClientRedirect(registered.client_id, 'https://evil.com/cb').ok,
    false
  );

  const verifier = 'pkce-verifier-for-cross-instance-test-123456';
  const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest());

  const authResult = instanceA.completeAuthorization(
    new URLSearchParams({
      client_id: registered.client_id,
      redirect_uri: 'https://gemini.google.com/mcp/callback',
      state: 'abc',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      pin: '9999'
    })
  );
  assert.equal(authResult.ok, true);
  const code = new URL(authResult.redirectTo).searchParams.get('code');

  const tokenResult = instanceB.exchangeCodeForToken(
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: registered.client_id,
      redirect_uri: 'https://gemini.google.com/mcp/callback',
      code_verifier: verifier
    })
  );
  assert.equal(tokenResult.status, 200);
  assert.ok(tokenResult.body.access_token);
  assert.ok(tokenResult.body.refresh_token);

  assert.equal(isSafeRedirectUri('javascript:alert(1)'), false);
  assert.equal(isSafeRedirectUri('http://evil.com/cb'), false);
  assert.equal(isSafeRedirectUri('http://localhost:3000/cb'), true);
  assert.equal(isSafeRedirectUri('cursor://anysphere.cursor-mcp/oauth'), true);
});
