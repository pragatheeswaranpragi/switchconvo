const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSwitchConvoServer } = require('../server/server');
const { SlotStore, RedisSlotStore } = require('../server/store');

function startTestServer(options = {}) {
  return new Promise((resolve) => {
    const server = createSwitchConvoServer({
      storePath: null,
      authOptions: { requireAuth: false },
      ...options
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function stopTestServer(server) {
  return new Promise((resolve) => {
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close(resolve);
  });
}

async function rpc(baseUrl, body, headers = {}) {
  return fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });
}

test('Streamable HTTP MCP full lifecycle: initialize -> grab -> append -> search -> resources -> continue -> drop -> delete', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => stopTestServer(server));

  // 1. Initialize
  const initRes = await rpc(baseUrl, {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'claude-mobile', version: '1.0' }
    }
  });
  assert.equal(initRes.status, 200);
  const sessionId = initRes.headers.get('mcp-session-id');
  assert.ok(sessionId);
  const initJson = await initRes.json();
  assert.equal(initJson.result.protocolVersion, '2025-06-18');
  assert.ok(initJson.result.capabilities.resources);

  // 2. Notification -> 202
  const notifRes = await rpc(
    baseUrl,
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { 'Mcp-Session-Id': sessionId }
  );
  assert.equal(notifRes.status, 202);

  // 3. tools/list
  const listToolsRes = await rpc(
    baseUrl,
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { 'Mcp-Session-Id': sessionId }
  );
  const listToolsJson = await listToolsRes.json();
  const toolNames = listToolsJson.result.tools.map((tool) => tool.name);
  assert.deepEqual(toolNames, [
    'grab_conversation',
    'continue_conversation',
    'search_conversations',
    'list_grabbed_conversations',
    'drop_conversation'
  ]);

  // 4. grab_conversation from Claude with code artifact & tags
  const grabRes = await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'grab_conversation',
        arguments: {
          source_ai: 'claude',
          title: 'JWT Refresh Flow',
          slot: 'auth-flow',
          tags: ['security', 'jwt'],
          decisions: ['Rotate refresh tokens on every exchange'],
          artifacts: [
            {
              name: 'token.js',
              language: 'js',
              content: 'export const ACCESS_TTL = 900;'
            }
          ],
          current_state: 'Using short-lived access tokens + rotating refresh tokens.',
          messages: [
            { role: 'user', content: 'How long should access tokens live?' },
            { role: 'assistant', content: '15 minutes is standard.' }
          ]
        }
      }
    },
    { 'Mcp-Session-Id': sessionId }
  );
  const grabJson = await grabRes.json();
  assert.equal(grabJson.result.isError, false);
  assert.equal(grabJson.result.structuredContent.artifactCount, 1);
  assert.equal(grabJson.result.structuredContent.revision, 1);

  // 5. Multi-hop append from Gemini -> v2
  const appendRes = await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 31,
      method: 'tools/call',
      params: {
        name: 'grab_conversation',
        arguments: {
          source_ai: 'gemini',
          slot: 'auth-flow',
          mode: 'append',
          messages: [{ role: 'user', content: 'Now add RFC 7009 revocation.' }]
        }
      }
    },
    { 'Mcp-Session-Id': sessionId }
  );
  const appendJson = await appendRes.json();
  assert.equal(appendJson.result.structuredContent.revision, 2);
  assert.deepEqual(appendJson.result.structuredContent.handoffChain, ['claude', 'gemini']);

  // 6. search_conversations
  const searchRes = await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 32,
      method: 'tools/call',
      params: {
        name: 'search_conversations',
        arguments: { query: 'ACCESS_TTL', tag: 'security' }
      }
    },
    { 'Mcp-Session-Id': sessionId }
  );
  const searchJson = await searchRes.json();
  assert.equal(searchJson.result.structuredContent.count, 1);
  assert.equal(searchJson.result.structuredContent.results[0].slot, 'auth-flow');

  // 7. MCP resources/list & resources/read
  const resList = await (await rpc(baseUrl, { jsonrpc: '2.0', id: 33, method: 'resources/list' })).json();
  assert.equal(resList.result.resources.length, 1);
  assert.equal(resList.result.resources[0].uri, 'switchconvo://slots/auth-flow');

  const resRead = await (
    await rpc(baseUrl, {
      jsonrpc: '2.0',
      id: 34,
      method: 'resources/read',
      params: { uri: 'switchconvo://slots/auth-flow' }
    })
  ).json();
  assert.match(resRead.result.contents[0].text, /ACCESS_TTL = 900/);
  assert.match(resRead.result.contents[0].text, /Revision: v2/);

  // 8. continue_conversation on Antigravity
  const contRes = await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'continue_conversation',
        arguments: { target_ai: 'antigravity' }
      }
    },
    { 'Mcp-Session-Id': sessionId }
  );
  const contJson = await contRes.json();
  assert.match(contJson.result.content[0].text, /Source: Gemini -> Target: Antigravity/);
  assert.match(contJson.result.content[0].text, /15 minutes is standard\./);
  assert.match(contJson.result.content[0].text, /Now add RFC 7009 revocation\./);

  // 9. prompts/list & prompts/get
  const promptsRes = await rpc(baseUrl, { jsonrpc: '2.0', id: 6, method: 'prompts/list' });
  const promptsJson = await promptsRes.json();
  assert.deepEqual(promptsJson.result.prompts.map((p) => p.name), ['grab', 'continue', 'search']);

  // 10. drop_conversation & DELETE /mcp
  const dropRes = await rpc(baseUrl, {
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'drop_conversation', arguments: { slot: 'auth-flow' } }
  });
  const dropJson = await dropRes.json();
  assert.equal(dropJson.result.structuredContent.dropped, 1);

  const delRes = await fetch(`${baseUrl}/mcp`, {
    method: 'DELETE',
    headers: { 'Mcp-Session-Id': sessionId }
  });
  assert.equal(delRes.status, 200);
  const delAgainRes = await fetch(`${baseUrl}/mcp`, {
    method: 'DELETE',
    headers: { 'Mcp-Session-Id': sessionId }
  });
  assert.equal(delAgainRes.status, 404);
});

