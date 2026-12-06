const crypto = require('crypto');
const zlib = require('zlib');

const HKDF_INFO = Buffer.from('switchconvo:slot-encryption:v1', 'utf8');
const HKDF_SALT = Buffer.from('switchconvo-hkdf-salt-v1', 'utf8');
const KEY_CACHE_MAX = 512;
const COMPRESS_THRESHOLD_BYTES = 512;

const derivedKeyCache = new Map();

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
  const secretStr = String(masterSecret || '');
  const uid = String(userId || 'default');
  const fingerprint = crypto.createHash('sha256').update(secretStr).digest('base64url').slice(0, 16);
  const cacheKey = `${fingerprint}:${uid}`;
  const cached = derivedKeyCache.get(cacheKey);
  if (cached) return cached;

  const secretBuf = Buffer.from(secretStr, 'utf8');
  const salt = Buffer.concat([HKDF_SALT, Buffer.from(`:${uid}`, 'utf8')]);
  const key = Buffer.from(crypto.hkdfSync('sha256', secretBuf, salt, HKDF_INFO, 32));
  if (derivedKeyCache.size >= KEY_CACHE_MAX) {
    derivedKeyCache.delete(derivedKeyCache.keys().next().value);
  }
  derivedKeyCache.set(cacheKey, key);
  return key;
}

function encryptForUser(masterSecret, userId, value) {
  if (!masterSecret) {
    throw new Error('Encryption secret is required');
  }
  const key = deriveUserKey(masterSecret, userId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(String(userId || 'default'), 'utf8'));

  const rawBuf = Buffer.from(JSON.stringify(value), 'utf8');
  let plaintext = rawBuf;
  let compressed = false;
  if (rawBuf.length >= COMPRESS_THRESHOLD_BYTES) {
    const deflated = zlib.deflateRawSync(rawBuf, { level: 6 });
    if (deflated.length < rawBuf.length) {
      plaintext = deflated;
      compressed = true;
    }
  }
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  const envelope = {
    v: 1,
    alg: 'aes-256-gcm',
    iv: toBase64Url(iv),
    tag: toBase64Url(tag),
    ct: toBase64Url(ciphertext)
  };
  if (compressed) envelope.z = 1;
  return envelope;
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
  const jsonBuf = envelope.z === 1 ? zlib.inflateRawSync(decrypted) : decrypted;
  return JSON.parse(jsonBuf.toString('utf8'));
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
