const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const Core = require('../shared/handoff-core');

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MIN_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_MAX_SLOTS_PER_USER = 50;
const KEY_CACHE_MAX = 512;
const COMPRESS_THRESHOLD_BYTES = 512;
const GLOBAL_PRUNE_INTERVAL_MS = 30_000;
const REDIS_TIMEOUT_MS = 8_000;

const derivedKeyCache = new Map();

function deriveUserCipherKey(masterSecret, userId, legacy = false) {
  const secretStr = String(masterSecret);
  const uid = String(userId || 'default');
  const secretFingerprint = crypto.createHash('sha256').update(secretStr).digest('base64url').slice(0, 16);
  const cacheKey = `${secretFingerprint}:${legacy ? '1' : '0'}:${uid}`;
  const cached = derivedKeyCache.get(cacheKey);
  if (cached) return cached;

  const key = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(secretStr, 'utf8'),
      Buffer.from(legacy ? 'brainer-storage-salt-v2' : 'switchconvo-storage-salt-v2', 'utf8'),
      Buffer.from(`${legacy ? 'brainer' : 'switchconvo'}:slot:${uid}`, 'utf8'),
      32
    )
  );
  if (derivedKeyCache.size >= KEY_CACHE_MAX) {
    const oldestKey = derivedKeyCache.keys().next().value;
    derivedKeyCache.delete(oldestKey);
  }
  derivedKeyCache.set(cacheKey, key);
  return key;
}

function encryptBucketPayload(bucketObj, masterSecret, userId) {
  if (!masterSecret) return bucketObj;
  const key = deriveUserCipherKey(masterSecret, userId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const rawBuf = Buffer.from(JSON.stringify(bucketObj), 'utf8');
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
    __enc: 'aes-256-gcm-v1',
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
    data: ciphertext.toString('base64url')
  };
  if (compressed) envelope.z = 1;
  return envelope;
}