test('SlotStore encrypts data at rest with AES-256-GCM and enforces quotas', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'switchconvo-store-'));
  const filePath = path.join(tmpDir, 'slots.json');
  const secret = 'super-secret-master-key-for-aes-gcm';

  const storeA = new SlotStore({ filePath, ttlMs: 60_000, encryptionSecret: secret, maxSlotsPerUser: 2 });
  storeA.saveSlot('user1', {
    sourcePlatform: 'gemini',
    slot: 'secret-chat',
    messages: [{ role: 'user', content: 'Top secret API architecture' }]
  });
  storeA.saveSlot('user1', {
    sourcePlatform: 'claude',
    slot: 'second-chat',
    messages: [{ role: 'user', content: 'Second' }]
  });
  storeA.saveSlot('user1', {
    sourcePlatform: 'claude',
    slot: 'third-chat',
    messages: [{ role: 'user', content: 'Third evicts oldest' }]
  });

  // Verify raw JSON file on disk does NOT contain plaintext message content
  const rawDisk = fs.readFileSync(filePath, 'utf8');
  assert.doesNotMatch(rawDisk, /Top secret API architecture/);
  assert.doesNotMatch(rawDisk, /Third evicts oldest/);
  assert.match(rawDisk, /aes-256-gcm-v1/);

  // Wrong key cannot read encrypted bucket
  const wrongKeyStore = new SlotStore({ filePath, encryptionSecret: 'wrong-key' });
  assert.equal(wrongKeyStore.listSlots('user1').length, 0);

  // Correct key decrypts and quota kept newest 2 slots
  const storeB = new SlotStore({ filePath, ttlMs: 60_000, encryptionSecret: secret });
  const slots = storeB.listSlots('user1');
  assert.equal(slots.length, 2);
  assert.equal(storeB.getSlot('user1', 'secret-chat'), null);
  assert.equal(storeB.getSlot('user1', 'third-chat').messages[0].content, 'Third evicts oldest');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('RedisSlotStore encrypts at rest, executes atomic replay guards, and manages slots', async () => {
  const kv = new Map();
  const origFetch = global.fetch;
  global.fetch = async (_url, init) => {
    const cmd = JSON.parse(init.body);
    const op = String(cmd[0]).toUpperCase();
    if (op === 'GET') {
      return { ok: true, json: async () => ({ result: kv.get(cmd[1]) ?? null }) };
    }
    if (op === 'SET') {
      if (cmd.includes('NX') && kv.has(cmd[1])) {
        return { ok: true, json: async () => ({ result: null }) };
      }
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
    const store = new RedisSlotStore({
      restUrl: 'https://example.upstash.io',
      restToken: 'test-token',
      encryptionSecret: 'redis-encryption-key-123',
      ttlMs: 60_000
    });

    await store.saveSlot('u1', {
      sourcePlatform: 'claude',
      slot: 'vercel-test',
      messages: [{ role: 'user', content: 'Sensitive Vercel payload' }]
    });

    assert.doesNotMatch(kv.get('switchconvo:user:u1'), /Sensitive Vercel payload/);

    const got = await store.getSlot('u1', 'latest');
    assert.ok(got);
    assert.equal(got.slot, 'vercel-test');
    assert.equal(got.messages[0].content, 'Sensitive Vercel payload');

    // Atomic consumeOnce & token revocation
    assert.equal(await store.consumeOnce('jti-1', 60), true);
    assert.equal(await store.consumeOnce('jti-1', 60), false);

    assert.equal(await store.isTokenRevoked('tok-99'), false);
    await store.revokeTokenId('tok-99', 60);
    assert.equal(await store.isTokenRevoked('tok-99'), true);

    const dropped = await store.dropSlot('u1', 'vercel-test');
    assert.equal(dropped.dropped, 1);
    assert.equal(await store.getSlot('u1', 'latest'), null);
  } finally {
    global.fetch = origFetch;
  }
});

test('RedisSlotStore compresses large encrypted payloads and consumes in a single GET round-trip', async () => {
  const kv = new Map();
  let getCount = 0;
  const origFetch = global.fetch;
  global.fetch = async (_url, init) => {
    const cmd = JSON.parse(init.body);
    const op = String(cmd[0]).toUpperCase();
    if (op === 'GET') {
      getCount++;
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
    const store = new RedisSlotStore({
      restUrl: 'https://example.upstash.io',
      restToken: 'test-token',
      encryptionSecret: 'compress-secret-key',
      ttlMs: 60_000
    });

    const largeText = 'Repeated code block line for deflate compression test.\n'.repeat(80);
    await store.saveSlot('u-comp', {
      sourcePlatform: 'claude',
      slot: 'big-slot',
      messages: [{ role: 'user', content: largeText }]
    });

    const rawStored = kv.get('switchconvo:user:u-comp');
    const parsedEnvelope = JSON.parse(rawStored);
    assert.equal(parsedEnvelope.__enc, 'aes-256-gcm-v1');
    assert.equal(parsedEnvelope.z, 1);
    assert.ok(rawStored.length < largeText.length / 4, 'Expected >75% compression ratio');

    getCount = 0;
    const consumed = await store.getAndConsumeSlot('u-comp', 'big-slot');
    assert.equal(getCount, 1, 'getAndConsumeSlot should issue only 1 Redis GET');
    assert.equal(consumed.messages[0].content, largeText.trim());
    assert.equal(await store.getSlot('u-comp', 'big-slot'), null);
  } finally {
    global.fetch = origFetch;
  }
});

test('MCP handler supports parallel read-only batches, token telemetry, gzip responses, and CORS preflight cache', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => stopTestServer(server));

  // CORS preflight caching
  const optRes = await fetch(`${baseUrl}/mcp`, { method: 'OPTIONS' });
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get('access-control-max-age'), '86400');

  // Initialize & check Mcp-Protocol-Version header
  const initRes = await rpc(baseUrl, {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18' }
  });
  assert.equal(initRes.headers.get('mcp-protocol-version'), '2025-06-18');
  const sessionId = initRes.headers.get('mcp-session-id');

  // Parallel read-only batch
  const batchRes = await rpc(
    baseUrl,
    [
      { jsonrpc: '2.0', id: 10, method: 'tools/list' },
      { jsonrpc: '2.0', id: 11, method: 'prompts/list' },
      { jsonrpc: '2.0', id: 12, method: 'resources/templates/list' }
    ],
    { 'Mcp-Session-Id': sessionId, 'Accept-Encoding': 'gzip' }
  );
  assert.equal(batchRes.status, 200);
  const batchJson = await batchRes.json();
  assert.equal(batchJson.length, 3);
  assert.deepEqual(
    batchJson.map((r) => r.id),
    [10, 11, 12]
  );

  // Grab + continue with max_tokens and estimatedTokens telemetry
  const grabRes = await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 20,
      method: 'tools/call',
      params: {
        name: 'grab_conversation',
        arguments: {
          source_ai: 'claude',
          slot: 'token-test',
          messages: [
            { role: 'user', content: 'A'.repeat(600) },
            { role: 'assistant', content: 'B'.repeat(600) },
            { role: 'user', content: 'Final question?' }
          ]
        }
      }
    },
    { 'Mcp-Session-Id': sessionId }
  );
  const grabJson = await grabRes.json();
  assert.ok(grabJson.result.structuredContent.estimatedTokens > 0);

  const contRes = await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: {
        name: 'continue_conversation',
        arguments: { target_ai: 'gemini', slot: 'token-test', max_tokens: 220, consume: true }
      }
    },
    { 'Mcp-Session-Id': sessionId }
  );
  const contJson = await contRes.json();
  assert.ok(contJson.result.structuredContent.estimatedTokens > 0);
  assert.equal(contJson.result.structuredContent.consumed, true);
  assert.match(contJson.result.content[0].text, /Final question\?/);
});
