const crypto = require('crypto');

const HKDF_INFO = Buffer.from('switchconvo:slot-encryption:v1', 'utf8');
const HKDF_SALT = Buffer.from('switchconvo-hkdf-salt-v1', 'utf8');

function toBase64Url(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

function deriveUserKey(masterSecret, userId) {
  const secretBuf = Buffer.from(String(masterSecret || ''), 'utf8');
  const salt = Buffer.concat([HKDF_SALT, Buffer.from(`:${String(userId || 'default')}`, 'utf8')]);
  return Buffer.from(crypto.hkdfSync('sha256', secretBuf, salt, HKDF_INFO, 32));
}

function encryptForUser(masterSecret, userId, value) {
  if (!masterSecret) {
    throw new Error('Encryption secret is required');
  }
  const key = deriveUserKey(masterSecret, userId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(String(userId || 'default'), 'utf8'));

  const plaintext = Buffer.from(JSON.stringify(value), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    v: 1,
    alg: 'aes-256-gcm',
    iv: toBase64Url(iv),
    tag: toBase64Url(tag),
    ct: toBase64Url(ciphertext)
  };
}

function decryptForUser(masterSecret, userId, envelope) {
  if (!envelope || typeof envelope !== 'object') return null;
  if (envelope.v !== 1 || envelope.alg !== 'aes-256-gcm') {
    throw new Error('Unsupported encryption envelope');
  }
  if (!masterSecret) {
    throw new Error('Encryption secret is required');
  }

  const key = deriveUserKey(masterSecret, userId);
  const iv = fromBase64Url(envelope.iv);
  const tag = fromBase64Url(envelope.tag);
  const ct = fromBase64Url(envelope.ct);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(String(userId || 'default'), 'utf8'));
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(ct), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}

function isEncryptedEnvelope(obj) {
  return Boolean(
    obj &&
      typeof obj === 'object' &&
      obj.v === 1 &&
      obj.alg === 'aes-256-gcm' &&
      typeof obj.iv === 'string' &&
      typeof obj.tag === 'string' &&
      typeof obj.ct === 'string'
  );
}

module.exports = {
  deriveUserKey,
  encryptForUser,
  decryptForUser,
  isEncryptedEnvelope
};
