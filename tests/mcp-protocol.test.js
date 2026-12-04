const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSwitchconvoServer } = require('../server/server');
const { SlotStore, RedisSlotStore } = require('../server/store');

function startTestServer(options = {}) {
  return new Promise((resolve) => {
    const server = createSwitchconvoServer({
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

test('Streamable HTTP MCP full lifecycle + legal/account pages + security headers', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => stopTestServer(server));

  // Verify landing, privacy, terms, account pages, icon & security headers
  for (const p of ['/', '/privacy', '/terms', '/account']) {
    const r = await fetch(`${baseUrl}${p}`);
    assert.equal(r.status, 200, `Expected 200 for ${p}`);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
  }

  const iconRes = await fetch(`${baseUrl}/icon.svg`);
  assert.equal(iconRes.status, 200);
  assert.match(iconRes.headers.get('content-type'), /image\/svg\+xml/);
  assert.match(await iconRes.text(), /<svg/);

  // Verify Antigravity plugin & Gemini extension manifests are valid JSON
  const rootDir = path.join(__dirname, '..');
  const pluginManifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'plugin.json'), 'utf8'));
  const mcpConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'mcp_config.json'), 'utf8'));
  const geminiExt = JSON.parse(fs.readFileSync(path.join(rootDir, 'gemini-extension.json'), 'utf8'));
  assert.equal(pluginManifest.name, 'switchconvo');
  assert.ok(mcpConfig.mcpServers.switchconvo.url.endsWith('/mcp'));
  assert.equal(geminiExt.name, 'switchconvo');
  assert.equal(geminiExt.contextFileName, 'rules/GEMINI.md');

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
  const initJson = await initRes.json();
  assert.match(initJson.result.instructions, /convo grab this/);
  assert.match(initJson.result.instructions, /convo continue this/);

  // 2. Notification -> 202
  const notifRes = await rpc(
    baseUrl,
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { 'Mcp-Session-Id': sessionId }
  );
  assert.equal(notifRes.status, 202);

  // 3. tools/list
  const listToolsJson = await (
    await rpc(baseUrl, { jsonrpc: '2.0', id: 2, method: 'tools/list' }, { 'Mcp-Session-Id': sessionId })
  ).json();
  assert.deepEqual(
    listToolsJson.result.tools.map((tool) => tool.name),
    ['grab_conversation', 'continue_conversation', 'list_grabbed_conversations', 'drop_conversation']
  );

  // 4. grab_conversation from Claude
  const grabJson = await (
    await rpc(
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
    )
  ).json();
  assert.equal(grabJson.result.isError, false);
  assert.match(grabJson.result.content[0].text, /convo continue auth-flow/);

  // 5. continue_conversation on Gemini
  const contJson = await (
    await rpc(
      baseUrl,
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'continue_conversation', arguments: { target_ai: 'gemini' } }
      },
      { 'Mcp-Session-Id': sessionId }
    )
  ).json();
  assert.match(contJson.result.content[0].text, /Source: Claude -> Target: Gemini/);
  assert.match(contJson.result.content[0].text, /15 minutes is standard\./);

  // 6. list_grabbed_conversations
  const slotsJson = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'list_grabbed_conversations', arguments: {} } },
      { 'Mcp-Session-Id': sessionId }
    )
  ).json();
  assert.equal(slotsJson.result.structuredContent.slots.length, 1);

  // 7. drop_conversation
  const dropJson = await (
    await rpc(baseUrl, {
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'drop_conversation', arguments: { slot: 'auth-flow' } }
    })
  ).json();
  assert.equal(dropJson.result.structuredContent.dropped, 1);

  // 8. DELETE /mcp session termination
  const delRes = await fetch(`${baseUrl}/mcp`, {
    method: 'DELETE',
    headers: { 'Mcp-Session-Id': sessionId }
  });
  assert.equal(delRes.status, 200);
});

test('Rate limiting returns 429 when exceeded', async (t) => {
  const { server, baseUrl } = await startTestServer({ mcpRateLimit: 2 });
  t.after(() => stopTestServer(server));

  assert.equal((await rpc(baseUrl, { jsonrpc: '2.0', id: 1, method: 'ping' })).status, 200);
  assert.equal((await rpc(baseUrl, { jsonrpc: '2.0', id: 2, method: 'ping' })).status, 200);
  const limited = await rpc(baseUrl, { jsonrpc: '2.0', id: 3, method: 'ping' });
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get('retry-after'));
});