function decryptBucketPayload(storedObj, masterSecret, userId) {
  if (!storedObj || typeof storedObj !== 'object') return null;
  if (storedObj.__enc !== 'aes-256-gcm-v1') {
    // Backward-compatible plaintext bucket
    return storedObj;
  }
  if (!masterSecret) return null;
  const isCompressed = storedObj.z === 1;
  const tryDecrypt = (legacy) => {
    const key = deriveUserCipherKey(masterSecret, userId, legacy);
    const iv = Buffer.from(String(storedObj.iv || ''), 'base64url');
    const tag = Buffer.from(String(storedObj.tag || ''), 'base64url');
    const ciphertext = Buffer.from(String(storedObj.data || ''), 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const jsonBuf = isCompressed ? zlib.inflateRawSync(decrypted) : decrypted;
    return JSON.parse(jsonBuf.toString('utf8'));
  };
  try {
    return tryDecrypt(false);
  } catch (_err) {
    try {
      return tryDecrypt(true);
    } catch (_legacyErr) {
      return null;
    }
  }
}

function resolveTtlMs(customTtlHours, defaultTtlMs) {
  if (customTtlHours === undefined || customTtlHours === null || customTtlHours === '') {
    return defaultTtlMs;
  }
  const hours = Number(customTtlHours);
  if (!Number.isFinite(hours) || hours <= 0) return defaultTtlMs;
  const ms = Math.round(hours * 60 * 60 * 1000);
  return Math.min(MAX_TTL_MS, Math.max(MIN_TTL_MS, ms));
}

class SlotStore {
  constructor(options = {}) {
    if (options.filePath === undefined) {
      this.filePath = process.env.VERCEL
        ? path.join(os.tmpdir(), 'switchconvo-slots.json')
        : path.join(__dirname, '..', 'data', 'slots.json');
    } else {
      this.filePath = options.filePath;
    }
    const envTtlMs = resolveTtlMs(process.env.SWITCHCONVO_TTL_HOURS, DEFAULT_TTL_MS);
    this.ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : envTtlMs;
    this.maxSlotsPerUser =
      Number(options.maxSlotsPerUser) > 0 ? Number(options.maxSlotsPerUser) : DEFAULT_MAX_SLOTS_PER_USER;
    this.encryptionSecret =
      options.encryptionSecret !== undefined
        ? String(options.encryptionSecret || '')
        : String(
            process.env.SWITCHCONVO_ENCRYPTION_KEY ||
              process.env.SWITCHCONVO_AUTH_SECRET ||
              process.env.BRAINER_ENCRYPTION_KEY ||
              process.env.BRAINER_AUTH_SECRET ||
              ''
          );

    this.users = new Map(); // userId -> { lastSlot: string|null, slots: Map<string, record> }
    this.onceKeys = new Map(); // key -> expiresAtMs
    this.revokedJtis = new Map(); // jti -> expiresAtMs
    this._dirEnsured = false;
    this._lastGlobalPruneMs = 0;
    this._load();
  }

  getDiagnostics() {
    const isTmp = Boolean(this.filePath && this.filePath.startsWith(os.tmpdir()));
    return {
      backend: !this.filePath ? 'memory' : isTmp ? 'ephemeral-tmp' : 'local-file',
      persistent: Boolean(this.filePath && !isTmp && !process.env.VERCEL),
      encryptedAtRest: Boolean(this.encryptionSecret)
    };
  }

  _load() {
    if (!this.filePath) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (!raw || typeof raw !== 'object' || !raw.users) return;
      for (const [userId, rawUserData] of Object.entries(raw.users)) {
        const userData = decryptBucketPayload(rawUserData, this.encryptionSecret, userId);
        if (!userData || typeof userData !== 'object') continue;
        const slotMap = new Map();
        if (userData.slots && typeof userData.slots === 'object') {
          for (const [slotName, rec] of Object.entries(userData.slots)) {
            slotMap.set(slotName, rec);
          }
        }
        this.users.set(userId, {
          lastSlot: userData.lastSlot || null,
          slots: slotMap
        });
      }
      this.pruneExpired();
    } catch (_err) {
      this.users.clear();
    }
  }

  _persist() {
    if (!this.filePath) return;
    if (!this._dirEnsured) {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      this._dirEnsured = true;
    }
    const serialized = { version: 2, users: {} };
    for (const [userId, bucket] of this.users.entries()) {
      const slotsObj = {};
      for (const [slotName, rec] of bucket.slots.entries()) {
        slotsObj[slotName] = rec;
      }
      const plainBucket = {
        lastSlot: bucket.lastSlot,
        slots: slotsObj
      };
      serialized.users[userId] = encryptBucketPayload(plainBucket, this.encryptionSecret, userId);
    }
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(serialized), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  _pruneUserBucket(userId, now = Date.now()) {
    const uid = String(userId || 'default');
    const bucket = this.users.get(uid);
    if (!bucket) return false;
    let changed = false;
    for (const [slotName, rec] of bucket.slots.entries()) {
      if (rec.expiresAtMs && rec.expiresAtMs <= now) {
        bucket.slots.delete(slotName);
        if (bucket.lastSlot === slotName) bucket.lastSlot = null;
        changed = true;
      }
    }
    if (bucket.slots.size === 0) {
      this.users.delete(uid);
      changed = true;
    }
    return changed;
  }

  _maybeGlobalPrune(now = Date.now()) {
    if (now - this._lastGlobalPruneMs >= GLOBAL_PRUNE_INTERVAL_MS) {
      this.pruneExpired(now);
    }
  }

  _getBucket(userId) {
    const uid = String(userId || 'default');
    let bucket = this.users.get(uid);
    if (!bucket) {
      bucket = { lastSlot: null, slots: new Map() };
      this.users.set(uid, bucket);
    }
    return bucket;
  }

  _enforceQuota(bucket) {
    while (bucket.slots.size > this.maxSlotsPerUser) {
      let oldestKey = null;
      let oldestTime = Infinity;
      for (const [slotName, rec] of bucket.slots.entries()) {
        const ts = rec.updatedAtMs || 0;
        if (ts < oldestTime) {
          oldestTime = ts;
          oldestKey = slotName;
        }
      }
      if (!oldestKey) break;
      bucket.slots.delete(oldestKey);
      if (bucket.lastSlot === oldestKey) bucket.lastSlot = null;
    }
  }

  pruneExpired(now = Date.now()) {
    this._lastGlobalPruneMs = now;
    let changed = false;
    for (const [userId, bucket] of this.users.entries()) {
      for (const [slotName, rec] of bucket.slots.entries()) {
        if (rec.expiresAtMs && rec.expiresAtMs <= now) {
          bucket.slots.delete(slotName);
          if (bucket.lastSlot === slotName) bucket.lastSlot = null;
          changed = true;
        }
      }
      if (bucket.slots.size === 0) {
        this.users.delete(userId);
        changed = true;
      }
    }
    for (const [k, exp] of this.onceKeys.entries()) {
      if (exp <= now) this.onceKeys.delete(k);
    }
    for (const [jti, exp] of this.revokedJtis.entries()) {
      if (exp <= now) this.revokedJtis.delete(jti);
    }
    if (changed) this._persist();
  }

  saveSlot(userId, input, saveOptions = {}) {
    const now = Date.now();
    this._pruneUserBucket(userId, now);
    this._maybeGlobalPrune(now);
    const bucket = this._getBucket(userId);
    const targetSlot = Core.sanitizeSlotName(input && input.slot);
    const mode = String(saveOptions.mode || (input && input.mode) || 'overwrite').toLowerCase();
    const existing = mode === 'append' ? bucket.slots.get(targetSlot) : null;

    const payload = existing
      ? Core.mergeHandoffPayload(existing, input)
      : Core.createHandoffPayload(input);

    const ttlMs = resolveTtlMs(
      saveOptions.ttlHours !== undefined ? saveOptions.ttlHours : (input && input.ttlHours),
      this.ttlMs
    );
    const record = {
      ...payload,
      updatedAtMs: now,
      expiresAtMs: now + ttlMs
    };

    bucket.slots.set(record.slot, record);
    bucket.lastSlot = record.slot;
    this._enforceQuota(bucket);
    this._persist();
    return record;
  }

  getSlot(userId, requestedSlot) {
    const now = Date.now();
    if (this._pruneUserBucket(userId, now)) this._persist();
    this._maybeGlobalPrune(now);
    const bucket = this.users.get(String(userId || 'default'));
    if (!bucket || bucket.slots.size === 0) return null;

    if (requestedSlot && String(requestedSlot).trim().toLowerCase() !== Core.DEFAULT_SLOT) {
      const target = Core.sanitizeSlotName(requestedSlot);
      return bucket.slots.get(target) || null;
    }

    if (bucket.lastSlot && bucket.slots.has(bucket.lastSlot)) {
      return bucket.slots.get(bucket.lastSlot);
    }
    if (bucket.slots.has(Core.DEFAULT_SLOT)) {
      return bucket.slots.get(Core.DEFAULT_SLOT);
    }

    let newest = null;
    for (const rec of bucket.slots.values()) {
      if (!newest || rec.updatedAtMs > newest.updatedAtMs) {
        newest = rec;
      }
    }
    return newest;
  }

  getAndConsumeSlot(userId, requestedSlot) {
    const rec = this.getSlot(userId, requestedSlot);
    if (!rec) return null;
    this.dropSlot(userId, rec.slot);
    return rec;
  }

  listSlots(userId) {
    const now = Date.now();
    if (this._pruneUserBucket(userId, now)) this._persist();
    this._maybeGlobalPrune(now);
    const bucket = this.users.get(String(userId || 'default'));
    if (!bucket) return [];
    return Array.from(bucket.slots.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  searchSlots(userId, { query = '', tag = '', limit = 10 } = {}) {
    const all = this.listSlots(userId);
    const max = Math.min(50, Math.max(1, Number(limit) || 10));
    return all.filter((rec) => Core.matchesSearchQuery(rec, query, tag)).slice(0, max);
  }

  dropSlot(userId, requestedSlot) {
    const now = Date.now();
    const pruned = this._pruneUserBucket(userId, now);
    this._maybeGlobalPrune(now);
    const uid = String(userId || 'default');
    const bucket = this.users.get(uid);
    if (!bucket) {
      if (pruned) this._persist();
      return { dropped: 0 };
    }

    const raw = String(requestedSlot || '').trim().toLowerCase();
    if (raw === 'all' || raw === '*') {
      const count = bucket.slots.size;
      bucket.slots.clear();
      bucket.lastSlot = null;
      this.users.delete(uid);
      this._persist();
      return { dropped: count, slot: 'all' };
    }

    const target = raw
      ? Core.sanitizeSlotName(raw)
      : bucket.lastSlot || Core.DEFAULT_SLOT;

    const existed = bucket.slots.delete(target);
    if (bucket.lastSlot === target) {
      const remaining = Array.from(bucket.slots.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      bucket.lastSlot = remaining[0] ? remaining[0].slot : null;
    }
    if (bucket.slots.size === 0) {
      this.users.delete(uid);
    }
    if (existed || pruned) this._persist();
    return { dropped: existed ? 1 : 0, slot: target };
  }

  async consumeOnce(key, ttlSec = 300) {
    const now = Date.now();
    const existingExp = this.onceKeys.get(key);
    if (existingExp && existingExp > now) {
      return false;
    }
    this.onceKeys.set(key, now + Math.max(1, Number(ttlSec) || 300) * 1000);
    return true;
  }

  async revokeTokenId(jti, ttlSec = 30 * 24 * 3600) {
    if (!jti) return;
    const now = Date.now();
    this.revokedJtis.set(String(jti), now + Math.max(60, Number(ttlSec) || 3600) * 1000);
  }

  async isTokenRevoked(jti) {
    if (!jti) return false;
    const exp = this.revokedJtis.get(String(jti));
    if (!exp) return false;
    if (exp <= Date.now()) {
      this.revokedJtis.delete(String(jti));
      return false;
    }
    return true;
  }
}

/**
 * Serverless-safe persistent store backed by Upstash Redis / Vercel KV REST API.
 * Uses native fetch (Node 18+) with AES-256-GCM encryption at rest and zero external dependencies.
 */
class RedisSlotStore {
  constructor(options = {}) {
    this.restUrl = (
      options.restUrl ||
      process.env.KV_REST_API_URL ||
      process.env.UPSTASH_REDIS_REST_URL ||
      ''
    ).replace(/\/+$/, '');
    this.restToken =
      options.restToken ||
      process.env.KV_REST_API_TOKEN ||
      process.env.UPSTASH_REDIS_REST_TOKEN ||
      '';
    const envTtlMs = resolveTtlMs(process.env.SWITCHCONVO_TTL_HOURS, DEFAULT_TTL_MS);
    this.ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : envTtlMs;
    this.maxSlotsPerUser =
      Number(options.maxSlotsPerUser) > 0 ? Number(options.maxSlotsPerUser) : DEFAULT_MAX_SLOTS_PER_USER;
    this.encryptionSecret =
      options.encryptionSecret !== undefined
        ? String(options.encryptionSecret || '')
        : String(
            process.env.SWITCHCONVO_ENCRYPTION_KEY ||
              process.env.SWITCHCONVO_AUTH_SECRET ||
              process.env.BRAINER_ENCRYPTION_KEY ||
              process.env.BRAINER_AUTH_SECRET ||
              ''
          );
    this.prefix = options.prefix || 'switchconvo:user:';
  }

  getDiagnostics() {
    return {
      backend: 'redis',
      persistent: true,
      encryptedAtRest: Boolean(this.encryptionSecret)
    };
  }

  _key(userId) {
    return `${this.prefix}${String(userId || 'default')}`;
  }

  async _cmd(args) {
    const fetchOpts = {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args)
    };
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      fetchOpts.signal = AbortSignal.timeout(REDIS_TIMEOUT_MS);
    }
    const res = await fetch(this.restUrl, fetchOpts);
    if (!res.ok) {
      throw new Error(`Redis REST error: ${res.status}`);
    }
    const data = await res.json();
    if (data && data.error) {
      throw new Error(`Redis error: ${data.error}`);
    }
    return data ? data.result : null;
  }

  _pruneAndQuotaBucket(bucket, now = Date.now()) {
    const slots = bucket && bucket.slots && typeof bucket.slots === 'object' ? { ...bucket.slots } : {};
    let lastSlot = bucket ? bucket.lastSlot || null : null;
    let changed = false;

    for (const [slotName, rec] of Object.entries(slots)) {
      if (rec && rec.expiresAtMs && rec.expiresAtMs <= now) {
        delete slots[slotName];
        if (lastSlot === slotName) lastSlot = null;
        changed = true;
      }
    }

    const entries = Object.entries(slots);
    if (entries.length > this.maxSlotsPerUser) {
      entries.sort((a, b) => (b[1].updatedAtMs || 0) - (a[1].updatedAtMs || 0));
      for (let i = this.maxSlotsPerUser; i < entries.length; i++) {
        const [evictedKey] = entries[i];
        delete slots[evictedKey];
        if (lastSlot === evictedKey) lastSlot = null;
        changed = true;
      }
    }

    return { lastSlot, slots, changed };
  }

  async _loadBucket(userId) {
    const raw = await this._cmd(['GET', this._key(userId)]);
    if (!raw) return { lastSlot: null, slots: {} };
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const decrypted = decryptBucketPayload(parsed, this.encryptionSecret, userId);
      if (!decrypted) return { lastSlot: null, slots: {} };
      const pruned = this._pruneAndQuotaBucket(decrypted);
      if (pruned.changed) {
        await this._saveBucket(userId, pruned);
      }
      return { lastSlot: pruned.lastSlot, slots: pruned.slots };
    } catch (_err) {
      return { lastSlot: null, slots: {} };
    }
  }

  async _saveBucket(userId, bucket) {
    const entries = Object.values(bucket.slots || {});
    if (entries.length === 0) {
      await this._cmd(['DEL', this._key(userId)]);
      return;
    }
    let maxExpiryMs = Date.now() + this.ttlMs;
    for (const rec of entries) {
      if (rec && rec.expiresAtMs && rec.expiresAtMs > maxExpiryMs) {
        maxExpiryMs = rec.expiresAtMs;
      }
    }
    const ttlSec = Math.max(60, Math.ceil((maxExpiryMs - Date.now()) / 1000));
    const plain = { lastSlot: bucket.lastSlot, slots: bucket.slots };
    const stored = encryptBucketPayload(plain, this.encryptionSecret, userId);
    await this._cmd(['SET', this._key(userId), JSON.stringify(stored), 'EX', ttlSec]);
  }

  async saveSlot(userId, input, saveOptions = {}) {
    const bucket = await this._loadBucket(userId);
    const targetSlot = Core.sanitizeSlotName(input && input.slot);
    const mode = String(saveOptions.mode || (input && input.mode) || 'overwrite').toLowerCase();
    const existing = mode === 'append' ? bucket.slots[targetSlot] : null;

    const payload = existing
      ? Core.mergeHandoffPayload(existing, input)
      : Core.createHandoffPayload(input);

    const ttlMs = resolveTtlMs(
      saveOptions.ttlHours !== undefined ? saveOptions.ttlHours : (input && input.ttlHours),
      this.ttlMs
    );
    const now = Date.now();
    const record = {
      ...payload,
      updatedAtMs: now,
      expiresAtMs: now + ttlMs
    };

    bucket.slots[record.slot] = record;
    bucket.lastSlot = record.slot;
    const bounded = this._pruneAndQuotaBucket(bucket, now);
    await this._saveBucket(userId, bounded);
    return record;
  }

  _pickSlotFromBucket(bucket, requestedSlot) {
    const slotNames = Object.keys(bucket.slots);
    if (slotNames.length === 0) return null;

    if (requestedSlot && String(requestedSlot).trim().toLowerCase() !== Core.DEFAULT_SLOT) {
      const target = Core.sanitizeSlotName(requestedSlot);
      return bucket.slots[target] || null;
    }

    if (bucket.lastSlot && bucket.slots[bucket.lastSlot]) {
      return bucket.slots[bucket.lastSlot];
    }
    if (bucket.slots[Core.DEFAULT_SLOT]) {
      return bucket.slots[Core.DEFAULT_SLOT];
    }

    let newest = null;
    for (const rec of Object.values(bucket.slots)) {
      if (!newest || rec.updatedAtMs > newest.updatedAtMs) {
        newest = rec;
      }
    }
    return newest;
  }

  async getSlot(userId, requestedSlot) {
    const bucket = await this._loadBucket(userId);
    return this._pickSlotFromBucket(bucket, requestedSlot);
  }

  async getAndConsumeSlot(userId, requestedSlot) {
    const bucket = await this._loadBucket(userId);
    const rec = this._pickSlotFromBucket(bucket, requestedSlot);
    if (!rec) return null;
    delete bucket.slots[rec.slot];
    if (bucket.lastSlot === rec.slot) {
      const remaining = Object.values(bucket.slots).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      bucket.lastSlot = remaining[0] ? remaining[0].slot : null;
    }
    await this._saveBucket(userId, bucket);
    return rec;
  }

  async listSlots(userId) {
    const bucket = await this._loadBucket(userId);
    return Object.values(bucket.slots).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  async searchSlots(userId, { query = '', tag = '', limit = 10 } = {}) {
    const all = await this.listSlots(userId);
    const max = Math.min(50, Math.max(1, Number(limit) || 10));
    return all.filter((rec) => Core.matchesSearchQuery(rec, query, tag)).slice(0, max);
  }

  async dropSlot(userId, requestedSlot) {
    const bucket = await this._loadBucket(userId);
    const raw = String(requestedSlot || '').trim().toLowerCase();
    if (raw === 'all' || raw === '*') {
      const count = Object.keys(bucket.slots).length;
      bucket.slots = {};
      bucket.lastSlot = null;
      await this._saveBucket(userId, bucket);
      return { dropped: count, slot: 'all' };
    }

    const target = raw
      ? Core.sanitizeSlotName(raw)
      : bucket.lastSlot || Core.DEFAULT_SLOT;

    const existed = Boolean(bucket.slots[target]);
    delete bucket.slots[target];
    if (bucket.lastSlot === target) {
      const remaining = Object.values(bucket.slots).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      bucket.lastSlot = remaining[0] ? remaining[0].slot : null;
    }
    if (existed) await this._saveBucket(userId, bucket);
    return { dropped: existed ? 1 : 0, slot: target };
  }

  async consumeOnce(key, ttlSec = 300) {
    const redisKey = `switchconvo:once:${String(key)}`;
    const res = await this._cmd(['SET', redisKey, '1', 'NX', 'EX', Math.max(1, Math.ceil(ttlSec))]);
    return res === 'OK';
  }

  async revokeTokenId(jti, ttlSec = 30 * 24 * 3600) {
    if (!jti) return;
    const redisKey = `switchconvo:revoked:${String(jti)}`;
    await this._cmd(['SET', redisKey, '1', 'EX', Math.max(60, Math.ceil(ttlSec))]);
  }

  async isTokenRevoked(jti) {
    if (!jti) return false;
    const redisKey = `switchconvo:revoked:${String(jti)}`;
    const res = await this._cmd(['GET', redisKey]);
    return Boolean(res);
  }
}

function createSlotStore(options = {}) {
  const restUrl =
    options.restUrl ||
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL;
  const restToken =
    options.restToken ||
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN;

  if (options.filePath === undefined && restUrl && restToken) {
    return new RedisSlotStore({ ...options, restUrl, restToken });
  }
  return new SlotStore(options);
}

module.exports = {
  SlotStore,
  RedisSlotStore,
  createSlotStore,
  encryptBucketPayload,
  decryptBucketPayload,
  DEFAULT_TTL_MS
};
