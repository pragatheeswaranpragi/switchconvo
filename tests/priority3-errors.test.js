const test = require('node:test');
const assert = require('node:assert/strict');
const { createSwitchConvoServer } = require('../server/server');
const { AuthManager } = require('../server/auth');
const { SlotStore, StorageError } = require('../server/store');

function stopServer(server) {
  return new Promise((resolve) => {
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close(resolve);
  });
}

test('OAuth routes return accurate 413, 400, and 503 status codes instead of collapsing to 400', async (t) => {
  const unavailableStore = {
    getDiagnostics: () => ({ backend: 'redis', persistent: true, encryptedAtRest: true }),
    ping: async () => {
      throw new StorageError('STORAGE_UNAVAILABLE', 'Redis down');
    },
    consumeOnce: async () => {
      throw new StorageError('STORAGE_UNAVAILABLE', 'Redis down');
    }
  };

  const auth = new AuthManager({ secret: 'p3-status-secret', store: unavailableStore });
  const server = createSwitchConvoServer({ auth, store: unavailableStore });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => stopServer(server));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // 1. Oversized payload on /oauth/register -> 413
  const bigBody = 'x'.repeat(2 * 1024 * 1024 + 64);
  const regBigRes = await fetch(`${baseUrl}/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bigBody
  });
  assert.equal(regBigRes.status, 413);
  assert.equal((await regBigRes.json()).error, 'payload_too_large');

  // 2. Non-object JSON body (null / array) on /oauth/token -> 400
  const nullJsonRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'null'
  });
  assert.equal(nullJsonRes.status, 400);

  const arrayJsonRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '[1,2,3]'
  });
  assert.equal(arrayJsonRes.status, 400);

  // 3. Transient StorageError during /oauth/token -> 503 (not 400)
  const issued = auth._issueAuthorizationRedirect({
    clientId: 'cid-1',
    redirectUri: 'https://claude.ai/api/mcp/auth_callback',
    state: 's1',
    scope: 'mcp:tools',
    codeChallenge: '',
    codeChallengeMethod: 'S256',
    resource: '',
    userId: 'acct_u1'
  });
  const tokenOutageRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: issued.code,
      client_id: 'cid-1',
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback'
    })
  });
  assert.equal(tokenOutageRes.status, 503);
  assert.equal((await tokenOutageRes.json()).error, 'temporarily_unavailable');

  // 4. /api/health returns 503 degraded when store.ping() fails
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 503);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, false);
  assert.equal(healthJson.status, 'degraded');
  assert.equal(healthJson.storage.reachable, false);
});

test('Health endpoint reports reachable storage when store.ping() succeeds', async (t) => {
  const server = createSwitchConvoServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => stopServer(server));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.storage.reachable, true);
});

test('SlotStore enforces global memory caps on users, onceKeys, and revokedJtis', async () => {
  const store = new SlotStore({ maxUsers: 2, maxOnceKeys: 2, maxRevokedJtis: 2 });

  store.saveSlot('u1', { sourcePlatform: 'claude', messages: [{ role: 'user', content: '1' }] });
  store.saveSlot('u2', { sourcePlatform: 'claude', messages: [{ role: 'user', content: '2' }] });
  store.saveSlot('u3', { sourcePlatform: 'claude', messages: [{ role: 'user', content: '3' }] });
  assert.equal(store.users.size, 2);
  assert.equal(store.users.has('u1'), false);
  assert.equal(store.users.has('u3'), true);

  await store.consumeOnce('k1', 60);
  await store.consumeOnce('k2', 60);
  await store.consumeOnce('k3', 60);
  assert.equal(store.onceKeys.size, 2);
  assert.equal(store.onceKeys.has('k1'), false);

  await store.revokeTokenId('j1', 60);
  await store.revokeTokenId('j2', 60);
  await store.revokeTokenId('j3', 60);
  assert.equal(store.revokedJtis.size, 2);
  assert.equal(store.revokedJtis.has('j1'), false);
});

test('AuthManager sanitizes proxy headers and rejects non-object signed token payloads', () => {
  const auth = new AuthManager({ secret: 'p3-proxy-secret' });

  // Malicious proto & host headers fall back safely
  const badUrl = auth.getBaseUrl({
    headers: {
      'x-forwarded-proto': 'javascript',
      'x-forwarded-host': 'evil.com/path@inject'
    }
  });
  assert.equal(badUrl, 'http://localhost:3847');

  // Valid forwarded headers work normally
  const goodUrl = auth.getBaseUrl({
    headers: {
      'x-forwarded-proto': 'https',
      'x-forwarded-host': 'mcp.switchconvo.app'
    }
  });
  assert.equal(goodUrl, 'https://mcp.switchconvo.app');

  // Non-object signed payloads (null / array) return null without throwing
  const nullToken = auth.signToken(null);
  const arrayToken = auth.signToken(['not', 'an', 'object']);
  assert.equal(auth.verifySignedToken(nullToken), null);
  assert.equal(auth.verifySignedToken(arrayToken), null);
});
