const test = require('node:test');
const assert = require('node:assert/strict');
const { createSwitchConvoServer } = require('../server/server');
const { AuthManager } = require('../server/auth');
const { SlotStore } = require('../server/store');

const TEST_AUTH_SECRET = 'mcp-full-e2e-test-secret';
const TEST_ENC_SECRET = 'mcp-full-e2e-enc-secret';
const TEST_PIN = '4242';

function startFullTestServer(options = {}) {
  const store = options.store || new SlotStore({ encryptionSecret: TEST_ENC_SECRET });
  const auth =
    options.auth ||
    new AuthManager({
      secret: TEST_AUTH_SECRET,
      pin: TEST_PIN,
      store
    });

  return new Promise((resolve) => {
    const server = createSwitchConvoServer({ store, auth });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        store,
        auth,
        baseUrl: `http://127.0.0.1:${addr.port}`
      });
    });
  });
}

function stopServer(server) {
  return new Promise((resolve) => {
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close(resolve);
  });
}

async function rpc(baseUrl, body, headers = {}) {
  return fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...headers
    },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

async function mintPat(baseUrl, workspace) {
  const res = await fetch(`${baseUrl}/oauth/personal-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: TEST_PIN, workspace })
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.ok(json.access_token);
  return { Authorization: `Bearer ${json.access_token}` };
}

test('MCP transport compliance: auth challenge, HTTP methods, parse errors, version negotiation, and logo asset', async (t) => {
  const { server, baseUrl } = await startFullTestServer();
  t.after(() => stopServer(server));

  // 1. Unauthenticated POST /mcp returns 401 with RFC 9728 WWW-Authenticate
  const unauthRes = await rpc(baseUrl, { jsonrpc: '2.0', id: 1, method: 'ping' });
  assert.equal(unauthRes.status, 401);
  const wwwAuth = unauthRes.headers.get('www-authenticate') || '';
  assert.match(wwwAuth, /Bearer/i);
  assert.match(wwwAuth, /resource_metadata=/i);
  assert.match(wwwAuth, /\.well-known\/oauth-protected-resource/i);

  const authHeaders = await mintPat(baseUrl, 'protocol-tester@acme.dev');

  // 2. GET /mcp returns 405 Method Not Allowed with Allow header
  const getRes = await fetch(`${baseUrl}/mcp`, { method: 'GET', headers: authHeaders });
  assert.equal(getRes.status, 405);
  assert.match(getRes.headers.get('allow') || '', /POST/);
  assert.match(getRes.headers.get('allow') || '', /DELETE/);

  // 3. PUT /mcp returns 405 Method Not Allowed
  const putRes = await fetch(`${baseUrl}/mcp`, { method: 'PUT', headers: authHeaders });
  assert.equal(putRes.status, 405);

  // 4. DELETE /mcp without Mcp-Session-Id returns 400
  const delNoSess = await fetch(`${baseUrl}/mcp`, { method: 'DELETE', headers: authHeaders });
  assert.equal(delNoSess.status, 400);

  // 5. Malformed JSON returns 400 with JSON-RPC -32700 Parse error
  const badJsonRes = await rpc(baseUrl, '{not-valid-json', authHeaders);
  assert.equal(badJsonRes.status, 400);
  const badJson = await badJsonRes.json();
  assert.equal(badJson.error.code, -32700);

  // 6. Empty batch returns 400 with -32600
  const emptyBatchRes = await rpc(baseUrl, [], authHeaders);
  assert.equal(emptyBatchRes.status, 400);
  const emptyBatchJson = await emptyBatchRes.json();
  assert.equal(emptyBatchJson.error.code, -32600);

  // 7. Invalid JSON-RPC structure returns -32600
  const invalidReqRes = await rpc(baseUrl, { jsonrpc: '1.0', id: 2, method: 'ping' }, authHeaders);
  assert.equal(invalidReqRes.status, 200);
  const invalidReqJson = await invalidReqRes.json();
  assert.equal(invalidReqJson.error.code, -32600);

  // 8. Protocol version negotiation: supported versions + fallback to 2025-06-18
  for (const [requested, expected] of [
    ['2025-06-18', '2025-06-18'],
    ['2025-03-26', '2025-03-26'],
    ['2024-11-05', '2024-11-05'],
    ['1999-01-01', '2025-06-18']
  ]) {
    const initRes = await rpc(
      baseUrl,
      {
        jsonrpc: '2.0',
        id: `init-${requested}`,
        method: 'initialize',
        params: { protocolVersion: requested, clientInfo: { name: 'test-client', version: '1.0' } }
      },
      authHeaders
    );
    assert.equal(initRes.status, 200);
    assert.equal(initRes.headers.get('mcp-protocol-version'), expected);
    const initJson = await initRes.json();
    assert.equal(initJson.result.protocolVersion, expected);
    assert.equal(initJson.result.serverInfo.name, 'switchconvo-mcp');
    assert.ok(Array.isArray(initJson.result.serverInfo.icons));
    assert.equal(initJson.result.serverInfo.icons[0].src, `${baseUrl}/switchconvo-logo.jpg`);
  }

  // 9. Verify the advertised icon URL actually serves 200 image/jpeg
  const logoRes = await fetch(`${baseUrl}/switchconvo-logo.jpg`);
  assert.equal(logoRes.status, 200);
  assert.match(logoRes.headers.get('content-type') || '', /image\/jpeg/);
  const logoBytes = await logoRes.arrayBuffer();
  assert.ok(logoBytes.byteLength > 100);

  // 10. ping & unknown method & unknown tool
  const pingJson = await (await rpc(baseUrl, { jsonrpc: '2.0', id: 10, method: 'ping' }, authHeaders)).json();
  assert.deepEqual(pingJson.result, {});

  const unknownMethodJson = await (
    await rpc(baseUrl, { jsonrpc: '2.0', id: 11, method: 'nonexistent/method' }, authHeaders)
  ).json();
  assert.equal(unknownMethodJson.error.code, -32601);

  const unknownToolJson = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'does_not_exist', arguments: {} } },
      authHeaders
    )
  ).json();
  assert.equal(unknownToolJson.error.code, -32601);
});

test('MCP prompts: all 6 prompts return valid instructions with defaults and custom arguments, and reject invalid prompts', async (t) => {
  const { server, baseUrl } = await startFullTestServer();
  t.after(() => stopServer(server));

  const authHeaders = await mintPat(baseUrl, 'prompt-tester@acme.dev');

  const listJson = await (await rpc(baseUrl, { jsonrpc: '2.0', id: 1, method: 'prompts/list' }, authHeaders)).json();
  assert.equal(listJson.result.prompts.length, 6);

  const promptCases = [
    { name: 'grab', args: { slot: 'backend-api' }, expect: /grab_conversation.*backend-api/i },
    { name: 'continue', args: { slot: 'backend-api' }, expect: /continue_conversation.*backend-api/i },
    { name: 'search', args: { query: 'oauth pkce' }, expect: /search_conversations.*oauth pkce/i },
    { name: 'grab-project', args: { slot: 'feat-x' }, expect: /grab_conversation.*feat-x/i },
    { name: 'continue-project', args: { slot: 'share:sc_123_abc' }, expect: /SAFE RESUME PROTOCOL/i },
    { name: 'share', args: { slot: 'feat-x' }, expect: /share_conversation.*feat-x/i }
  ];

  for (let i = 0; i < promptCases.length; i++) {
    const tc = promptCases[i];
    const res = await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 100 + i, method: 'prompts/get', params: { name: tc.name, arguments: tc.args } },
      authHeaders
    );
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.ok(json.result.description);
    assert.equal(json.result.messages.length, 1);
    assert.equal(json.result.messages[0].role, 'user');
    assert.match(json.result.messages[0].content.text, tc.expect);
  }

  // Unknown prompt -> -32602
  const badPrompt = await (
    await rpc(baseUrl, { jsonrpc: '2.0', id: 200, method: 'prompts/get', params: { name: 'unknown_prompt' } }, authHeaders)
  ).json();
  assert.equal(badPrompt.error.code, -32602);
});

test('MCP resources & multi-user isolation: switchconvo:// and brainer:// URIs, missing slots, and strict vault separation', async (t) => {
  const { server, baseUrl } = await startFullTestServer();
  t.after(() => stopServer(server));

  const aliceHeaders = await mintPat(baseUrl, 'alice@isolation.dev');
  const bobHeaders = await mintPat(baseUrl, 'bob@isolation.dev');

  // Alice grabs two slots
  await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'grab_conversation',
        arguments: {
          source_ai: 'claude',
          slot: 'alice-secret',
          title: 'Alice Architecture',
          messages: [{ role: 'user', content: 'Alice private architecture notes' }]
        }
      }
    },
    aliceHeaders
  );
  await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'grab_conversation',
        arguments: {
          source_ai: 'gemini',
          slot: 'alice-second',
          title: 'Alice Second Chat',
          messages: [{ role: 'user', content: 'Second private note' }]
        }
      }
    },
    aliceHeaders
  );

  // Alice can read via switchconvo:// and legacy brainer:// URIs
  const res1 = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'switchconvo://slots/alice-secret' } },
      aliceHeaders
    )
  ).json();
  assert.match(res1.result.contents[0].text, /Alice private architecture notes/);

  const resLegacy = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 4, method: 'resources/read', params: { uri: 'brainer://slots/alice-secret' } },
      aliceHeaders
    )
  ).json();
  assert.match(resLegacy.result.contents[0].text, /Alice private architecture notes/);

  // Bob sees 0 resources, 0 slots, and gets -32002 when trying to read Alice's slot
  const bobResList = await (
    await rpc(baseUrl, { jsonrpc: '2.0', id: 5, method: 'resources/list' }, bobHeaders)
  ).json();
  assert.equal(bobResList.result.resources.length, 0);

  const bobListTool = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'list_grabbed_conversations', arguments: {} } },
      bobHeaders
    )
  ).json();
  assert.equal(bobListTool.result.structuredContent.slots.length, 0);

  const bobReadAlice = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 7, method: 'resources/read', params: { uri: 'switchconvo://slots/alice-secret' } },
      bobHeaders
    )
  ).json();
  assert.equal(bobReadAlice.error.code, -32002);

  // Invalid URI scheme -> -32602
  const badUri = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 8, method: 'resources/read', params: { uri: 'http://evil.com/slots/alice-secret' } },
      aliceHeaders
    )
  ).json();
  assert.equal(badUri.error.code, -32602);

  // Alice drops all slots at once
  const dropAll = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'drop_conversation', arguments: { slot: 'all' } } },
      aliceHeaders
    )
  ).json();
  assert.equal(dropAll.result.structuredContent.dropped, 2);

  const aliceAfterDrop = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'list_grabbed_conversations', arguments: {} } },
      aliceHeaders
    )
  ).json();
  assert.equal(aliceAfterDrop.result.structuredContent.slots.length, 0);
});

test('MCP batch execution: sequential writes, mixed notifications, all-notifications 202, and burn-after-read share serialization', async (t) => {
  const { server, baseUrl } = await startFullTestServer();
  t.after(() => stopServer(server));

  const authHeaders = await mintPat(baseUrl, 'batch-tester@acme.dev');

  // 1. All-notifications batch returns 202 with empty body
  const allNotifRes = await rpc(
    baseUrl,
    [
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 99 } }
    ],
    authHeaders
  );
  assert.equal(allNotifRes.status, 202);
  assert.equal(await allNotifRes.text(), '');

  // 2. Sequential write batch: grab -> continue -> list (with an interleaved notification)
  const seqBatchRes = await rpc(
    baseUrl,
    [
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'grab_conversation',
          arguments: {
            source_ai: 'claude',
            slot: 'batch-slot',
            messages: [{ role: 'user', content: 'Created inside batch' }]
          }
        }
      },
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'continue_conversation',
          arguments: { target_ai: 'gemini', slot: 'batch-slot' }
        }
      },
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'list_grabbed_conversations', arguments: {} }
      }
    ],
    authHeaders
  );
  assert.equal(seqBatchRes.status, 200);
  const seqBatch = await seqBatchRes.json();
  assert.equal(seqBatch.length, 3); // notification omitted
  assert.equal(seqBatch[0].id, 1);
  assert.equal(seqBatch[0].result.isError, false);
  assert.equal(seqBatch[1].id, 2);
  assert.match(seqBatch[1].result.content[0].text, /Created inside batch/);
  assert.equal(seqBatch[2].id, 3);
  assert.equal(seqBatch[2].result.structuredContent.slots.length, 1);

  // 3. Burn-after-read share consumed via camelCase shareCode in a batch must NOT run in parallel
  const shareRes = await (
    await rpc(
      baseUrl,
      {
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'share_conversation', arguments: { slot: 'batch-slot', burn_after_read: true } }
      },
      authHeaders
    )
  ).json();
  const shareCode = shareRes.result.structuredContent.shareCode;

  const burnBatchRes = await rpc(
    baseUrl,
    [
      {
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'continue_conversation', arguments: { target_ai: 'cursor', shareCode } }
      },
      {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: { name: 'continue_conversation', arguments: { target_ai: 'cursor', slot: shareCode } }
      }
    ],
    authHeaders
  );
  const burnBatch = await burnBatchRes.json();
  assert.equal(burnBatch.length, 2);
  assert.equal(burnBatch[0].result.isError, false);
  assert.equal(burnBatch[1].result.isError, true);
});

test('MCP tool edge cases: empty grab, missing patch_id, redact_secrets toggle, multi-read share, and include_patch=false', async (t) => {
  const { server, baseUrl } = await startFullTestServer();
  t.after(() => stopServer(server));

  const authHeaders = await mintPat(baseUrl, 'edge-tester@acme.dev');

  // 1. Empty grab rejected
  const emptyGrab = await (
    await rpc(
      baseUrl,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'grab_conversation', arguments: { source_ai: 'claude', messages: [] } }
      },
      authHeaders
    )
  ).json();
  assert.equal(emptyGrab.result.isError, true);

  // 2. Non-existent patch_id rejected
  const badPatchGrab = await (
    await rpc(
      baseUrl,
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'grab_conversation',
          arguments: {
            source_ai: 'cursor',
            messages: [{ role: 'user', content: 'Attach missing patch' }],
            workspace: { patch: { patch_id: 'patch_nonexistent123' } }
          }
        }
      },
      authHeaders
    )
  ).json();
  assert.equal(badPatchGrab.result.isError, true);
  assert.match(badPatchGrab.result.content[0].text, /not found or expired/i);

  // 3. Continue when no slots exist returns helpful guidance (not an error)
  const noSlotCont = await (
    await rpc(
      baseUrl,
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'continue_conversation', arguments: { target_ai: 'gemini' } }
      },
      authHeaders
    )
  ).json();
  assert.equal(noSlotCont.result.isError, false);
  assert.match(noSlotCont.result.content[0].text, /No grabbed conversation found/i);

  // 4. redact_secrets: false preserves literal key when explicitly disabled
  await rpc(
    baseUrl,
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'grab_conversation',
        arguments: {
          source_ai: 'claude',
          slot: 'no-redact',
          redact_secrets: false,
          messages: [{ role: 'user', content: 'Test fixture key sk-ant-1234567890abcdefghijklmnop' }],
          workspace: {
            repo: { branch: 'main', base_commit: 'aaa1111' },
            patch: { inline_diff: 'diff --git a/a.js b/a.js\n+const x = 1;' }
          }
        }
      }
    },
    authHeaders
  );

  // include_patch: false omits the inline diff section
  const noPatchCont = await (
    await rpc(
      baseUrl,
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'continue_conversation',
          arguments: { target_ai: 'gemini', slot: 'no-redact', include_patch: false }
        }
      },
      authHeaders
    )
  ).json();
  assert.match(noPatchCont.result.content[0].text, /sk-ant-1234567890abcdefghijklmnop/);
  assert.doesNotMatch(noPatchCont.result.content[0].text, /const x = 1;/);

  // 5. Multi-read share (burn_after_read: false, max_reads: 2) allows 2 reads then expires
  const multiShare = await (
    await rpc(
      baseUrl,
      {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: {
          name: 'share_conversation',
          arguments: { slot: 'no-redact', burn_after_read: false, max_reads: 2 }
        }
      },
      authHeaders
    )
  ).json();
  const code = multiShare.result.structuredContent.shareCode;

  const read1 = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'continue_conversation', arguments: { target_ai: 'claude', share_code: code } } },
      authHeaders
    )
  ).json();
  assert.equal(read1.result.isError, false);
  assert.equal(read1.result.structuredContent.share.remainingReads, 1);

  const read2 = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'continue_conversation', arguments: { target_ai: 'claude', share_code: code } } },
      authHeaders
    )
  ).json();
  assert.equal(read2.result.isError, false);
  assert.equal(read2.result.structuredContent.share.remainingReads, 0);

  const read3 = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'continue_conversation', arguments: { target_ai: 'claude', share_code: code } } },
      authHeaders
    )
  ).json();
  assert.equal(read3.result.isError, true);

  // 6. revoke_share with missing share_code returns isError: true
  const badRevoke = await (
    await rpc(
      baseUrl,
      { jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'revoke_share', arguments: {} } },
      authHeaders
    )
  ).json();
  assert.equal(badRevoke.result.isError, true);
});
