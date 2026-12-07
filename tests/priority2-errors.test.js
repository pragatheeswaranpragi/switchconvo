const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createSwitchConvoServer } = require('../server/server');
const { AuthManager, base64UrlEncode } = require('../server/auth');
const { RedisSlotStore, StorageError } = require('../server/store');

function stopServer(server) {
  return new Promise((resolve) => {
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close(resolve);
  });
}

test('Upstream OAuth fetch sets timeout signal, handles non-JSON/missing token, and distinguishes GitHub email 502', async (t) => {
  const auth = new AuthManager({
    secret: 'p2-oauth-secret',
    googleClientId: 'g-cid',
    googleClientSecret: 'g-sec',
    githubClientId: 'gh-cid',
    githubClientSecret: 'gh-sec',
    allowedEmails: 'dev@example.com'
  });
  const server = createSwitchConvoServer({ auth });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => stopServer(server));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const getState = async (provider) => {
    const res = await fetch(
      `${baseUrl}/oauth/login/${provider}?` +
        new URLSearchParams({
          client_id: 'claude-web',
          redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
          state: 'st-p2'
        }),
      { redirect: 'manual' }
    );
    return new URL(res.headers.get('location')).searchParams.get('state');
  };

  const realFetch = global.fetch;

  // 1. Non-JSON response from Google token endpoint + verify AbortSignal is passed
  let sawSignal = false;
  const st1 = await getState('google');
  global.fetch = async (url, init) => {
    if (String(url) === 'https://oauth2.googleapis.com/token') {
      sawSignal = Boolean(init && init.signal);
      return {
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token < in JSON');
        }
      };
    }
    return realFetch(url, init);
  };
  try {
    const res = await realFetch(`${baseUrl}/oauth/callback/google?` + new URLSearchParams({ code: 'c1', state: st1 }));
    assert.equal(res.status, 502);
    assert.equal(sawSignal, true);
  } finally {
    global.fetch = realFetch;
  }

  // 2. Missing access_token from Google -> 502
  const st2 = await getState('google');
  global.fetch = async (url, init) => {
    if (String(url) === 'https://oauth2.googleapis.com/token') {
      return { ok: true, status: 200, json: async () => ({ token_type: 'Bearer' }) };
    }
    return realFetch(url, init);
  };
  try {
    const res = await realFetch(`${baseUrl}/oauth/callback/google?` + new URLSearchParams({ code: 'c2', state: st2 }));
    assert.equal(res.status, 502);
  } finally {
    global.fetch = realFetch;
  }

  // 3. GitHub /user/emails fails when allowedEmails is configured -> 502 (not 403)
  const st3 = await getState('github');
  global.fetch = async (url, init) => {
    const u = String(url);
    if (u === 'https://github.com/login/oauth/access_token') {
      return { ok: true, status: 200, json: async () => ({ access_token: 'gh-tok' }) };
    }
    if (u === 'https://api.github.com/user') {
      return { ok: true, status: 200, json: async () => ({ id: 42, login: 'dev' }) };
    }
    if (u === 'https://api.github.com/user/emails') {
      return { ok: false, status: 500, json: async () => ({ message: 'Server Error' }) };
    }
    return realFetch(url, init);
  };
  try {
    const res = await realFetch(`${baseUrl}/oauth/callback/github?` + new URLSearchParams({ code: 'c3', state: st3 }));
    assert.equal(res.status, 502);
  } finally {
    global.fetch = realFetch;
  }
});

test('OAuth code validation does not burn code on bad PKCE and concurrent refresh rotation allows only one winner', async () => {
  const onceSet = new Set();
  const revokedSet = new Set();
  const mockStore = {
    consumeOnce: async (key) => {
      if (onceSet.has(key)) return false;
      onceSet.add(key);
      return true;
    },
    isTokenRevoked: async (jti) => revokedSet.has(jti),
    revokeTokenId: async (jti) => {
      revokedSet.add(jti);
    }
  };

  const auth = new AuthManager({ secret: 'p2-token-order-secret', store: mockStore });
  const verifier = 'correct-verifier-0123456789abcdef';
  const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest());

  const issued = auth._issueAuthorizationRedirect({
    clientId: 'cid-1',
    redirectUri: 'https://claude.ai/api/mcp/auth_callback',
    state: 's1',
    scope: 'mcp:tools',
    codeChallenge: challenge,
    codeChallengeMethod: 'S256',
    resource: '',
    userId: 'acct_u1'
  });

  // 1. Bad PKCE verifier fails without burning the code
  const badAttempt = await auth.exchangeTokenAsync(
    new URLSearchParams({
      grant_type: 'authorization_code',
      code: issued.code,
      client_id: 'cid-1',
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      code_verifier: 'wrong-verifier'
    })
  );
  assert.equal(badAttempt.status, 400);
  assert.equal(badAttempt.body.error_description, 'PKCE verification failed');

  // 2. Retry with correct PKCE verifier succeeds
  const goodAttempt = await auth.exchangeTokenAsync(
    new URLSearchParams({
      grant_type: 'authorization_code',
      code: issued.code,
      client_id: 'cid-1',
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      code_verifier: verifier
    })
  );
  assert.equal(goodAttempt.status, 200);
  assert.ok(goodAttempt.body.refresh_token);

  // 3. Concurrent refresh_token exchanges: only one can succeed
  const [r1, r2] = await Promise.all([
    auth.exchangeTokenAsync(
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: goodAttempt.body.refresh_token,
        client_id: 'cid-1'
      })
    ),
    auth.exchangeTokenAsync(
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: goodAttempt.body.refresh_token,
        client_id: 'cid-1'
      })
    )
  ]);
  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [200, 400]);
});

