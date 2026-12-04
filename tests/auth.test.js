const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createSwitchconvoServer } = require('../server/server');
const { AuthManager, base64UrlEncode } = require('../server/auth');
const { SlotStore } = require('../server/store');

function startProtectedServer(extraOptions = {}) {
  return new Promise((resolve) => {
    const server = createSwitchconvoServer({
      storePath: null,
      authOptions: {
        requireAuth: true,
        secret: 'test-signing-secret-123',
        pin: '4242',
        staticToken: 'swc-static-test-token',
        ...(extraOptions.authOptions || {})
      },
      ...extraOptions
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

test('OAuth 2.1 PKCE discovery, registration, redirect validation, refresh rotation, and revocation', async (t) => {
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

  // 2. Discovery metadata includes refresh_token
  const asMeta = await (await fetch(`${baseUrl}/.well-known/oauth-authorization-server`)).json();
  assert.ok(asMeta.grant_types_supported.includes('refresh_token'));

  // 3. Reject untrusted redirect_uri on /oauth/authorize
  const evilRes = await fetch(
    `${baseUrl}/oauth/authorize?client_id=unknown&redirect_uri=${encodeURIComponent('https://evil.example.com/steal')}`,
    { redirect: 'manual' }
  );
  assert.equal(evilRes.status, 400);

  // 4. Dynamic Client Registration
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

  // 5. PKCE challenge + wrong PIN rejected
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

  // 6. Correct PIN -> 302 redirect with auth code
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
  const code = new URL(authRes.headers.get('location')).searchParams.get('code');

  // 7. Exchange code + PKCE verifier for access + refresh tokens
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
  assert.ok(tokenJson.access_token);
  assert.ok(tokenJson.refresh_token);

  // 8. Refresh token rotates and single-use replay is rejected
  const refreshRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokenJson.refresh_token
    })
  });
  assert.equal(refreshRes.status, 200);
  const rotated = await refreshRes.json();
  assert.ok(rotated.access_token);

  const replayRefreshRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokenJson.refresh_token
    })
  });
  assert.equal(replayRefreshRes.status, 400);

  // 9. Call /mcp with rotated Bearer token
  const pingRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${rotated.access_token}`
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'ping' })
  });
  assert.equal(pingRes.status, 200);
});

test('Google OAuth multi-user isolation, 500-user cap enforcement, and instant token revocation', async (t) => {
  const store = new SlotStore({ filePath: null, encryptionSecret: 'enc-key-123' });
  const auth = new AuthManager({
    store,
    requireAuth: true,
    secret: 'google-test-secret',
    googleClientId: 'goog-client-id',
    googleClientSecret: 'goog-client-secret',
    maxUsers: 2
  });

  const { server, baseUrl } = await startProtectedServer({ store, auth });
  t.after(() => stopServer(server));

  // Mock Google OAuth token + userinfo endpoints
  let currentGoogleSub = 'sub-alice-001';
  const origFetch = global.fetch;
  global.fetch = async (url, init) => {
    const u = String(url);
    if (u === 'https://oauth2.googleapis.com/token') {
      return { ok: true, json: async () => ({ access_token: `g_tok_${currentGoogleSub}` }) };
    }
    if (u === 'https://openidconnect.googleapis.com/v1/userinfo') {
      return { ok: true, json: async () => ({ sub: currentGoogleSub, email: `${currentGoogleSub}@example.com` }) };
    }
    return origFetch(url, init);
  };
  t.after(() => {
    global.fetch = origFetch;
  });

  async function loginViaGoogle(sub) {
    currentGoogleSub = sub;
    const verifier = `pkce-verifier-${sub}-01234567890123456789`;
    const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest());

    const authPageRes = await origFetch(
      `${baseUrl}/oauth/authorize?client_id=claude&redirect_uri=${encodeURIComponent(
        'https://claude.ai/api/mcp/auth_callback'
      )}&code_challenge=${challenge}&code_challenge_method=S256&state=st1`
    );
    assert.equal(authPageRes.status, 200);
    const html = await authPageRes.text();
    const match = html.match(/href="(https:\/\/accounts\.google\.com\/[^"]+)"/);
    assert.ok(match, 'Should render Continue with Google link');
    const googleUrl = new URL(match[1].replace(/&amp;/g, '&'));
    const googleState = googleUrl.searchParams.get('state');

    const cbRes = await origFetch(
      `${baseUrl}/oauth/callback/google?code=mock-g-code&state=${encodeURIComponent(googleState)}`,
      { redirect: 'manual' }
    );
    if (cbRes.status !== 302) {
      return { status: cbRes.status, body: await cbRes.text() };
    }

    const mcpCode = new URL(cbRes.headers.get('location')).searchParams.get('code');
    const tokenRes = await origFetch(`${baseUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: mcpCode,
        redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
        code_verifier: verifier
      })
    });
    assert.equal(tokenRes.status, 200);
    return { status: 200, tokens: await tokenRes.json() };
  }

  // User 1 (Alice) & User 2 (Bob) succeed
  const alice = await loginViaGoogle('sub-alice-001');
  assert.equal(alice.status, 200);
  const bob = await loginViaGoogle('sub-bob-002');
  assert.equal(bob.status, 200);

  // User 3 (Charlie) hits the maxUsers=2 cap!
  const charlie = await loginViaGoogle('sub-charlie-003');
  assert.equal(charlie.status, 403);
  assert.match(charlie.body, /Early Access is Currently Full/);

  // Existing user (Alice) can still log in on Gemini even when full!
  const aliceGemini = await loginViaGoogle('sub-alice-001');
  assert.equal(aliceGemini.status, 200);

  // Alice grabs a conversation -> Bob CANNOT see it, Alice's Gemini token CAN see it!
  await origFetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${alice.tokens.access_token}` },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'grab_conversation',
        arguments: { source_ai: 'claude', messages: [{ role: 'user', content: 'Alice secret plan' }] }
      }
    })
  });

  const bobRead = await (
    await origFetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bob.tokens.access_token}` },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'continue_conversation', arguments: { target_ai: 'gemini' } }
      })
    })
  ).json();
  assert.match(bobRead.result.content[0].text, /No grabbed conversation found/);

  const aliceRead = await (
    await origFetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aliceGemini.tokens.access_token}` },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'continue_conversation', arguments: { target_ai: 'gemini' } }
      })
    })
  ).json();
  assert.match(aliceRead.result.content[0].text, /Alice secret plan/);

  // Revoke Alice's tokens -> existing Bearer token immediately returns 401
  const aliceClaims = auth.verifySignedToken(alice.tokens.access_token);
  await auth.bumpTokenVersion(aliceClaims.sub);
  const revokedRes = await origFetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${alice.tokens.access_token}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'ping' })
  });
  assert.equal(revokedRes.status, 401);
});

test('Distributed auth code replay protection across separate instances sharing a store', async () => {
  const sharedStore = new SlotStore({ filePath: null });
  const sharedSecret = 'cloudrun-shared-secret-xyz';
  const instanceA = new AuthManager({ store: sharedStore, secret: sharedSecret, pin: '9999' });
  const instanceB = new AuthManager({ store: sharedStore, secret: sharedSecret, pin: '9999' });

  const verifier = 'pkce-verifier-for-cross-instance-test-123456';
  const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest());

  const authResult = await instanceA.completeAuthorization(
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

  const tokenResult = await instanceB.exchangeCodeForToken(
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      code_verifier: verifier
    })
  );
  assert.equal(tokenResult.status, 200);

  // Replay on instanceA (different instance!) is also rejected via shared store
  const replayResult = await instanceA.exchangeCodeForToken(
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      code_verifier: verifier
    })
  );
  assert.equal(replayResult.status, 400);
});
