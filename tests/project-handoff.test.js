const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../shared/handoff-core');
const { createSwitchConvoServer } = require('../server/server');
const { SlotStore, RedisSlotStore } = require('../server/store');
const { AuthManager } = require('../server/auth');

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

const SAMPLE_DIFF_WITH_SECRETS = [
  'diff --git a/.env b/.env',
  '--- a/.env',
  '+++ b/.env',
  '@@ -1 +1 @@',
  '-SECRET=old',
  '+SECRET=super-secret-env-value',
  'diff --git a/src/auth.js b/src/auth.js',
  '--- a/src/auth.js',
  '+++ b/src/auth.js',
  '@@ -1,2 +1,3 @@',
  ' export function verify() {',
  '+  const token = "sk-proj-abcdefghijklmnopqrstuvwxyz123456";',
  '   return true;',
  ' }'
].join('\n');

test('Secret redaction firewall scrubs secrets and strips sensitive paths while keeping .env.example', () => {
  assert.equal(Core.isSensitivePath('.env'), true);
  assert.equal(Core.isSensitivePath('.env.production'), true);
  assert.equal(Core.isSensitivePath('config/server.pem'), true);
  assert.equal(Core.isSensitivePath('node_modules/pkg/index.js'), true);
  assert.equal(Core.isSensitivePath('.env.example'), false);
  assert.equal(Core.isSensitivePath('src/auth.js'), false);

  const payload = Core.createHandoffPayload({
    source_ai: 'cursor',
    slot: 'sec-test',
    messages: [
      {
        role: 'user',
        content: 'My key is sk-ant-1234567890abcdefghijklmnop and token ghp_1234567890abcdefghijklmnopqrstuvwxyz'
      }
    ],
    workspace: {
      repo: { branch: 'feat/auth', base_commit: 'abc1234', workspace_name: 'brainer' },
      touched_files: [
        { path: '.env', status: 'modified' },
        { path: 'src/auth.js', status: 'modified', summary: 'Updated token check' }
      ],
      patch: {
        inline_diff: SAMPLE_DIFF_WITH_SECRETS,
        untracked_files: [
          { path: 'certs/private.key', content: 'secret key' },
          { path: '.env.example', content: 'API_KEY=replace-me' }
        ]
      }
    }
  });

  assert.doesNotMatch(payload.messages[0].content, /sk-ant-/);
  assert.doesNotMatch(payload.messages[0].content, /ghp_/);
  assert.match(payload.messages[0].content, /<REDACTED_ANTHROPIC_KEY_1>/);
  assert.match(payload.messages[0].content, /<REDACTED_GITHUB_TOKEN_1>/);

  assert.equal(payload.workspace.touchedFiles.length, 1);
  assert.equal(payload.workspace.touchedFiles[0].path, 'src/auth.js');
  assert.doesNotMatch(payload.workspace.patch.inlineDiff, /super-secret-env-value/);
  assert.doesNotMatch(payload.workspace.patch.inlineDiff, /sk-proj-/);
  assert.match(payload.workspace.patch.inlineDiff, /<REDACTED_OPENAI_KEY_1>/);
  assert.equal(payload.workspace.patch.untrackedFiles.length, 1);
  assert.equal(payload.workspace.patch.untrackedFiles[0].path, '.env.example');
  assert.ok(payload.security.redactedCount >= 3);
  assert.ok(payload.security.skippedSensitiveFiles.includes('.env'));
  assert.ok(payload.security.skippedSensitiveFiles.includes('certs/private.key'));
});

