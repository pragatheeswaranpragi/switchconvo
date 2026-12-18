const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { createSwitchConvoServer } = require('../server/server');
const { SlotStore, RedisSlotStore } = require('../server/store');
const { AuthManager } = require('../server/auth');
const { createFileSaveWatcher, shouldIgnorePath } = require('../scripts/switchconvo-sync');

async function startServer(options = {}) {
  const server = createSwitchConvoServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

async function rpc(baseUrl, body, headers = {}) {
  return fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...headers
    },
    body: JSON.stringify(body)
  });
}

function mintUserToken(auth, userId, displayName, email) {
  return auth.signToken({
    kind: 'access_token',
    sub: userId,
    name: displayName,
    email,
    scope: 'mcp:tools mcp:prompts mcp:resources',
    exp: Math.floor(Date.now() / 1000) + 3600
  });
}

test('Team Vault + File-Save Auto-Sync: teammate continues synced work without manual grab or share', async (t) => {
  const store = new SlotStore({ encryptionSecret: 'team-sync-test-secret' });
  const auth = new AuthManager({
    authSecret: 'team-sync-auth-secret',
    store
  });
  const srv = await startServer({ store, auth });
  t.after(() => srv.close());

  const aliceToken = mintUserToken(auth, 'user_alice', 'Alice Dev', 'alice@example.com');
  const bobToken = mintUserToken(auth, 'user_bob', 'Bob Dev', 'bob@example.com');
  const charlieToken = mintUserToken(auth, 'user_charlie', 'Charlie Outsider', 'charlie@example.com');

  const aliceAuth = { Authorization: `Bearer ${aliceToken}` };
  const bobAuth = { Authorization: `Bearer ${bobToken}` };
  const charlieAuth = { Authorization: `Bearer ${charlieToken}` };

  // 1. Alice creates team "backend" via MCP tool
  const createRes = await rpc(
    srv.baseUrl,
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'create_team', arguments: { name: 'Backend Team', slug: 'backend' } }
    },
    aliceAuth
  );
  assert.equal(createRes.status, 200);
  const createJson = await createRes.json();
  assert.equal(createJson.result.isError, false);
  const inviteCode = createJson.result.structuredContent.inviteCode;
  assert.ok(inviteCode.startsWith('sct_'));

  // 2. Bob joins team "backend" via MCP tool
  const joinRes = await rpc(
    srv.baseUrl,
    {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'join_team', arguments: { invite_code: inviteCode } }
    },
    bobAuth
  );
  const joinJson = await joinRes.json();
  assert.equal(joinJson.result.isError, false);
  assert.equal(joinJson.result.structuredContent.slug, 'backend');
  assert.equal(joinJson.result.structuredContent.memberCount, 2);

  // 3. Alice's editor auto-syncs on file save via POST /api/sync (includes a secret + .env hunk to verify redaction)
  const diffWithSecret = [
    'diff --git a/.env b/.env',
    '--- a/.env',
    '+++ b/.env',
    '@@ -1 +1 @@',
    '+DB_PASS=top-secret-db-pass',
    'diff --git a/src/payments.js b/src/payments.js',
    '--- a/src/payments.js',
    '+++ b/src/payments.js',
    '@@ -1,2 +1,3 @@',
    ' export function charge() {',
    '+  const stripeKey = "sk_live_1234567890abcdefghijkl";',
    '   return true;',
    ' }'
  ].join('\n');

  const syncRes = await fetch(`${srv.baseUrl}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...aliceAuth },
    body: JSON.stringify({
      team: 'backend',
      changed_file: 'src/payments.js',
      repo: {
        workspace_name: 'billing-api',
        branch: 'feat/stripe-retry',
        base_commit: 'deadbeef1234'
      },
      touched_files: [
        { path: '.env', status: 'modified' },
        { path: 'src/payments.js', status: 'modified' }
      ],
      diff: diffWithSecret
    })
  });
  assert.equal(syncRes.status, 200);
  const syncBody = await syncRes.json();
  assert.equal(syncBody.ok, true);
  assert.equal(syncBody.unchanged, false);
  assert.equal(syncBody.team, 'backend');
  assert.equal(syncBody.slot, 'billing-api-feat-stripe-retry');
  assert.equal(syncBody.revision, 1);
  assert.equal(syncBody.redacted_count, 1);
  assert.deepEqual(syncBody.skipped_sensitive_files, ['.env']);

  // 4. Re-syncing identical content returns unchanged: true without bumping revision
  const dupSyncRes = await fetch(`${srv.baseUrl}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...aliceAuth },
    body: JSON.stringify({
      team: 'backend',
      changed_file: 'src/payments.js',
      repo: {
        workspace_name: 'billing-api',
        branch: 'feat/stripe-retry',
        base_commit: 'deadbeef1234'
      },
      touched_files: [
        { path: '.env', status: 'modified' },
        { path: 'src/payments.js', status: 'modified' }
      ],
      diff: diffWithSecret
    })
  });
  const dupSyncBody = await dupSyncRes.json();
  assert.equal(dupSyncBody.ok, true);
  assert.equal(dupSyncBody.unchanged, true);
  assert.equal(dupSyncBody.revision, 1);

  // 5. Bob lists team slots and continues Alice's work directly — NO manual grab or share!
  const listRes = await rpc(
    srv.baseUrl,
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'list_grabbed_conversations', arguments: { team: 'backend' } }
    },
    bobAuth
  );
  const listJson = await listRes.json();
  assert.equal(listJson.result.isError, false);
  assert.equal(listJson.result.structuredContent.slots.length, 1);
  assert.match(listJson.result.content[0].text, /auto-sync by Alice Dev/);

  const contRes = await rpc(
    srv.baseUrl,
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'continue_conversation',
        arguments: { target_ai: 'cursor', slot: `team:backend/${syncBody.slot}` }
      }
    },
    bobAuth
  );
  const contJson = await contRes.json();
  assert.equal(contJson.result.isError, false);
  const promptText = contJson.result.content[0].text;
  assert.match(promptText, /Team: "backend"/);
  assert.match(promptText, /Last Synced By: Alice Dev/);
  assert.match(promptText, /src\/payments\.js/);
  assert.match(promptText, /<REDACTED_STRIPE_KEY_1>/);
  assert.doesNotMatch(promptText, /sk_live_1234567890/);
  assert.doesNotMatch(promptText, /top-secret-db-pass/);

  // 6. Charlie (not a team member) is strictly blocked on HTTP and MCP
  const charlieSync = await fetch(`${srv.baseUrl}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...charlieAuth },
    body: JSON.stringify({ team: 'backend', diff: 'diff --git a/x b/x\n+hack' })
  });
  assert.equal(charlieSync.status, 403);

  const charlieSlots = await fetch(`${srv.baseUrl}/api/teams/backend/slots`, {
    headers: charlieAuth
  });
  assert.equal(charlieSlots.status, 403);

  const charlieCont = await rpc(
    srv.baseUrl,
    {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'continue_conversation',
        arguments: { target_ai: 'claude', slot: 'team:backend' }
      }
    },
    charlieAuth
  );
  const charlieContJson = await charlieCont.json();
  assert.equal(charlieContJson.result.isError, true);
  assert.match(charlieContJson.result.content[0].text, /Access denied/i);

  // 7. Large Mode B patch sync to team vault -> Bob can download, Charlie gets 403
  const patchSyncRes = await fetch(`${srv.baseUrl}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...aliceAuth },
    body: JSON.stringify({
      team: 'backend',
      slot: 'large-refactor',
      store_as_patch: true,
      repo: { workspace_name: 'billing-api', branch: 'refactor/v2', base_commit: 'cafebabe' },
      touched_files: [{ path: 'src/big.js', status: 'modified' }],
      diff: 'diff --git a/src/big.js b/src/big.js\n--- a/src/big.js\n+++ b/src/big.js\n@@ -1 +1 @@\n-old\n+new\n'
    })
  });
  const patchSyncBody = await patchSyncRes.json();
  assert.equal(patchSyncRes.status, 200);
  assert.ok(patchSyncBody.patch_id);

  const bobPatchRes = await fetch(
    `${srv.baseUrl}/api/teams/backend/patches/${patchSyncBody.patch_id}?format=raw`,
    { headers: bobAuth }
  );
  assert.equal(bobPatchRes.status, 200);
  const bobPatchText = await bobPatchRes.text();
  assert.match(bobPatchText, /\+new/);

  const charliePatchRes = await fetch(
    `${srv.baseUrl}/api/teams/backend/patches/${patchSyncBody.patch_id}?format=raw`,
    { headers: charlieAuth }
  );
  assert.equal(charliePatchRes.status, 403);
});

