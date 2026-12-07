const test = require('node:test');
const assert = require('node:assert/strict');
const { createSwitchConvoServer } = require('../server/server');
const { AuthManager } = require('../server/auth');
const { RedisSlotStore, StorageError } = require('../server/store');

function stopServer(server) {
  return new Promise((resolve) => {
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close(resolve);
  });
}

test('RedisSlotStore throws StorageError on decryption or JSON corruption instead of silently wiping data', async () => {
  const kv = new Map();
  const origFetch = global.fetch;
  global.fetch = async (_url, init) => {
    const cmd = JSON.parse(init.body);
    const op = String(cmd[0]).toUpperCase();
    if (op === 'GET') {
      return { ok: true, json: async () => ({ result: kv.get(cmd[1]) ?? null }) };
    }
    if (op === 'SET') {
      kv.set(cmd[1], cmd[2]);
      return { ok: true, json: async () => ({ result: 'OK' }) };
    }
    if (op === 'DEL') {
      kv.delete(cmd[1]);
      return { ok: true, json: async () => ({ result: 1 }) };
    }
    throw new Error(`Unexpected command ${op}`);
  };

  try {
    const writer = new RedisSlotStore({
      restUrl: 'https://example.upstash.io',
      restToken: 'test-token',
      encryptionSecret: 'correct-key-123'
    });

    await writer.saveSlot('u1', {
      sourcePlatform: 'claude',
      slot: 'important',
      messages: [{ role: 'user', content: 'Do not lose this conversation' }]
    });

    const originalCiphertext = kv.get('switchconvo:user:u1');
    assert.ok(originalCiphertext);

    // Reader with wrong key must fail loudly and NOT overwrite existing ciphertext on saveSlot
    const wrongKeyStore = new RedisSlotStore({
      restUrl: 'https://example.upstash.io',
      restToken: 'test-token',
      encryptionSecret: 'wrong-key-999'
    });

    await assert.rejects(
      () => wrongKeyStore.getSlot('u1', 'important'),
      (err) => err instanceof StorageError && err.code === 'STORAGE_DECRYPTION_FAILED'
    );

    await assert.rejects(
      () =>
        wrongKeyStore.saveSlot('u1', {
          sourcePlatform: 'gemini',
          slot: 'new-slot',
          messages: [{ role: 'user', content: 'Should not wipe vault' }]
        }),
      (err) => err instanceof StorageError && err.code === 'STORAGE_DECRYPTION_FAILED'
    );

    assert.equal(kv.get('switchconvo:user:u1'), originalCiphertext);

    // Corrupted JSON in Redis must also throw STORAGE_CORRUPT_DATA without wiping
    kv.set('switchconvo:user:u2', '{not-valid-json');
    await assert.rejects(
      () => writer.getSlot('u2', 'latest'),
      (err) => err instanceof StorageError && err.code === 'STORAGE_CORRUPT_DATA'
    );
    assert.equal(kv.get('switchconvo:user:u2'), '{not-valid-json');
  } finally {
    global.fetch = origFetch;
  }
});

test('MCP GET and DELETE enforce session ownership across users', async (t) => {
  const auth = new AuthManager({ secret: 'ownership-test-secret' });
  const tokenA = auth.signToken({
    kind: 'access_token',
    sub: 'acct_user_a',
    exp: Math.floor(Date.now() / 1000) + 3600
  });
  const tokenB = auth.signToken({
    kind: 'access_token',
    sub: 'acct_user_b',
    exp: Math.floor(Date.now() / 1000) + 3600
  });

  const server = createSwitchConvoServer({ auth });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => stopServer(server));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // User A initializes a session
  const initRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })
  });
  assert.equal(initRes.status, 200);
  const sessionId = initRes.headers.get('mcp-session-id');
  assert.ok(sessionId);

  // User B cannot attach SSE stream to User A's session
  const getAsB = await fetch(`${baseUrl}/mcp`, {
    method: 'GET',
    headers: {
      Accept: 'text/event-stream',
      Authorization: `Bearer ${tokenB}`,
      'Mcp-Session-Id': sessionId
    }
  });
  assert.equal(getAsB.status, 404);

  // User B cannot terminate User A's session
  const delAsB = await fetch(`${baseUrl}/mcp`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${tokenB}`,
      'Mcp-Session-Id': sessionId
    }
  });
  assert.equal(delAsB.status, 404);

  // User A's session is still active and User A can terminate it
  const delAsA = await fetch(`${baseUrl}/mcp`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${tokenA}`,
      'Mcp-Session-Id': sessionId
    }
  });
  assert.equal(delAsA.status, 200);
});

