const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('../shared/handoff-core');
const CryptoUtil = require('./crypto');

const DEFAULT_TTL_HOURS = Math.min(
  24,
  Math.max(1, Number(process.env.SWITCHCONVO_TTL_HOURS || 6) || 6)
);
const DEFAULT_TTL_MS = DEFAULT_TTL_HOURS * 60 * 60 * 1000; // 6 hours default
const MAX_SLOTS_PER_USER = Math.max(1, Number(process.env.SWITCHCONVO_MAX_SLOTS || 10) || 10);
const MAX_SLOT_BYTES = Math.max(16 * 1024, Number(process.env.SWITCHCONVO_MAX_SLOT_BYTES || 256 * 1024) || 256 * 1024);
const OAUTH_CLIENT_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const GLOBAL_PRUNE_INTERVAL_MS = 30_000;
const REDIS_TIMEOUT_MS = 8_000;

function parseHgetallResult(raw) {
  const out = {};
  if (!raw) return out;
  if (Array.isArray(raw)) {
    for (let i = 0; i + 1 < raw.length; i += 2) {
      out[String(raw[i])] = raw[i + 1];
    }
    return out;
  }
  if (typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      out[k] = v;
    }
  }
  return out;
}

function assertSlotSize(record, maxBytes) {
  const byteLen = Buffer.byteLength(JSON.stringify(record), 'utf8');
  if (byteLen > maxBytes) {
    const err = new Error(
      `Conversation payload (${Math.ceil(byteLen / 1024)} KB) exceeds the ${Math.ceil(maxBytes / 1024)} KB per-slot limit.`
    );
    err.code = 'SLOT_TOO_LARGE';
    throw err;
  }
}

function encodeRecord(encryptionSecret, userId, record) {
  if (!encryptionSecret) return record;
  return CryptoUtil.encryptForUser(encryptionSecret, userId, record);
}