test('Mode B encrypted patch upload/download + workspace handoff + teammate burn-after-read share lifecycle', async () => {
  const store = new SlotStore({ encryptionSecret: 'test-master-secret-mode-b' });
  const auth = new AuthManager({ authSecret: 'test-auth-secret-mode-b', pin: '1234', store });
  const srv = await startServer({ store, auth });

  try {
    // Mint PATs for two separate users: Alice (owner) and Bob (teammate)
    const alicePat = auth.mintPersonalAccessToken({ pin: '1234', workspace: 'alice@acme.dev' }).body.access_token;
    const bobPat = auth.mintPersonalAccessToken({ pin: '1234', workspace: 'bob@acme.dev' }).body.access_token;
    const aliceHeaders = { Authorization: `Bearer ${alicePat}` };
    const bobHeaders = { Authorization: `Bearer ${bobPat}` };

    // 1. Alice pipes raw `git diff` directly to POST /api/patches (Mode B bypasses LLM context)
    const uploadRes = await fetch(
      `${srv.baseUrl}/api/patches?branch=feat%2Fmode-b&base_commit=deadbeef1234&workspace_name=switchconvo`,
      {
        method: 'POST',
        headers: { ...aliceHeaders, 'Content-Type': 'text/x-diff' },
        body: SAMPLE_DIFF_WITH_SECRETS
      }
    );
    assert.equal(uploadRes.status, 201);
    const uploaded = await uploadRes.json();
    assert.ok(uploaded.patch_id.startsWith('patch_'));
    assert.equal(uploaded.file_count, 1); // .env hunk stripped!
    assert.deepEqual(uploaded.skipped_sensitive_files, ['.env']);
    assert.equal(uploaded.redacted_count, 1);

    // 2. Bob CANNOT access Alice's private patch directly
    const bobDenied = await fetch(`${srv.baseUrl}/api/patches/${uploaded.patch_id}`, {
      headers: bobHeaders
    });
    assert.equal(bobDenied.status, 404);

    // 3. Alice can download her own patch as raw diff
    const aliceRaw = await fetch(`${srv.baseUrl}/api/patches/${uploaded.patch_id}?format=raw`, {
      headers: aliceHeaders
    });
    assert.equal(aliceRaw.status, 200);
    const rawDiffText = await aliceRaw.text();
    assert.match(rawDiffText, /diff --git a\/src\/auth\.js b\/src\/auth\.js/);
    assert.doesNotMatch(rawDiffText, /super-secret-env-value/);

    // 4. Alice grabs project conversation via MCP referencing patch_id
    const grabRes = await rpc(
      srv.baseUrl,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'grab_conversation',
          arguments: {
            source_ai: 'cursor',
            slot: 'auth-fix',
            title: 'Fix OAuth PKCE validation',
            messages: [
              { role: 'user', content: 'Fix the failing auth test' },
              { role: 'assistant', content: 'Updated src/auth.js; next step is running integration tests.' }
            ],
            workspace: {
              repo: {
                remote_url: 'https://github.com/acme/switchconvo.git',
                branch: 'feat/mode-b',
                base_commit: 'deadbeef1234',
                workspace_name: 'switchconvo'
              },
              touched_files: [{ path: 'src/auth.js', status: 'modified', summary: 'Added verify helper' }],
              task_plan: {
                done: ['Update src/auth.js'],
                in_progress: ['Verify unit tests'],
                next: ['Open PR']
              },
              diagnostics: {
                last_command: 'npm test',
                exit_code: 1,
                error_summary: 'AssertionError in auth.test.js'
              },
              patch: { patch_id: uploaded.patch_id }
            }
          }
        }
      },
      aliceHeaders
    );
    const grabJson = await grabRes.json();
    assert.equal(grabJson.result.isError, false);
    assert.equal(grabJson.result.structuredContent.workspace.hasPatch, true);
    assert.equal(grabJson.result.structuredContent.workspace.patchId, uploaded.patch_id);

    // 5. Alice creates a burn-after-read share code for Bob
    const shareRes = await rpc(
      srv.baseUrl,
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'share_conversation',
          arguments: { slot: 'auth-fix', ttl_minutes: 30, burn_after_read: true }
        }
      },
      aliceHeaders
    );
    const shareJson = await shareRes.json();
    assert.equal(shareJson.result.isError, false);
    const shareCode = shareJson.result.structuredContent.shareCode;
    assert.ok(shareCode.startsWith('sc_'));
    assert.equal(shareJson.result.structuredContent.hasPatch, true);

    // 6. Bob continues using `share:<code>` in his own CLI/IDE
    const bobContinueRes = await rpc(
      srv.baseUrl,
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'continue_conversation',
          arguments: { target_ai: 'antigravity', slot: `share:${shareCode}` }
        }
      },
      bobHeaders
    );
    const bobContinueJson = await bobContinueRes.json();
    assert.equal(bobContinueJson.result.isError, false);
    const resumePrompt = bobContinueJson.result.content[0].text;
    assert.match(resumePrompt, /BEGIN PROJECT WORKSPACE CONTEXT/);
    assert.match(resumePrompt, /SAFE RESUME PROTOCOL/);
    assert.match(resumePrompt, /deadbeef1234/);
    assert.match(resumePrompt, /\/api\/shares\/.*\/patch/);

    // 7. Bob downloads the bundled encrypted patch once (burn-after-read allows 1 context read + 1 patch read)
    const bobPatchRes = await fetch(`${srv.baseUrl}/api/shares/${encodeURIComponent(shareCode)}/patch?format=raw`, {
      headers: bobHeaders
    });
    assert.equal(bobPatchRes.status, 200);
    const bobPatchDiff = await bobPatchRes.text();
    assert.match(bobPatchDiff, /diff --git a\/src\/auth\.js/);

    // 8. Second attempt to read context OR patch is rejected (burned!)
    const bobRetryContext = await rpc(
      srv.baseUrl,
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'continue_conversation',
          arguments: { target_ai: 'antigravity', share_code: shareCode }
        }
      },
      bobHeaders
    );
    const bobRetryJson = await bobRetryContext.json();
    assert.equal(bobRetryJson.result.isError, true);

    const bobRetryPatch = await fetch(`${srv.baseUrl}/api/shares/${encodeURIComponent(shareCode)}/patch`, {
      headers: bobHeaders
    });
    assert.equal(bobRetryPatch.status, 404);

    // 9. Owner-only share revocation check
    const share2Res = await rpc(
      srv.baseUrl,
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'share_conversation',
          arguments: { slot: 'auth-fix', burn_after_read: false, max_reads: 5 }
        }
      },
      aliceHeaders
    );
    const share2Code = (await share2Res.json()).result.structuredContent.shareCode;

    // Bob cannot revoke Alice's share
    const bobRevoke = await rpc(
      srv.baseUrl,
      {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: { name: 'revoke_share', arguments: { share_code: share2Code } }
      },
      bobHeaders
    );
    assert.equal((await bobRevoke.json()).result.structuredContent.revoked, false);

    // Alice can revoke her own share
    const aliceRevoke = await rpc(
      srv.baseUrl,
      {
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/call',
        params: { name: 'revoke_share', arguments: { share_code: share2Code } }
      },
      aliceHeaders
    );
    assert.equal((await aliceRevoke.json()).result.structuredContent.revoked, true);
  } finally {
    await srv.close();
  }
});