test('RedisSlotStore serializes concurrent writes, retries transient errors, classifies auth errors, and enforces maxValueBytes', async () => {
  const kv = new Map();
  let transientGetFails = 1;
  const origFetch = global.fetch;

  global.fetch = async (_url, init) => {
    const cmd = JSON.parse(init.body);
    const op = String(cmd[0]).toUpperCase();
    if (op === 'GET') {
      if (transientGetFails > 0) {
        transientGetFails--;
        return { ok: false, status: 503, json: async () => ({}) };
      }
      // Small async delay to expose read-modify-write races if locking were absent
      await new Promise((r) => setTimeout(r, 15));
      return { ok: true, status: 200, json: async () => ({ result: kv.get(cmd[1]) ?? null }) };
    }
    if (op === 'SET') {
      if (cmd.includes('NX') && kv.has(cmd[1])) {
        return { ok: true, status: 200, json: async () => ({ result: null }) };
      }
      kv.set(cmd[1], cmd[2]);
      return { ok: true, status: 200, json: async () => ({ result: 'OK' }) };
    }
    if (op === 'DEL') {
      kv.delete(cmd[1]);
      return { ok: true, status: 200, json: async () => ({ result: 1 }) };
    }
    throw new Error(`Unexpected command ${op}`);
  };

  try {
    const store = new RedisSlotStore({
      restUrl: 'https://example.upstash.io',
      restToken: 'test-token',
      encryptionSecret: 'p2-redis-secret',
      retryBaseMs: 5,
      maxValueBytes: 2048
    });

    // 1. Concurrent saveSlot calls must preserve BOTH slots (no lost update)
    await Promise.all([
      store.saveSlot('u-race', {
        sourcePlatform: 'claude',
        slot: 'slot-a',
        messages: [{ role: 'user', content: 'Message A' }]
      }),
      store.saveSlot('u-race', {
        sourcePlatform: 'gemini',
        slot: 'slot-b',
        messages: [{ role: 'user', content: 'Message B' }]
      })
    ]);

    const slots = await store.listSlots('u-race');
    const names = slots.map((s) => s.slot).sort();
    assert.deepEqual(names, ['slot-a', 'slot-b']);

    // 2. Oversized payload rejected before SET with STORAGE_PAYLOAD_TOO_LARGE
    await assert.rejects(
      () =>
        store.saveSlot('u-big', {
          sourcePlatform: 'claude',
          slot: 'huge',
          messages: [{ role: 'user', content: crypto.randomBytes(2500).toString('hex') }]
        }),
      (err) => err instanceof StorageError && err.code === 'STORAGE_PAYLOAD_TOO_LARGE'
    );

    // 3. HTTP 401 classified as STORAGE_AUTH_ERROR
    global.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) });
    await assert.rejects(
      () => store.getSlot('u-race', 'slot-a'),
      (err) => err instanceof StorageError && err.code === 'STORAGE_AUTH_ERROR'
    );
  } finally {
    global.fetch = origFetch;
  }
});

test('MCP handler enforces batch size limit, isolates batch item errors, and guards URI encoding and null params', async (t) => {
  const failingListStore = {
    getDiagnostics: () => ({ backend: 'mock', persistent: false, encryptedAtRest: false }),
    listSlots: async () => {
      throw new Error('simulated-list-failure');
    },
    getSlot: async () => null
  };

  const auth = new AuthManager({ secret: 'p2-mcp-secret' });
  const token = auth.signToken({
    kind: 'access_token',
    sub: 'acct_p2',
    exp: Math.floor(Date.now() / 1000) + 3600
  });
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const server = createSwitchConvoServer({ auth, store: failingListStore });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => stopServer(server));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // 1. Batch exceeding MAX_BATCH_SIZE (50) -> 400 -32600
  const hugeBatch = Array.from({ length: 51 }, (_, i) => ({ jsonrpc: '2.0', id: i + 1, method: 'ping' }));
  const hugeRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify(hugeBatch)
  });
  assert.equal(hugeRes.status, 400);
  const hugeJson = await hugeRes.json();
  assert.equal(hugeJson.error.code, -32600);

  // 2. Per-item error isolation in parallel batch
  const batchRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify([
      { jsonrpc: '2.0', id: 1, method: 'ping' },
      { jsonrpc: '2.0', id: 2, method: 'resources/list' }
    ])
  });
  assert.equal(batchRes.status, 200);
  const batchJson = await batchRes.json();
  assert.equal(batchJson.length, 2);
  assert.deepEqual(batchJson[0], { jsonrpc: '2.0', id: 1, result: {} });
  assert.equal(batchJson[1].id, 2);
  assert.equal(batchJson[1].error.code, -32603);
  assert.equal(batchJson[1].error.data, undefined);

  // 3. Malformed percent-encoding in resources/read -> -32602 (not 500)
  const badUriRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 3,
      method: 'resources/read',
      params: { uri: 'switchconvo://slots/%E0%A4%A' }
    })
  });
  assert.equal(badUriRes.status, 200);
  const badUriJson = await badUriRes.json();
  assert.equal(badUriJson.error.code, -32602);

  // 4. Null params and null arguments -> -32602 (not 500)
  const nullParamsRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'ping', params: null })
  });
  assert.equal((await nullParamsRes.json()).error.code, -32602);

  const nullArgsRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'search_conversations', arguments: null }
    })
  });
  assert.equal((await nullArgsRes.json()).error.code, -32602);
});