test('File-save watcher automatically syncs local git file edits to team vault', async (t) => {
  const store = new SlotStore({ encryptionSecret: 'watcher-test-secret' });
  const auth = new AuthManager({ authSecret: 'watcher-auth-secret', store });
  const srv = await startServer({ store, auth });
  t.after(() => srv.close());

  const aliceToken = mintUserToken(auth, 'user_alice', 'Alice Watcher', 'alice@example.com');
  const bobToken = mintUserToken(auth, 'user_bob', 'Bob Teammate', 'bob@example.com');

  const team = await store.createTeam('user_alice', { name: 'Core', slug: 'core' });
  await store.joinTeam('user_bob', team.inviteCode);

  // Create a temp git repo
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'switchconvo-watch-'));
  t.after(() => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch (_err) {
      // ignore cleanup error on Windows
    }
  });

  execFileSync('git', ['init'], { cwd: tmpDir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'alice@example.com'], { cwd: tmpDir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Alice'], { cwd: tmpDir, stdio: 'ignore' });
  fs.writeFileSync(path.join(tmpDir, 'app.js'), 'console.log("v1");\n', 'utf8');
  execFileSync('git', ['add', 'app.js'], { cwd: tmpDir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: tmpDir, stdio: 'ignore' });

  // Verify sensitive files are ignored by watcher
  assert.equal(shouldIgnorePath('.env'), true);
  assert.equal(shouldIgnorePath('node_modules/a/index.js'), true);
  assert.equal(shouldIgnorePath('app.js'), false);

  let syncedResolve;
  const syncedPromise = new Promise((resolve) => {
    syncedResolve = resolve;
  });

  const watcher = createFileSaveWatcher({
    dir: tmpDir,
    url: srv.baseUrl,
    token: aliceToken,
    team: 'core',
    slot: 'live-app',
    debounceMs: 150,
    onSync: (res) => {
      if (!res.unchanged && syncedResolve) {
        const fn = syncedResolve;
        syncedResolve = null;
        fn(res);
      }
    }
  });
  t.after(() => watcher.close());

  // Simulate user saving a file
  fs.writeFileSync(path.join(tmpDir, 'app.js'), 'console.log("v2-autosynced");\n', 'utf8');

  const syncResult = await Promise.race([
    syncedPromise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Timed out waiting for file-save sync')), 5000))
  ]);
  assert.equal(syncResult.ok, true);
  assert.equal(syncResult.team, 'core');
  assert.equal(syncResult.slot, 'live-app');

  // Bob continues immediately via MCP without Alice ever typing grab
  const contRes = await rpc(
    srv.baseUrl,
    {
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'continue_conversation',
        arguments: { target_ai: 'antigravity', slot: 'team:core/live-app' }
      }
    },
    { Authorization: `Bearer ${bobToken}` }
  );
  const contJson = await contRes.json();
  assert.equal(contJson.result.isError, false);
  assert.match(contJson.result.content[0].text, /v2-autosynced/);
});

