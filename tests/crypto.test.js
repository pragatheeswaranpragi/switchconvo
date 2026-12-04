const test = require('node:test');
const assert = require('node:assert/strict');
const { encryptForUser, decryptForUser, isEncryptedEnvelope } = require('../server/crypto');

test('encryptForUser and decryptForUser round-trip JSON payloads', () => {
  const secret = 'master-secret-for-test-only';
  const payload = { slot: 'latest', messages: [{ role: 'user', content: 'Secret API discussion' }] };

  const envelope = encryptForUser(secret, 'g_user_a', payload);
  assert.equal(isEncryptedEnvelope(envelope), true);
  assert.equal(JSON.stringify(envelope).includes('Secret API discussion'), false);

  const decrypted = decryptForUser(secret, 'g_user_a', envelope);
  assert.deepEqual(decrypted, payload);
});

test('per-user key isolation prevents another user from decrypting ciphertext', () => {
  const secret = 'master-secret-for-test-only';
  const envelope = encryptForUser(secret, 'g_user_a', { secret: 'only for A' });

  assert.throws(() => {
    decryptForUser(secret, 'g_user_b', envelope);
  });
});

test('tampering with ciphertext fails GCM authentication tag check', () => {
  const secret = 'master-secret-for-test-only';
  const envelope = encryptForUser(secret, 'g_user_a', { msg: 'intact' });
  const tampered = { ...envelope, ct: envelope.ct.slice(0, -2) + 'AA' };

  assert.throws(() => {
    decryptForUser(secret, 'g_user_a', tampered);
  });
});