function decodeRecord(encryptionSecret, userId, stored) {
  if (!stored) return null;
  const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
  if (CryptoUtil.isEncryptedEnvelope(parsed)) {
    if (!encryptionSecret) return null;
    try {
      return CryptoUtil.decryptForUser(encryptionSecret, userId, parsed);
    } catch (_err) {
      return null;
    }
  }
  return parsed;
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
    this.ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : DEFAULT_TTL_MS;
    this.maxSlotsPerUser =
      Number(options.maxSlotsPerUser) > 0 ? Number(options.maxSlotsPerUser) : MAX_SLOTS_PER_USER;
    this.maxSlotBytes =
      Number(options.maxSlotBytes) > 0 ? Number(options.maxSlotBytes) : MAX_SLOT_BYTES;
    this.encryptionSecret =
      options.encryptionSecret !== undefined
        ? options.encryptionSecret
        : (process.env.SWITCHCONVO_ENCRYPTION_KEY || process.env.SWITCHCONVO_AUTH_SECRET || '');

    this.users = new Map(); // userId -> { lastSlot: string|null, slots: Map<string, record> }
    this.registeredUsers = new Set();
    this.oauthClients = new Map(); // clientId -> { data, expiresAtMs }
    this.usedJtis = new Map(); // jti -> expiresAtMs
    this.tokenVersions = new Map(); // userId -> number
    this.rateLimits = new Map(); // key -> { count, resetAtMs }
    this.mode = 'memory-file';
    this._dirEnsured = false;
    this._lastGlobalPruneMs = 0;

    this._load();
  }

  _load() {
    if (!this.filePath) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (!raw || typeof raw !== 'object' || !raw.users) return;
      for (const [userId, userData] of Object.entries(raw.users)) {
        const slotMap = new Map();
        if (userData && userData.slots && typeof userData.slots === 'object') {
          for (const [slotName, storedRec] of Object.entries(userData.slots)) {
            const rec = decodeRecord(this.encryptionSecret, userId, storedRec);
            if (rec) slotMap.set(slotName, rec);
          }
        }
        if (slotMap.size > 0) {
          this.users.set(userId, {
            lastSlot: userData.lastSlot || null,
            slots: slotMap
          });
        }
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
    const serialized = { users: {} };
    for (const [userId, bucket] of this.users.entries()) {
      const slotsObj = {};
      for (const [slotName, rec] of bucket.slots.entries()) {
        slotsObj[slotName] = encodeRecord(this.encryptionSecret, userId, rec);
      }
      serialized.users[userId] = {
        lastSlot: bucket.lastSlot,
        slots: slotsObj
      };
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
    if (changed) this._persist();
  }

  saveSlot(userId, input) {
    const now = Date.now();
    this._pruneUserBucket(userId, now);
    this._maybeGlobalPrune(now);
    const payload = Core.createHandoffPayload(input);
    const record = {
      ...payload,
      updatedAtMs: now,
      expiresAtMs: now + this.ttlMs
    };
    assertSlotSize(record, this.maxSlotBytes);

    const bucket = this._getBucket(userId);
    // Auto-evict oldest slot if at quota and adding a new slot name
    if (!bucket.slots.has(record.slot) && bucket.slots.size >= this.maxSlotsPerUser) {
      const sorted = Array.from(bucket.slots.entries()).sort((a, b) => a[1].updatedAtMs - b[1].updatedAtMs);
      const evictCount = bucket.slots.size - this.maxSlotsPerUser + 1;
      for (let i = 0; i < evictCount && i < sorted.length; i++) {
        bucket.slots.delete(sorted[i][0]);
      }
    }

    bucket.slots.set(record.slot, record);
    bucket.lastSlot = record.slot;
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
    if (existed) this._persist();
    return { dropped: existed ? 1 : 0, slot: target };
  }

  // --- Shared Auth, Cap & Rate-Limit State Methods ---

  registerUserWithCap(userId, maxUsers) {
    const uid = String(userId);
    if (this.registeredUsers.has(uid)) {
      return { allowed: true, isNew: false, userCount: this.registeredUsers.size, maxUsers };
    }
    if (Number(maxUsers) > 0 && this.registeredUsers.size >= Number(maxUsers)) {
      return { allowed: false, isNew: true, userCount: this.registeredUsers.size, maxUsers };
    }
    this.registeredUsers.add(uid);
    return { allowed: true, isNew: true, userCount: this.registeredUsers.size, maxUsers };
  }

  getUserCount() {
    return this.registeredUsers.size;
  }

  deleteUserAccount(userId) {
    const uid = String(userId);
    this.dropSlot(uid, 'all');
    this.bumpTokenVersion(uid);
    this.registeredUsers.delete(uid);
    return { ok: true };
  }

  saveOAuthClient(clientId, clientData, ttlSec = OAUTH_CLIENT_TTL_SEC) {
    this.oauthClients.set(String(clientId), {
      data: clientData,
      expiresAtMs: Date.now() + ttlSec * 1000
    });
  }

  getOAuthClient(clientId) {
    const entry = this.oauthClients.get(String(clientId));
    if (!entry) return null;
    if (entry.expiresAtMs <= Date.now()) {
      this.oauthClients.delete(String(clientId));
      return null;
    }
    return entry.data;
  }

  consumeAuthCodeJti(jti, ttlSec = 300) {
    const now = Date.now();
    for (const [k, exp] of this.usedJtis.entries()) {
      if (exp <= now) this.usedJtis.delete(k);
    }
    if (this.usedJtis.has(jti)) return false;
    this.usedJtis.set(jti, now + ttlSec * 1000);
    return true;
  }

  getTokenVersion(userId) {
    return this.tokenVersions.get(String(userId)) || 1;
  }

  bumpTokenVersion(userId) {
    const uid = String(userId);
    const next = (this.tokenVersions.get(uid) || 1) + 1;
    this.tokenVersions.set(uid, next);
    return next;
  }

  incrementRateLimit(key, windowSec = 60) {
    const now = Date.now();
    const existing = this.rateLimits.get(key);
    if (!existing || existing.resetAtMs <= now) {
      const entry = { count: 1, resetAtMs: now + windowSec * 1000 };
      this.rateLimits.set(key, entry);
      return { count: 1, retryAfterSec: windowSec };
    }
    existing.count += 1;
    return {
      count: existing.count,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000))
    };
  }
}