test('RedisSlotStore encrypts patches and shares at rest and enforces atomic burn-after-read', async () => {
  const kv = new Map();
  const originalFetch = global.fetch;
  global.fetch = async (_url, opts) => {
    const cmd = JSON.parse(opts.body);
    const op = String(cmd[0]).toUpperCase();
    let result = null;
    if (op === 'GET') result = kv.has(cmd[1]) ? kv.get(cmd[1]) : null;
    else if (op === 'SET') {
      const isNx = cmd.includes('NX');
      if (isNx && kv.has(cmd[1])) {
        result = null;
      } else {
        kv.set(cmd[1], cmd[2]);
        result = 'OK';
      }
    } else if (op === 'DEL') {
      result = kv.delete(cmd[1]) ? 1 : 0;
    }
    return { ok: true, status: 200, json: async () => ({ result }) };
  };

  try {
    const redisStore = new RedisSlotStore({
      restUrl: 'https://mock-redis.local',
      restToken: 'tok',
      encryptionSecret: 'redis-secret-123'
    });

    const patchMeta = await redisStore.savePatch('userA', {
      diff: 'diff --git a/app.js b/app.js\n+console.log("hello");',
      branch: 'main',
      baseCommit: '1111aaa'
    });

    // Raw Redis value must be encrypted (no plaintext diff visible)
    const rawPatchVal = kv.get(`switchconvo:patch:userA:${patchMeta.patchId}`);
    assert.ok(rawPatchVal);
    assert.doesNotMatch(rawPatchVal, /console\.log/);

    const fetchedPatch = await redisStore.getPatch('userA', patchMeta.patchId);
    assert.match(fetchedPatch.diff, /console\.log/);
    assert.equal(await redisStore.getPatch('userB', patchMeta.patchId), null);

    const slotRec = await redisStore.saveSlot('userA', {
      source_ai: 'cursor',
      slot: 'proj1',
      messages: [{ role: 'user', content: 'Continue work' }],
      workspace: { patch: { patchId: patchMeta.patchId } }
    });

    const share = await redisStore.createShare('userA', slotRec, fetchedPatch, {
      ttlMinutes: 15,
      burnAfterRead: true
    });
    const rawShareVal = kv.get(`switchconvo:share:${share.shareId}`);
    assert.doesNotMatch(rawShareVal, /console\.log/);
    assert.doesNotMatch(rawShareVal, /Continue work/);

    const ctxRead = await redisStore.consumeShare(share.shareCode, { readType: 'context' });
    assert.equal(ctxRead.record.slot, 'proj1');
    const patchRead = await redisStore.consumeShare(share.shareCode, { readType: 'patch' });
    assert.match(patchRead.patch.diff, /console\.log/);

    // Burned after both context and patch were read
    assert.equal(kv.has(`switchconvo:share:${share.shareId}`), false);
    assert.equal(await redisStore.consumeShare(share.shareCode, { readType: 'context' }), null);
  } finally {
    global.fetch = originalFetch;
  }
});