test('Top-level error handler catches async store failures and hides internal error messages', async (t) => {
  const failingStore = {
    getDiagnostics: () => ({ backend: 'mock', persistent: false, encryptedAtRest: false }),
    isTokenRevoked: async () => {
      throw new Error('secret-redis-host.internal:6379 connection refused');
    },
    listSlots: async () => {
      throw new Error('internal-secret-stack-detail');
    }
  };

  const auth = new AuthManager({ secret: 'top-level-test-secret', store: failingStore });
  const tokenWithJti = auth.signToken({
    kind: 'access_token',
    jti: 'jti-123',
    sub: 'acct_user',
    exp: Math.floor(Date.now() / 1000) + 3600
  });
  const tokenNoJti = auth.signToken({
    kind: 'access_token',
    sub: 'acct_user',
    exp: Math.floor(Date.now() / 1000) + 3600
  });

  const server = createSwitchConvoServer({ auth, store: failingStore });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => stopServer(server));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // 1. Failure inside authenticateRequestAsync -> caught by top-level handler, no leakage
  const authFailRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenWithJti}`
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })
  });
  assert.equal(authFailRes.status, 500);
  const authFailBody = await authFailRes.json();
  assert.equal(authFailBody.error, 'internal_server_error');
  assert.doesNotMatch(JSON.stringify(authFailBody), /secret-redis-host/);

  // 2. Failure inside MCP POST handler -> 500 JSON-RPC -32603 without leaking err.message
  const mcpFailRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenNoJti}`
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'resources/list' })
  });
  assert.equal(mcpFailRes.status, 500);
  const mcpFailBody = await mcpFailRes.json();
  assert.equal(mcpFailBody.error.code, -32603);
  assert.equal(mcpFailBody.error.data, undefined);
  assert.doesNotMatch(JSON.stringify(mcpFailBody), /internal-secret-stack-detail/);
});

test('Social OAuth callback rejects empty upstream identity and hides internal upstream fetch errors', async (t) => {
  const auth = new AuthManager({
    secret: 'social-edge-secret',
    googleClientId: 'google-cid',
    googleClientSecret: 'google-csecret'
  });
  const server = createSwitchConvoServer({ auth });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => stopServer(server));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const getUpstreamState = async () => {
    const loginRes = await fetch(
      `${baseUrl}/oauth/login/google?` +
        new URLSearchParams({
          client_id: 'claude-web',
          redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
          state: 'st-1'
        }),
      { redirect: 'manual' }
    );
    return new URL(loginRes.headers.get('location')).searchParams.get('state');
  };

  const realFetch = global.fetch;

  // 1. Empty profile (no sub, no verified email) -> 502 instead of colliding into shared vault
  const state1 = await getUpstreamState();
  global.fetch = async (url, init) => {
    const u = String(url);
    if (u === 'https://oauth2.googleapis.com/token') {
      return { ok: true, json: async () => ({ access_token: 'tok' }) };
    }
    if (u === 'https://openidconnect.googleapis.com/v1/userinfo') {
      return { ok: true, json: async () => ({}) };
    }
    return realFetch(url, init);
  };
  try {
    const cbRes = await realFetch(
      `${baseUrl}/oauth/callback/google?` + new URLSearchParams({ code: 'abc', state: state1 }),
      { redirect: 'manual' }
    );
    assert.equal(cbRes.status, 502);
    const body = await cbRes.json();
    assert.equal(body.error, 'oauth_callback_failed');
  } finally {
    global.fetch = realFetch;
  }

  // 2. Network throw during upstream exchange -> 502 without leaking raw error message
  const state2 = await getUpstreamState();
  global.fetch = async (url, init) => {
    if (String(url) === 'https://oauth2.googleapis.com/token') {
      throw new Error('ECONNREFUSED 10.0.0.42:443 internal-proxy');
    }
    return realFetch(url, init);
  };
  try {
    const cbRes = await realFetch(
      `${baseUrl}/oauth/callback/google?` + new URLSearchParams({ code: 'abc', state: state2 }),
      { redirect: 'manual' }
    );
    assert.equal(cbRes.status, 502);
    const body = await cbRes.json();
    assert.equal(body.error, 'upstream_oauth_error');
    assert.doesNotMatch(JSON.stringify(body), /10\.0\.0\.42|internal-proxy/);
  } finally {
    global.fetch = realFetch;
  }
});
