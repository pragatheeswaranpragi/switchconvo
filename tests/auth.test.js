const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createBrainerServer } = require('../server/server');
const { AuthManager, base64UrlEncode } = require('../server/auth');

function startProtectedServer() {
  return new Promise((resolve) => {
    const server = createBrainerServer({
      storePath: null,
      authOptions: {
        requireAuth: true,
        secret: 'test-signing-secret-123',
        pin: '4242',
        staticToken: 'brn-static-test-token'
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

test('OAuth 2.1 PKCE discovery, registration, PIN verification, and MCP access', async (t) => {
  const { server, baseUrl } = await startProtectedServer();
  t.after(() => stopServer(server));

  // 1. Unauthenticated /mcp -> 401 with RFC 9728 WWW-Authenticate header
  const unauthRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })
  });
  assert.equal(unauthRes.status, 401);
  const wwwAuth = unauthRes.headers.get('www-authenticate');
  assert.match(wwwAuth, /resource_metadata=/);

  // 2. Discovery metadata
  const prm = await (await fetch(`${baseUrl}/.well-known/oauth-protected-resource`)).json();
  assert.equal(prm.resource, `${baseUrl}/mcp`);

  const asMeta = await (await fetch(`${baseUrl}/.well-known/oauth-authorization-server`)).json();
  assert.equal(asMeta.authorization_endpoint, `${baseUrl}/oauth/authorize`);
  assert.equal(asMeta.token_endpoint, `${baseUrl}/oauth/token`);

  // 3. Dynamic Client Registration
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
  assert.ok(client.client_id);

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
      pin: '4242'
    }),
    redirect: 'manual'
  });
  assert.equal(authRes.status, 302);
  const redirectUrl = new URL(authRes.headers.get('location'));
  const code = redirectUrl.searchParams.get('code');
  assert.ok(code);
  assert.equal(redirectUrl.searchParams.get('state'), 'xyz');

  // 6. Exchange code + PKCE verifier for Bearer token
  const tokenRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      code_verifier: verifier
    })
  });
  assert.equal(tokenRes.status, 200);
  const tokenJson = await tokenRes.json();
  assert.equal(tokenJson.token_type, 'Bearer');
  assert.ok(tokenJson.access_token);

  // 7. Call /mcp with OAuth Bearer token
  const pingRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenJson.access_token}`
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'ping' })
  });
  assert.equal(pingRes.status, 200);

  // 8. Static Bearer & URL-token shortcut
  const staticRes = await fetch(`${baseUrl}/mcp/brn-static-test-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'ping' })
  });
  assert.equal(staticRes.status, 200);
});

test('Stateless OAuth 2.1 code exchange works across separate serverless instances', () => {
  const sharedSecret = 'vercel-shared-secret-xyz';
  const instanceA = new AuthManager({ secret: sharedSecret, pin: '9999' });
  const instanceB = new AuthManager({ secret: sharedSecret, pin: '9999' });

  const verifier = 'pkce-verifier-for-cross-instance-test-123456';
  const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest());

  const authResult = instanceA.completeAuthorization(
    new URLSearchParams({
      client_id: 'claude',
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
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
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      code_verifier: verifier
    })
  );
  assert.equal(tokenResult.status, 200);
  assert.ok(tokenResult.body.access_token);

  // Replay on the same instance is rejected
  const replayResult = instanceB.exchangeCodeForToken(
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      code_verifier: verifier
    })
  );
  assert.equal(replayResult.status, 400);
});