test('RedisSlotStore supports team creation, join, membership isolation, and leave', async () => {
  const kv = new Map();
  const mockFetch = async (_url, init) => {
    const cmd = JSON.parse(init.body);
    const op = String(cmd[0] || '').toUpperCase();
    let result = null;
    if (op === 'GET') {
      result = kv.has(cmd[1]) ? kv.get(cmd[1]) : null;
    } else if (op === 'SET') {
      const hasNx = cmd.includes('NX');
      if (hasNx && kv.has(cmd[1])) {
        result = null;
      } else {
        kv.set(cmd[1], cmd[2]);
        result = 'OK';
      }
    } else if (op === 'DEL') {
      result = kv.delete(cmd[1]) ? 1 : 0;
    } else if (op === 'PING') {
      result = 'PONG';
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ result })
    };
  };

  const origFetch = global.fetch;
  global.fetch = mockFetch;
  try {
    const store = new RedisSlotStore({
      restUrl: 'https://mock-redis.local',
      restToken: 'mock-token',
      encryptionSecret: 'redis-team-secret'
    });

    const created = await store.createTeam('u1', { name: 'Platform', slug: 'platform' });
    assert.equal(created.slug, 'platform');
    assert.ok(created.inviteCode.startsWith('sct_'));

    const denied = await store.resolveTeamVault('u2', 'platform');
    assert.equal(denied.ok, false);
    assert.equal(denied.reason, 'forbidden');

    const joined = await store.joinTeam('u2', created.inviteCode);
    assert.equal(joined.slug, 'platform');
    assert.equal(joined.memberCount, 2);

    const allowed = await store.resolveTeamVault('u2', 'platform');
    assert.equal(allowed.ok, true);
    assert.equal(allowed.vaultId, `team:${created.teamId}`);

    const teams = await store.listUserTeams('u2');
    assert.equal(teams.length, 1);
    assert.equal(teams[0].slug, 'platform');
    assert.equal(teams[0].inviteCode, undefined); // only owner sees invite code

    const left = await store.leaveTeam('u2', 'platform');
    assert.equal(left.ok, true);
    assert.equal(left.deletedTeam, false);

    const deniedAgain = await store.resolveTeamVault('u2', 'platform');
    assert.equal(deniedAgain.ok, false);
    assert.equal(deniedAgain.reason, 'forbidden');
  } finally {
    global.fetch = origFetch;
  }
});
