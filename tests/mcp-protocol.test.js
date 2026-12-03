const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createBrainerServer } = require('../server/server');
const { SlotStore, RedisSlotStore } = require('../server/store');

function startTestServer(options = {}) {
  return new Promise((resolve) => {
    const server = createBrainerServer({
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

test('Streamable HTTP MCP full lifecycle: initialize -> grab -> continue -> list -> drop -> delete', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => stopTestServer(server));

  // 1. Initialize
  const initRes = await rpc(baseUrl, {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'claude-mobile', version: '1.0' }
    }
  });
  assert.equal(initRes.status, 200);
  const sessionId = initRes.headers.get('mcp-session-id');
  assert.ok(sessionId);
  const initJson = await initRes.json();
  assert.equal(initJson.result.protocolVersion, '2025-03-26');
  assert.equal(initJson.result.serverInfo.name, 'brainer-ai-plugin');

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
    'list_grabbed_conversations',
    'drop_conversation'
  ]);

  // 4. grab_conversation from Claude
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
  assert.match(grabJson.result.content[0].text, /slot "auth-flow"/);

  // 5. continue_conversation on Gemini (default "latest" picks up most recently grabbed slot!)
  const contRes = await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'continue_conversation',
        arguments: { target_ai: 'gemini' }
      }
    },
    { 'Mcp-Session-Id': sessionId }
  );
  const contJson = await contRes.json();
  assert.match(contJson.result.content[0].text, /Source: Claude -> Target: Gemini/);
  assert.match(contJson.result.content[0].text, /15 minutes is standard\./);

  // 6. list_grabbed_conversations
  const slotsRes = await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'list_grabbed_conversations', arguments: {} }
    },
    { 'Mcp-Session-Id': sessionId }
  );
  const slotsJson = await slotsRes.json();
  assert.equal(slotsJson.result.structuredContent.slots.length, 1);
  assert.equal(slotsJson.result.structuredContent.slots[0].slot, 'auth-flow');

  // 7. prompts/list & prompts/get
  const promptsRes = await rpc(baseUrl, { jsonrpc: '2.0', id: 6, method: 'prompts/list' });
  const promptsJson = await promptsRes.json();
  assert.deepEqual(promptsJson.result.prompts.map((p) => p.name), ['grab', 'continue']);

  const promptGetRes = await rpc(baseUrl, {
    jsonrpc: '2.0',
    id: 7,
    method: 'prompts/get',
    params: { name: 'continue', arguments: { slot: 'auth-flow' } }
  });
  const promptGetJson = await promptGetRes.json();
  assert.match(promptGetJson.result.messages[0].content.text, /continue_conversation/);

  // 8. drop_conversation
  const dropRes = await rpc(baseUrl, {
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'drop_conversation', arguments: { slot: 'auth-flow' } }
  });
  const dropJson = await dropRes.json();
  assert.equal(dropJson.result.structuredContent.dropped, 1);

  // 9. DELETE /mcp session termination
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

test('SlotStore persists slots to disk and prunes expired records', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brainer-store-'));
  const filePath = path.join(tmpDir, 'slots.json');

  const storeA = new SlotStore({ filePath, ttlMs: 60_000 });
  storeA.saveSlot('user1', {
    sourcePlatform: 'gemini',
    slot: 'design',
    messages: [{ role: 'user', content: 'Persist me' }]
  });

  const storeB = new SlotStore({ filePath, ttlMs: 60_000 });
  const loaded = storeB.getSlot('user1', 'design');
  assert.ok(loaded);
  assert.equal(loaded.messages[0].content, 'Persist me');

  // Force expiry and verify pruning
  loaded.expiresAtMs = Date.now() - 10;
  assert.equal(storeB.getSlot('user1', 'design'), null);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('RedisSlotStore saves, retrieves, lists, and drops slots via REST API', async () => {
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
    const store = new RedisSlotStore({
      restUrl: 'https://example.upstash.io',
      restToken: 'test-token',
      ttlMs: 60_000
    });

    await store.saveSlot('u1', {
      sourcePlatform: 'claude',
      slot: 'vercel-test',
      messages: [{ role: 'user', content: 'Hello Vercel' }]
    });

    const got = await store.getSlot('u1', 'latest');
    assert.ok(got);
    assert.equal(got.slot, 'vercel-test');
    assert.equal(got.messages[0].content, 'Hello Vercel');

    const listed = await store.listSlots('u1');
    assert.equal(listed.length, 1);

    const dropped = await store.dropSlot('u1', 'vercel-test');
    assert.equal(dropped.dropped, 1);
    assert.equal(await store.getSlot('u1', 'latest'), null);
  } finally {
    global.fetch = origFetch;
  }
});
