const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('../shared/handoff-core');

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

class SlotStore {
  constructor(options = {}) {
    if (options.filePath === undefined) {
      this.filePath = process.env.VERCEL
        ? path.join(os.tmpdir(), 'brainer-slots.json')
        : path.join(__dirname, '..', 'data', 'slots.json');
    } else {
      this.filePath = options.filePath;
    }
    this.ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : DEFAULT_TTL_MS;
    this.users = new Map(); // userId -> { lastSlot: string|null, slots: Map<string, record> }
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
      // Start clean if persisted file is corrupted or unreadable
      this.users.clear();
    }
  }

  _persist() {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const serialized = { users: {} };
    for (const [userId, bucket] of this.users.entries()) {
      const slotsObj = {};
      for (const [slotName, rec] of bucket.slots.entries()) {
        slotsObj[slotName] = rec;
      }
      serialized.users[userId] = {
        lastSlot: bucket.lastSlot,
        slots: slotsObj
      };
    }
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(serialized, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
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
    this.pruneExpired();
    const payload = Core.createHandoffPayload(input);
    const now = Date.now();
    const record = {
      ...payload,
      updatedAtMs: now,
      expiresAtMs: now + this.ttlMs
    };
    const bucket = this._getBucket(userId);
    bucket.slots.set(record.slot, record);
    bucket.lastSlot = record.slot;
    this._persist();
    return record;
  }

  getSlot(userId, requestedSlot) {
    this.pruneExpired();
    const bucket = this.users.get(String(userId || 'default'));
    if (!bucket || bucket.slots.size === 0) return null;

    if (requestedSlot && String(requestedSlot).trim().toLowerCase() !== Core.DEFAULT_SLOT) {
      const target = Core.sanitizeSlotName(requestedSlot);
      return bucket.slots.get(target) || null;
    }

    // For default/latest lookup: return the most recently grabbed slot so "Continue" always picks up the latest chat
    if (bucket.lastSlot && bucket.slots.has(bucket.lastSlot)) {
      return bucket.slots.get(bucket.lastSlot);
    }
    if (bucket.slots.has(Core.DEFAULT_SLOT)) {
      return bucket.slots.get(Core.DEFAULT_SLOT);
    }

    // Fallback to newest record by updatedAtMs
    let newest = null;
    for (const rec of bucket.slots.values()) {
      if (!newest || rec.updatedAtMs > newest.updatedAtMs) {
        newest = rec;
      }
    }
    return newest;
  }

  listSlots(userId) {
    this.pruneExpired();
    const bucket = this.users.get(String(userId || 'default'));
    if (!bucket) return [];
    return Array.from(bucket.slots.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  dropSlot(userId, requestedSlot) {
    this.pruneExpired();
    const uid = String(userId || 'default');
    const bucket = this.users.get(uid);
    if (!bucket) return { dropped: 0 };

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
}

/**
 * Serverless-safe persistent store backed by Upstash Redis / Vercel KV REST API.
 * Uses native fetch (Node 18+) with zero external dependencies.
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
    this.prefix = options.prefix || 'brainer:user:';
  }

  _key(userId) {
    return `${this.prefix}${String(userId || 'default')}`;
  }

  async _cmd(args) {
    const res = await fetch(this.restUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args)
    });
    if (!res.ok) {
      throw new Error(`Redis REST error: ${res.status}`);
    }
    const data = await res.json();
    if (data && data.error) {
      throw new Error(`Redis error: ${data.error}`);
    }
    return data ? data.result : null;
  }

  _pruneBucket(bucket, now = Date.now()) {
    const slots = bucket && bucket.slots ? bucket.slots : {};
    let changed = false;
    for (const [slotName, rec] of Object.entries(slots)) {
      if (rec && rec.expiresAtMs && rec.expiresAtMs <= now) {
        delete slots[slotName];
        if (bucket.lastSlot === slotName) bucket.lastSlot = null;
        changed = true;
      }
    }
    return { lastSlot: bucket ? bucket.lastSlot || null : null, slots, changed };
  }

  async _loadBucket(userId) {
    const raw = await this._cmd(['GET', this._key(userId)]);
    if (!raw) return { lastSlot: null, slots: {} };
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const pruned = this._pruneBucket(parsed);
      if (pruned.changed) {
        await this._saveBucket(userId, pruned);
      }
      return { lastSlot: pruned.lastSlot, slots: pruned.slots };
    } catch (_err) {
      return { lastSlot: null, slots: {} };
    }
  }

  async _saveBucket(userId, bucket) {
    const keys = Object.keys(bucket.slots || {});
    if (keys.length === 0) {
      await this._cmd(['DEL', this._key(userId)]);
      return;
    }
    const ttlSec = Math.max(60, Math.ceil(this.ttlMs / 1000));
    await this._cmd(['SET', this._key(userId), JSON.stringify(bucket), 'EX', ttlSec]);
  }

  async saveSlot(userId, input) {
    const bucket = await this._loadBucket(userId);
    const payload = Core.createHandoffPayload(input);
    const now = Date.now();
    const record = {
      ...payload,
      updatedAtMs: now,
      expiresAtMs: now + this.ttlMs
    };
    bucket.slots[record.slot] = record;
    bucket.lastSlot = record.slot;
    await this._saveBucket(userId, bucket);
    return record;
  }

  async getSlot(userId, requestedSlot) {
    const bucket = await this._loadBucket(userId);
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

  async listSlots(userId) {
    const bucket = await this._loadBucket(userId);
    return Object.values(bucket.slots).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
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
  DEFAULT_TTL_MS
};