/**
 * Serverless-safe, race-free persistent store backed by Upstash Redis / Vercel KV REST API.
 * Uses Redis Hashes per user (HSET/HGET/HGETALL/HDEL) with AES-256-GCM encryption at rest.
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
    this.ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : DEFAULT_TTL_MS;
    this.maxSlotsPerUser =
      Number(options.maxSlotsPerUser) > 0 ? Number(options.maxSlotsPerUser) : MAX_SLOTS_PER_USER;
    this.maxSlotBytes =
      Number(options.maxSlotBytes) > 0 ? Number(options.maxSlotBytes) : MAX_SLOT_BYTES;
    this.encryptionSecret =
      options.encryptionSecret !== undefined
        ? options.encryptionSecret
        : (process.env.SWITCHCONVO_ENCRYPTION_KEY || process.env.SWITCHCONVO_AUTH_SECRET || '');
    this.prefix = options.prefix || 'switchconvo:';
    this.mode = 'upstash-redis';
  }

  _slotsKey(userId) {
    return `${this.prefix}slots:${String(userId || 'default')}`;
  }

  _lastSlotKey(userId) {
    return `${this.prefix}last:${String(userId || 'default')}`;
  }

  _usersSetKey() {
    return `${this.prefix}users`;
  }

  _clientKey(clientId) {
    return `${this.prefix}oauth:client:${String(clientId)}`;
  }

  _jtiKey(jti) {
    return `${this.prefix}oauth:jti:${String(jti)}`;
  }

  _tokenVerKey(userId) {
    return `${this.prefix}tokenver:${String(userId)}`;
  }

  _rateKey(key) {
    return `${this.prefix}rl:${String(key)}`;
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

  async _loadAllSlots(userId) {
    const raw = await this._cmd(['HGETALL', this._slotsKey(userId)]);
    const map = parseHgetallResult(raw);
    const now = Date.now();
    const valid = {};
    const expiredFields = [];

    for (const [slotName, rawVal] of Object.entries(map)) {
      try {
        const rec = decodeRecord(this.encryptionSecret, userId, rawVal);
        if (!rec || (rec.expiresAtMs && rec.expiresAtMs <= now)) {
          expiredFields.push(slotName);
        } else {
          valid[slotName] = rec;
        }
      } catch (_err) {
        expiredFields.push(slotName);
      }
    }

    if (expiredFields.length > 0) {
      await this._cmd(['HDEL', this._slotsKey(userId), ...expiredFields]);
    }

    return valid;
  }

  async saveSlot(userId, input) {
    const payload = Core.createHandoffPayload(input);
    const now = Date.now();
    const record = {
      ...payload,
      updatedAtMs: now,
      expiresAtMs: now + this.ttlMs
    };
    assertSlotSize(record, this.maxSlotBytes);

    const slotsKey = this._slotsKey(userId);
    const ttlSec = Math.max(60, Math.ceil(this.ttlMs / 1000));

    // Enforce per-user slot quota (auto-evict oldest if needed)
    const existing = await this._loadAllSlots(userId);
    const existingNames = Object.keys(existing);
    if (!existing[record.slot] && existingNames.length >= this.maxSlotsPerUser) {
      const sorted = existingNames.sort((a, b) => existing[a].updatedAtMs - existing[b].updatedAtMs);
      const toEvict = sorted.slice(0, existingNames.length - this.maxSlotsPerUser + 1);
      if (toEvict.length > 0) {
        await this._cmd(['HDEL', slotsKey, ...toEvict]);
      }
    }

    const encoded = JSON.stringify(encodeRecord(this.encryptionSecret, userId, record));
    await this._cmd(['HSET', slotsKey, record.slot, encoded]);
    await this._cmd(['EXPIRE', slotsKey, ttlSec]);
    await this._cmd(['SET', this._lastSlotKey(userId), record.slot, 'EX', ttlSec]);
    return record;
  }

  async getSlot(userId, requestedSlot) {
    const slotsKey = this._slotsKey(userId);
    const now = Date.now();

    if (requestedSlot && String(requestedSlot).trim().toLowerCase() !== Core.DEFAULT_SLOT) {
      const target = Core.sanitizeSlotName(requestedSlot);
      const rawVal = await this._cmd(['HGET', slotsKey, target]);
      if (!rawVal) return null;
      const rec = decodeRecord(this.encryptionSecret, userId, rawVal);
      if (!rec || (rec.expiresAtMs && rec.expiresAtMs <= now)) {
        await this._cmd(['HDEL', slotsKey, target]);
        return null;
      }
      return rec;
    }

    // Fast path for default/latest: check lastSlot pointer first
    const lastSlot = await this._cmd(['GET', this._lastSlotKey(userId)]);
    if (lastSlot) {
      const rawLast = await this._cmd(['HGET', slotsKey, String(lastSlot)]);
      if (rawLast) {
        const rec = decodeRecord(this.encryptionSecret, userId, rawLast);
        if (rec && (!rec.expiresAtMs || rec.expiresAtMs > now)) {
          return rec;
        }
      }
    }

    // Fallback: scan user's hash for newest non-expired slot
    const all = await this._loadAllSlots(userId);
    if (all[Core.DEFAULT_SLOT]) return all[Core.DEFAULT_SLOT];
    let newest = null;
    for (const rec of Object.values(all)) {
      if (!newest || rec.updatedAtMs > newest.updatedAtMs) {
        newest = rec;
      }
    }
    return newest;
  }

  async getAndConsumeSlot(userId, requestedSlot) {
    const rec = await this.getSlot(userId, requestedSlot);
    if (!rec) return null;
    await this.dropSlot(userId, rec.slot);
    return rec;
  }

  async listSlots(userId) {
    const all = await this._loadAllSlots(userId);
    return Object.values(all).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  async dropSlot(userId, requestedSlot) {
    const slotsKey = this._slotsKey(userId);
    const lastKey = this._lastSlotKey(userId);
    const raw = String(requestedSlot || '').trim().toLowerCase();

    if (raw === 'all' || raw === '*') {
      const all = await this._loadAllSlots(userId);
      const count = Object.keys(all).length;
      await this._cmd(['DEL', slotsKey]);
      await this._cmd(['DEL', lastKey]);
      return { dropped: count, slot: 'all' };
    }

    const lastSlot = await this._cmd(['GET', lastKey]);
    const target = raw
      ? Core.sanitizeSlotName(raw)
      : (lastSlot ? String(lastSlot) : Core.DEFAULT_SLOT);

    const removed = Number(await this._cmd(['HDEL', slotsKey, target])) || 0;
    if (lastSlot && String(lastSlot) === target) {
      const remaining = await this.listSlots(userId);
      if (remaining[0]) {
        const ttlSec = Math.max(60, Math.ceil(this.ttlMs / 1000));
        await this._cmd(['SET', lastKey, remaining[0].slot, 'EX', ttlSec]);
      } else {
        await this._cmd(['DEL', lastKey]);
      }
    }

    return { dropped: removed > 0 ? 1 : 0, slot: target };
  }

  // --- Shared Auth, Cap & Rate-Limit State Methods ---

  async registerUserWithCap(userId, maxUsers) {
    const uid = String(userId);
    const setKey = this._usersSetKey();
    const isMember = Number(await this._cmd(['SISMEMBER', setKey, uid])) === 1;
    if (isMember) {
      const count = Number(await this._cmd(['SCARD', setKey])) || 0;
      return { allowed: true, isNew: false, userCount: count, maxUsers };
    }
    const currentCount = Number(await this._cmd(['SCARD', setKey])) || 0;
    if (Number(maxUsers) > 0 && currentCount >= Number(maxUsers)) {
      return { allowed: false, isNew: true, userCount: currentCount, maxUsers };
    }
    await this._cmd(['SADD', setKey, uid]);
    return { allowed: true, isNew: true, userCount: currentCount + 1, maxUsers };
  }

  async getUserCount() {
    return Number(await this._cmd(['SCARD', this._usersSetKey()])) || 0;
  }

  async deleteUserAccount(userId) {
    const uid = String(userId);
    await this.dropSlot(uid, 'all');
    await this.bumpTokenVersion(uid);
    await this._cmd(['SREM', this._usersSetKey(), uid]);
    return { ok: true };
  }

  async saveOAuthClient(clientId, clientData, ttlSec = OAUTH_CLIENT_TTL_SEC) {
    await this._cmd(['SET', this._clientKey(clientId), JSON.stringify(clientData), 'EX', ttlSec]);
  }

  async getOAuthClient(clientId) {
    const raw = await this._cmd(['GET', this._clientKey(clientId)]);
    if (!raw) return null;
    try {
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (_err) {
      return null;
    }
  }

  async consumeAuthCodeJti(jti, ttlSec = 300) {
    const res = await this._cmd(['SET', this._jtiKey(jti), '1', 'EX', ttlSec, 'NX']);
    return res === 'OK';
  }

  async getTokenVersion(userId) {
    const raw = await this._cmd(['GET', this._tokenVerKey(userId)]);
    return raw ? Number(raw) || 1 : 1;
  }

  async bumpTokenVersion(userId) {
    const next = await this._cmd(['INCR', this._tokenVerKey(userId)]);
    // Ensure first bump moves from default version 1 -> 2
    if (Number(next) <= 1) {
      await this._cmd(['SET', this._tokenVerKey(userId), '2']);
      return 2;
    }
    return Number(next);
  }

  async incrementRateLimit(key, windowSec = 60) {
    const rKey = this._rateKey(key);
    const count = Number(await this._cmd(['INCR', rKey])) || 1;
    if (count === 1) {
      await this._cmd(['EXPIRE', rKey, windowSec]);
    }
    return { count, retryAfterSec: windowSec };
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
  DEFAULT_TTL_MS,
  DEFAULT_TTL_HOURS,
  MAX_SLOTS_PER_USER,
  MAX_SLOT_BYTES
};