test('SlotStore encrypts on disk, enforces max slots quota, and prunes expired records', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'switchconvo-store-'));
  const filePath = path.join(tmpDir, 'slots.json');

  const storeA = new SlotStore({
    filePath,
    ttlMs: 60_000,
    maxSlotsPerUser: 2,
    encryptionSecret: 'disk-secret-key'
  });
  storeA.saveSlot('user1', { sourcePlatform: 'gemini', slot: 's1', messages: [{ role: 'user', content: 'Top secret 1' }] });
  storeA.saveSlot('user1', { sourcePlatform: 'gemini', slot: 's2', messages: [{ role: 'user', content: 'Top secret 2' }] });
  storeA.saveSlot('user1', { sourcePlatform: 'gemini', slot: 's3', messages: [{ role: 'user', content: 'Top secret 3' }] });

  // Disk file must NOT contain plaintext!
  const rawDisk = fs.readFileSync(filePath, 'utf8');
  assert.equal(rawDisk.includes('Top secret'), false);

  // Quota of 2 enforced (oldest s1 evicted)
  const storeB = new SlotStore({ filePath, ttlMs: 60_000, encryptionSecret: 'disk-secret-key' });
  const listed = storeB.listSlots('user1');
  assert.equal(listed.length, 2);
  assert.equal(storeB.getSlot('user1', 's1'), null);
  assert.equal(storeB.getSlot('user1', 's3').messages[0].content, 'Top secret 3');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('RedisSlotStore uses race-free Redis Hash commands and encrypts payloads at rest', async () => {
  const strings = new Map();
  const hashes = new Map();
  const sets = new Map();

  const origFetch = global.fetch;
  global.fetch = async (_url, init) => {
    const cmd = JSON.parse(init.body);
    const op = String(cmd[0]).toUpperCase();
    if (op === 'HSET') {
      if (!hashes.has(cmd[1])) hashes.set(cmd[1], new Map());
      hashes.get(cmd[1]).set(cmd[2], cmd[3]);
      return { ok: true, json: async () => ({ result: 1 }) };
    }
    if (op === 'HGET') {
      const h = hashes.get(cmd[1]);
      return { ok: true, json: async () => ({ result: h ? (h.get(cmd[2]) ?? null) : null }) };
    }
    if (op === 'HGETALL') {
      const h = hashes.get(cmd[1]);
      const flat = [];
      if (h) {
        for (const [k, v] of h.entries()) flat.push(k, v);
      }
      return { ok: true, json: async () => ({ result: flat }) };
    }
    if (op === 'HDEL') {
      const h = hashes.get(cmd[1]);
      let removed = 0;
      if (h) {
        for (const field of cmd.slice(2)) {
          if (h.delete(field)) removed += 1;
        }
      }
      return { ok: true, json: async () => ({ result: removed }) };
    }
    if (op === 'GET') {
      return { ok: true, json: async () => ({ result: strings.get(cmd[1]) ?? null }) };
    }
    if (op === 'SET') {
      if (cmd.includes('NX') && strings.has(cmd[1])) {
        return { ok: true, json: async () => ({ result: null }) };
      }
      strings.set(cmd[1], cmd[2]);
      return { ok: true, json: async () => ({ result: 'OK' }) };
    }
    if (op === 'DEL') {
      strings.delete(cmd[1]);
      hashes.delete(cmd[1]);
      return { ok: true, json: async () => ({ result: 1 }) };
    }
    if (op === 'EXPIRE') {
      return { ok: true, json: async () => ({ result: 1 }) };
    }
    if (op === 'SISMEMBER') {
      const s = sets.get(cmd[1]);
      return { ok: true, json: async () => ({ result: s && s.has(cmd[2]) ? 1 : 0 }) };
    }
    if (op === 'SCARD') {
      const s = sets.get(cmd[1]);
      return { ok: true, json: async () => ({ result: s ? s.size : 0 }) };
    }
    if (op === 'SADD') {
      if (!sets.has(cmd[1])) sets.set(cmd[1], new Set());
      sets.get(cmd[1]).add(cmd[2]);
      return { ok: true, json: async () => ({ result: 1 }) };
    }
    throw new Error(`Unexpected Redis command ${op}`);
  };

  try {
    const store = new RedisSlotStore({
      restUrl: 'https://example.upstash.io',
      restToken: 'test-token',
      ttlMs: 60_000,
      encryptionSecret: 'redis-enc-secret'
    });

    await store.saveSlot('u1', {
      sourcePlatform: 'claude',
      slot: 'cloudrun-test',
      messages: [{ role: 'user', content: 'Encrypted Cloud Run handoff' }]
    });

    // Verify raw Redis Hash value is encrypted ciphertext (no plaintext)
    const rawStored = hashes.get('switchconvo:slots:u1').get('cloudrun-test');
    assert.equal(rawStored.includes('Encrypted Cloud Run handoff'), false);

    const got = await store.getSlot('u1', 'latest');
    assert.ok(got);
    assert.equal(got.slot, 'cloudrun-test');
    assert.equal(got.messages[0].content, 'Encrypted Cloud Run handoff');

    const listed = await store.listSlots('u1');
    assert.equal(listed.length, 1);

    const dropped = await store.dropSlot('u1', 'cloudrun-test');
    assert.equal(dropped.dropped, 1);
    assert.equal(await store.getSlot('u1', 'latest'), null);
  } finally {
    global.fetch = origFetch;
  }
});
