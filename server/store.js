const crypto = require('crypto');
const zlib = require('zlib');
const Core = require('../shared/handoff-core');

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MIN_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_MAX_SLOTS_PER_USER = 50;
const DEFAULT_MAX_USERS = 1000;
const DEFAULT_MAX_ONCE_KEYS = 10_000;
const DEFAULT_MAX_REVOKED_JTIS = 10_000;
const DEFAULT_MAX_PATCHES = 500;
const DEFAULT_MAX_SHARES = 1000;
const MAX_PATCH_RAW_BYTES = 750 * 1024; // 750 KB raw patch limit
const MIN_SHARE_TTL_MS = 60 * 1000; // 1 minute
const MAX_SHARE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_SHARE_TTL_MS = 60 * 60 * 1000; // 1 hour
const KEY_CACHE_MAX = 512;
const COMPRESS_THRESHOLD_BYTES = 512;
const GLOBAL_PRUNE_INTERVAL_MS = 30_000;
const REDIS_TIMEOUT_MS = 8_000;
const REDIS_MAX_RETRIES = 2;
const REDIS_RETRY_BASE_MS = 100;
const MAX_REDIS_VALUE_BYTES = 950 * 1024; // 950 KB (safely under Upstash 1 MB limit)
const REDIS_LOCK_TTL_SEC = 10;
const REDIS_LOCK_MAX_WAIT_MS = 3_000;

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const derivedKeyCache = new Map();

class StorageError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'StorageError';
    this.code = code;
  }
}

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

function deriveShareCipherKey(shareSecret, masterSecret, shareId) {
  const ikm = Buffer.from(`${String(shareSecret)}:${String(masterSecret || '')}`, 'utf8');
  return Buffer.from(
    crypto.hkdfSync(
      'sha256',
      ikm,
      Buffer.from('switchconvo-share-salt-v1', 'utf8'),
      Buffer.from(`switchconvo:share:${String(shareId)}`, 'utf8'),
      32
    )
  );
}

function encryptShareBundle(bundleObj, shareSecret, masterSecret, shareId) {
  const key = deriveShareCipherKey(shareSecret, masterSecret, shareId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const rawBuf = Buffer.from(JSON.stringify(bundleObj), 'utf8');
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
    __enc: 'aes-256-gcm-share-v1',
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
    data: ciphertext.toString('base64url')
  };
  if (compressed) envelope.z = 1;
  return envelope;
}

function decryptShareBundle(envelope, shareSecret, masterSecret, shareId) {
  if (!envelope || typeof envelope !== 'object' || envelope.__enc !== 'aes-256-gcm-share-v1') {
    return null;
  }
  try {
    const key = deriveShareCipherKey(shareSecret, masterSecret, shareId);
    const iv = Buffer.from(String(envelope.iv || ''), 'base64url');
    const tag = Buffer.from(String(envelope.tag || ''), 'base64url');
    const ciphertext = Buffer.from(String(envelope.data || ''), 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const jsonBuf = envelope.z === 1 ? zlib.inflateRawSync(decrypted) : decrypted;
    return JSON.parse(jsonBuf.toString('utf8'));
  } catch (_err) {
    return null;
  }
}

function parseShareCode(rawCode) {
  const cleaned = String(rawCode || '')
    .trim()
    .replace(/^share:/i, '');
  const match = cleaned.match(/^sc_([a-f0-9]{8,32})_([a-f0-9]{16,64})$/i);
  if (!match) return null;
  return { shareId: match[1].toLowerCase(), shareSecret: match[2].toLowerCase(), normalized: cleaned };
}

function resolveShareTtlMs(ttlMinutes) {
  if (ttlMinutes === undefined || ttlMinutes === null || ttlMinutes === '') {
    return DEFAULT_SHARE_TTL_MS;
  }
  const mins = Number(ttlMinutes);
  if (!Number.isFinite(mins) || mins <= 0) return DEFAULT_SHARE_TTL_MS;
  return Math.min(MAX_SHARE_TTL_MS, Math.max(MIN_SHARE_TTL_MS, Math.round(mins * 60 * 1000)));
}

function sanitizePatchInput(patchInput) {
  const data = patchInput && typeof patchInput === 'object' ? patchInput : {};
  const shouldRedact = data.redactSecrets !== false && data.redact_secrets !== false;
  const redactionState = Core.createRedactionState();
  const maybeRedact = (s) => (shouldRedact ? Core.redactSecrets(s, redactionState) : s);

  const rawDiff = typeof data.diff === 'string' ? data.diff : '';
  if (Buffer.byteLength(rawDiff, 'utf8') > MAX_PATCH_RAW_BYTES) {
    throw new StorageError(
      'STORAGE_PAYLOAD_TOO_LARGE',
      `Patch exceeds maximum allowed size of ${Math.floor(MAX_PATCH_RAW_BYTES / 1024)} KB.`
    );
  }

  const stripped = Core.stripSensitiveDiffHunks(rawDiff);
  const skippedSensitiveFiles = [...stripped.skippedFiles];
  const diff = maybeRedact(stripped.content);

  const rawUntracked = Array.isArray(data.untrackedFiles || data.untracked_files)
    ? (data.untrackedFiles || data.untracked_files)
    : [];
  const untrackedFiles = [];
  let totalUntrackedBytes = 0;
  for (let i = 0; i < rawUntracked.length && untrackedFiles.length < 25; i++) {
    const item = rawUntracked[i];
    if (!item || typeof item !== 'object') continue;
    const p = Core.normalizeRepoPath(item.path || item.name || '');
    if (!p) continue;
    if (Core.isSensitivePath(p)) {
      if (!skippedSensitiveFiles.includes(p)) skippedSensitiveFiles.push(p);
      continue;
    }
    const content = maybeRedact(String(item.content || ''));
    if (!content) continue;
    totalUntrackedBytes += Buffer.byteLength(content, 'utf8');
    if (Buffer.byteLength(diff, 'utf8') + totalUntrackedBytes > MAX_PATCH_RAW_BYTES) {
      throw new StorageError(
        'STORAGE_PAYLOAD_TOO_LARGE',
        `Patch bundle exceeds maximum allowed size of ${Math.floor(MAX_PATCH_RAW_BYTES / 1024)} KB.`
      );
    }
    untrackedFiles.push({ path: p, content });
  }

  const diffFiles = (diff.match(/^diff --git /gm) || []).length;
  const fileCount = diffFiles + untrackedFiles.length;
  const byteSize = Buffer.byteLength(diff, 'utf8') + totalUntrackedBytes;
  const sha256 = crypto
    .createHash('sha256')
    .update(diff)
    .update('\0')
    .update(JSON.stringify(untrackedFiles))
    .digest('hex');

  return {
    diff,
    untrackedFiles,
    baseCommit: Core.cleanText(data.baseCommit || data.base_commit || '', 64),
    branch: Core.cleanText(data.branch || '', 120),
    workspaceName: Core.cleanText(data.workspaceName || data.workspace_name || '', 120),
    fileCount,
    byteSize,
    sha256,
    skippedSensitiveFiles,
    redactedCount: redactionState.redactedCount,
    redactedCategories: Array.from(redactionState.categories)
  };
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
    const envTtlMs = resolveTtlMs(process.env.SWITCHCONVO_TTL_HOURS, DEFAULT_TTL_MS);
    this.ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : envTtlMs;
    this.maxSlotsPerUser =
      Number(options.maxSlotsPerUser) > 0 ? Number(options.maxSlotsPerUser) : DEFAULT_MAX_SLOTS_PER_USER;
    this.maxUsers =
      Number(options.maxUsers) > 0 ? Number(options.maxUsers) : DEFAULT_MAX_USERS;
    this.maxOnceKeys =
      Number(options.maxOnceKeys) > 0 ? Number(options.maxOnceKeys) : DEFAULT_MAX_ONCE_KEYS;
    this.maxRevokedJtis =
      Number(options.maxRevokedJtis) > 0 ? Number(options.maxRevokedJtis) : DEFAULT_MAX_REVOKED_JTIS;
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
    this.patches = new Map(); // `${userId}:${patchId}` -> { userId, patchId, expiresAtMs, stored }
    this.shares = new Map(); // shareId -> { ownerId, slot, burnAfterRead, maxReads, contextReads, patchReads, hasPatch, createdAt, expiresAtMs, enc }
    this.maxPatches = Number(options.maxPatches) > 0 ? Number(options.maxPatches) : DEFAULT_MAX_PATCHES;
    this.maxShares = Number(options.maxShares) > 0 ? Number(options.maxShares) : DEFAULT_MAX_SHARES;
    this._lastGlobalPruneMs = 0;
  }

  getDiagnostics() {
    return {
      backend: 'memory',
      persistent: false,
      encryptedAtRest: Boolean(this.encryptionSecret)
    };
  }

  async ping() {
    return { ok: true, latencyMs: 0 };
  }

  _enforceExpiryMapCap(map, maxSize, now = Date.now()) {
    if (map.size < maxSize) return;
    for (const [k, exp] of map.entries()) {
      if (exp <= now) map.delete(k);
    }
    while (map.size >= maxSize) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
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
      if (this.users.size >= this.maxUsers) {
        this.pruneExpired();
        while (this.users.size >= this.maxUsers) {
          const oldestUid = this.users.keys().next().value;
          if (oldestUid === undefined) break;
          this.users.delete(oldestUid);
        }
      }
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
    for (const [k, entry] of this.patches.entries()) {
      if (entry.expiresAtMs && entry.expiresAtMs <= now) this.patches.delete(k);
    }
    for (const [k, entry] of this.shares.entries()) {
      if (entry.expiresAtMs && entry.expiresAtMs <= now) this.shares.delete(k);
    }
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
    return record;
  }

  getSlot(userId, requestedSlot) {
    const now = Date.now();
    this._pruneUserBucket(userId, now);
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
    this._pruneUserBucket(userId, now);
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
    this._pruneUserBucket(userId, now);
    this._maybeGlobalPrune(now);
    const uid = String(userId || 'default');
    const bucket = this.users.get(uid);
    if (!bucket) {
      return { dropped: 0 };
    }

    const raw = String(requestedSlot || '').trim().toLowerCase();
    if (raw === 'all' || raw === '*') {
      const count = bucket.slots.size;
      bucket.slots.clear();
      bucket.lastSlot = null;
      this.users.delete(uid);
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
    return { dropped: existed ? 1 : 0, slot: target };
  }

  async consumeOnce(key, ttlSec = 300) {
    const now = Date.now();
    const existingExp = this.onceKeys.get(key);
    if (existingExp && existingExp > now) {
      return false;
    }
    this._enforceExpiryMapCap(this.onceKeys, this.maxOnceKeys, now);
    this.onceKeys.set(key, now + Math.max(1, Number(ttlSec) || 300) * 1000);
    return true;
  }

  async revokeTokenId(jti, ttlSec = 30 * 24 * 3600) {
    if (!jti) return;
    const now = Date.now();
    this._enforceExpiryMapCap(this.revokedJtis, this.maxRevokedJtis, now);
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

  async savePatch(userId, patchInput, options = {}) {
    const uid = String(userId || 'default');
    const now = Date.now();
    this._maybeGlobalPrune(now);
    const sanitized = sanitizePatchInput(patchInput);
    if (!sanitized.diff && sanitized.untrackedFiles.length === 0) {
      throw new StorageError('STORAGE_EMPTY_PATCH', 'Patch contains no diff content or untracked files after filtering.');
    }
    const ttlMs = resolveTtlMs(options.ttlHours, this.ttlMs);
    const patchId = 'patch_' + crypto.randomBytes(12).toString('base64url');
    const expiresAtMs = now + ttlMs;
    const record = {
      patchId,
      ...sanitized,
      createdAt: new Date(now).toISOString(),
      expiresAtMs
    };
    const stored = encryptBucketPayload(record, this.encryptionSecret, uid);
    if (this.patches.size >= this.maxPatches) {
      this.pruneExpired(now);
      while (this.patches.size >= this.maxPatches) {
        const oldest = this.patches.keys().next().value;
        if (oldest === undefined) break;
        this.patches.delete(oldest);
      }
    }
    this.patches.set(`${uid}:${patchId}`, { userId: uid, patchId, expiresAtMs, stored });
    return {
      patchId,
      sha256: sanitized.sha256,
      byteSize: sanitized.byteSize,
      fileCount: sanitized.fileCount,
      skippedSensitiveFiles: sanitized.skippedSensitiveFiles,
      redactedCount: sanitized.redactedCount,
      redactedCategories: sanitized.redactedCategories,
      expiresAtMs
    };
  }

  async getPatch(userId, patchId) {
    const uid = String(userId || 'default');
    const pid = String(patchId || '').trim();
    if (!pid) return null;
    const key = `${uid}:${pid}`;
    const entry = this.patches.get(key);
    if (!entry) return null;
    if (entry.expiresAtMs && entry.expiresAtMs <= Date.now()) {
      this.patches.delete(key);
      return null;
    }
    const decrypted = decryptBucketPayload(entry.stored, this.encryptionSecret, uid);
    return decrypted || null;
  }

  async deletePatch(userId, patchId) {
    const uid = String(userId || 'default');
    const pid = String(patchId || '').trim();
    return this.patches.delete(`${uid}:${pid}`);
  }

  async createShare(userId, slotRecord, patchRecord = null, options = {}) {
    const uid = String(userId || 'default');
    const now = Date.now();
    this._maybeGlobalPrune(now);
    const shareId = crypto.randomBytes(6).toString('hex');
    const shareSecret = crypto.randomBytes(16).toString('hex');
    const shareCode = `sc_${shareId}_${shareSecret}`;
    const ttlMs = resolveShareTtlMs(options.ttlMinutes);
    const burnAfterRead = options.burnAfterRead !== false;
    const maxReads = burnAfterRead
      ? 1
      : Math.min(50, Math.max(1, Number(options.maxReads) || 5));
    const expiresAtMs = now + ttlMs;
    const enc = encryptShareBundle(
      { record: slotRecord, patch: patchRecord || null },
      shareSecret,
      this.encryptionSecret,
      shareId
    );
    if (this.shares.size >= this.maxShares) {
      this.pruneExpired(now);
      while (this.shares.size >= this.maxShares) {
        const oldest = this.shares.keys().next().value;
        if (oldest === undefined) break;
        this.shares.delete(oldest);
      }
    }
    this.shares.set(shareId, {
      ownerId: uid,
      slot: slotRecord.slot,
      burnAfterRead,
      maxReads,
      contextReads: 0,
      patchReads: 0,
      hasPatch: Boolean(patchRecord),
      createdAt: new Date(now).toISOString(),
      expiresAtMs,
      enc
    });
    return {
      shareCode,
      shareId,
      slot: slotRecord.slot,
      hasPatch: Boolean(patchRecord),
      burnAfterRead,
      maxReads,
      expiresAtMs
    };
  }

  async consumeShare(rawCode, { readType = 'context' } = {}) {
    const parsed = parseShareCode(rawCode);
    if (!parsed) return null;
    const entry = this.shares.get(parsed.shareId);
    if (!entry) return null;
    if (entry.expiresAtMs && entry.expiresAtMs <= Date.now()) {
      this.shares.delete(parsed.shareId);
      return null;
    }
    if (readType === 'patch') {
      if (!entry.hasPatch || entry.patchReads >= entry.maxReads) return null;
    } else {
      if (entry.contextReads >= entry.maxReads) return null;
    }
    const bundle = decryptShareBundle(entry.enc, parsed.shareSecret, this.encryptionSecret, parsed.shareId);
    if (!bundle) return null;

    if (readType === 'patch') {
      entry.patchReads += 1;
    } else {
      entry.contextReads += 1;
    }
    const fullyConsumed = entry.hasPatch
      ? entry.contextReads >= entry.maxReads && entry.patchReads >= entry.maxReads
      : entry.contextReads >= entry.maxReads;
    if (fullyConsumed) {
      this.shares.delete(parsed.shareId);
    }
    return {
      shareId: parsed.shareId,
      record: bundle.record,
      patch: bundle.patch,
      hasPatch: entry.hasPatch,
      burnAfterRead: entry.burnAfterRead,
      remainingReads: Math.max(0, entry.maxReads - (readType === 'patch' ? entry.patchReads : entry.contextReads))
    };
  }

  async revokeShare(userId, shareIdOrCode) {
    const uid = String(userId || 'default');
    const parsed = parseShareCode(shareIdOrCode);
    const shareId = parsed ? parsed.shareId : String(shareIdOrCode || '').trim();
    const entry = this.shares.get(shareId);
    if (!entry || entry.ownerId !== uid) return false;
    this.shares.delete(shareId);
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
    this.maxUsers =
      Number(options.maxUsers) > 0 ? Number(options.maxUsers) : DEFAULT_MAX_USERS;
    this.maxOnceKeys =
      Number(options.maxOnceKeys) > 0 ? Number(options.maxOnceKeys) : DEFAULT_MAX_ONCE_KEYS;
    this.maxRevokedJtis =
      Number(options.maxRevokedJtis) > 0 ? Number(options.maxRevokedJtis) : DEFAULT_MAX_REVOKED_JTIS;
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
    this.maxRetries =
      options.maxRetries !== undefined && Number.isFinite(Number(options.maxRetries))
        ? Math.max(0, Number(options.maxRetries))
        : REDIS_MAX_RETRIES;
    this.retryBaseMs =
      options.retryBaseMs !== undefined && Number.isFinite(Number(options.retryBaseMs))
        ? Math.max(0, Number(options.retryBaseMs))
        : REDIS_RETRY_BASE_MS;
    this.maxValueBytes =
      Number(options.maxValueBytes) > 0 ? Number(options.maxValueBytes) : MAX_REDIS_VALUE_BYTES;
    this.lockWaitMs =
      Number(options.lockWaitMs) > 0 ? Number(options.lockWaitMs) : REDIS_LOCK_MAX_WAIT_MS;
    this._localLocks = new Map();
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

  _lockKey(userId) {
    return `switchconvo:lock:${String(userId || 'default')}`;
  }

  async _withUserLock(userId, fn) {
    const uid = String(userId || 'default');
    const prev = this._localLocks.get(uid) || Promise.resolve();
    let releaseLocal;
    const current = new Promise((resolve) => {
      releaseLocal = resolve;
    });
    const tail = prev.then(() => current);
    this._localLocks.set(uid, tail);

    await prev;
    try {
      const lockKey = this._lockKey(uid);
      const lockToken = crypto.randomBytes(8).toString('hex');
      const deadline = Date.now() + this.lockWaitMs;
      let acquired = false;
      let attempt = 0;

      while (true) {
        const res = await this._cmd(['SET', lockKey, lockToken, 'NX', 'EX', REDIS_LOCK_TTL_SEC]);
        if (res === 'OK') {
          acquired = true;
          break;
        }
        if (Date.now() >= deadline) {
          throw new StorageError(
            'STORAGE_CONFLICT',
            'Concurrent update in progress for this vault. Please retry.'
          );
        }
        const delay = Math.min(250, 25 * Math.pow(2, Math.min(attempt, 4)));
        attempt++;
        await sleepMs(delay);
      }

      try {
        return await fn();
      } finally {
        if (acquired) {
          try {
            await this._cmd(['DEL', lockKey]);
          } catch (_unlockErr) {
            // Lock has a short TTL; avoid masking primary result or error
          }
        }
      }
    } finally {
      releaseLocal();
      if (this._localLocks.get(uid) === tail) {
        this._localLocks.delete(uid);
      }
    }
  }

  async _cmd(args) {
    const op = String(args && args[0] ? args[0] : '').toUpperCase();
    const isRead = op === 'GET';
    const maxAttempts = this.maxRetries + 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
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

      let res;
      try {
        res = await fetch(this.restUrl, fetchOpts);
      } catch (err) {
        const isTimeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
        const storageErr = new StorageError(
          isTimeout ? 'STORAGE_TIMEOUT' : 'STORAGE_UNAVAILABLE',
          isTimeout ? 'Redis request timed out' : 'Redis network request failed',
          { cause: err }
        );
        if (isRead && attempt + 1 < maxAttempts) {
          await sleepMs(this.retryBaseMs * Math.pow(2, attempt));
          continue;
        }
        throw storageErr;
      }

      if (!res.ok) {
        const status = res.status;
        if (status === 401 || status === 403) {
          throw new StorageError('STORAGE_AUTH_ERROR', `Redis authentication failed (${status})`);
        }
        if (status === 413) {
          throw new StorageError('STORAGE_PAYLOAD_TOO_LARGE', 'Redis rejected payload as too large (413)');
        }
        const isTransient = status === 429 || status === 502 || status === 503 || status === 504 || status === 500;
        const canRetry = isTransient && (isRead || status === 429 || status === 503);
        if (canRetry && attempt + 1 < maxAttempts) {
          await sleepMs(this.retryBaseMs * Math.pow(2, attempt));
          continue;
        }
        const code =
          status === 429
            ? 'STORAGE_RATE_LIMITED'
            : isTransient
              ? 'STORAGE_UNAVAILABLE'
              : 'STORAGE_UPSTREAM_ERROR';
        throw new StorageError(code, `Redis REST error: ${status}`);
      }

      let data;
      try {
        data = await res.json();
      } catch (err) {
        throw new StorageError('STORAGE_UPSTREAM_ERROR', 'Redis returned non-JSON response', { cause: err });
      }
      if (data && data.error) {
        throw new StorageError('STORAGE_COMMAND_ERROR', `Redis error: ${data.error}`);
      }
      return data ? data.result : null;
    }
    return null;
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

    let parsed;
    try {
      parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (err) {
      console.error('[switchconvo] Storage JSON parse error for user bucket:', String(userId || 'default').slice(0, 12));
      throw new StorageError('STORAGE_CORRUPT_DATA', 'Stored vault payload is not valid JSON', { cause: err });
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      console.error('[switchconvo] Storage invalid structure for user bucket:', String(userId || 'default').slice(0, 12));
      throw new StorageError('STORAGE_CORRUPT_DATA', 'Stored vault payload has invalid structure');
    }

    const decrypted = decryptBucketPayload(parsed, this.encryptionSecret, userId);
    if (!decrypted || typeof decrypted !== 'object' || Array.isArray(decrypted)) {
      const reason =
        parsed.__enc === 'aes-256-gcm-v1' && !this.encryptionSecret
          ? 'Encrypted vault cannot be read because no encryption key is configured'
          : 'Failed to decrypt stored vault payload (key mismatch or corrupted data)';
      console.error('[switchconvo] Storage decryption failed:', reason);
      throw new StorageError('STORAGE_DECRYPTION_FAILED', reason);
    }

    const pruned = this._pruneAndQuotaBucket(decrypted);
    if (pruned.changed) {
      await this._saveBucket(userId, pruned);
    }
    return { lastSlot: pruned.lastSlot, slots: pruned.slots };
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
    const serialized = JSON.stringify(stored);
    if (Buffer.byteLength(serialized, 'utf8') > this.maxValueBytes) {
      throw new StorageError(
        'STORAGE_PAYLOAD_TOO_LARGE',
        'Vault payload exceeds maximum storage size limit. Drop older slots or reduce conversation size.'
      );
    }
    await this._cmd(['SET', this._key(userId), serialized, 'EX', ttlSec]);
  }

  async saveSlot(userId, input, saveOptions = {}) {
    return this._withUserLock(userId, async () => {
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
    });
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
    return this._withUserLock(userId, async () => {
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
    });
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
    return this._withUserLock(userId, async () => {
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
    });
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

  _patchKey(userId, patchId) {
    return `switchconvo:patch:${String(userId || 'default')}:${String(patchId)}`;
  }

  _shareKey(shareId) {
    return `switchconvo:share:${String(shareId)}`;
  }

  async savePatch(userId, patchInput, options = {}) {
    const uid = String(userId || 'default');
    const now = Date.now();
    const sanitized = sanitizePatchInput(patchInput);
    if (!sanitized.diff && sanitized.untrackedFiles.length === 0) {
      throw new StorageError('STORAGE_EMPTY_PATCH', 'Patch contains no diff content or untracked files after filtering.');
    }
    const ttlMs = resolveTtlMs(options.ttlHours, this.ttlMs);
    const ttlSec = Math.max(60, Math.ceil(ttlMs / 1000));
    const patchId = 'patch_' + crypto.randomBytes(12).toString('base64url');
    const expiresAtMs = now + ttlMs;
    const record = {
      patchId,
      ...sanitized,
      createdAt: new Date(now).toISOString(),
      expiresAtMs
    };
    const stored = encryptBucketPayload(record, this.encryptionSecret, uid);
    const serialized = JSON.stringify(stored);
    if (Buffer.byteLength(serialized, 'utf8') > this.maxValueBytes) {
      throw new StorageError(
        'STORAGE_PAYLOAD_TOO_LARGE',
        'Encrypted patch exceeds Redis maximum storage size limit.'
      );
    }
    await this._cmd(['SET', this._patchKey(uid, patchId), serialized, 'EX', ttlSec]);
    return {
      patchId,
      sha256: sanitized.sha256,
      byteSize: sanitized.byteSize,
      fileCount: sanitized.fileCount,
      skippedSensitiveFiles: sanitized.skippedSensitiveFiles,
      redactedCount: sanitized.redactedCount,
      redactedCategories: sanitized.redactedCategories,
      expiresAtMs
    };
  }

  async getPatch(userId, patchId) {
    const uid = String(userId || 'default');
    const pid = String(patchId || '').trim();
    if (!pid) return null;
    const raw = await this._cmd(['GET', this._patchKey(uid, pid)]);
    if (!raw) return null;
    let parsed;
    try {
      parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (_err) {
      return null;
    }
    const decrypted = decryptBucketPayload(parsed, this.encryptionSecret, uid);
    if (!decrypted || (decrypted.expiresAtMs && decrypted.expiresAtMs <= Date.now())) {
      return null;
    }
    return decrypted;
  }

  async deletePatch(userId, patchId) {
    const uid = String(userId || 'default');
    const pid = String(patchId || '').trim();
    if (!pid) return false;
    const res = await this._cmd(['DEL', this._patchKey(uid, pid)]);
    return Number(res) > 0;
  }

  async createShare(userId, slotRecord, patchRecord = null, options = {}) {
    const uid = String(userId || 'default');
    const now = Date.now();
    const shareId = crypto.randomBytes(6).toString('hex');
    const shareSecret = crypto.randomBytes(16).toString('hex');
    const shareCode = `sc_${shareId}_${shareSecret}`;
    const ttlMs = resolveShareTtlMs(options.ttlMinutes);
    const ttlSec = Math.max(60, Math.ceil(ttlMs / 1000));
    const burnAfterRead = options.burnAfterRead !== false;
    const maxReads = burnAfterRead
      ? 1
      : Math.min(50, Math.max(1, Number(options.maxReads) || 5));
    const expiresAtMs = now + ttlMs;
    const enc = encryptShareBundle(
      { record: slotRecord, patch: patchRecord || null },
      shareSecret,
      this.encryptionSecret,
      shareId
    );
    const stored = {
      ownerId: uid,
      slot: slotRecord.slot,
      burnAfterRead,
      maxReads,
      contextReads: 0,
      patchReads: 0,
      hasPatch: Boolean(patchRecord),
      createdAt: new Date(now).toISOString(),
      expiresAtMs,
      enc
    };
    const serialized = JSON.stringify(stored);
    if (Buffer.byteLength(serialized, 'utf8') > this.maxValueBytes) {
      throw new StorageError(
        'STORAGE_PAYLOAD_TOO_LARGE',
        'Shared handoff bundle exceeds Redis maximum storage size limit.'
      );
    }
    await this._cmd(['SET', this._shareKey(shareId), serialized, 'EX', ttlSec]);
    return {
      shareCode,
      shareId,
      slot: slotRecord.slot,
      hasPatch: Boolean(patchRecord),
      burnAfterRead,
      maxReads,
      expiresAtMs
    };
  }

  async consumeShare(rawCode, { readType = 'context' } = {}) {
    const parsed = parseShareCode(rawCode);
    if (!parsed) return null;
    return this._withUserLock(`share:${parsed.shareId}`, async () => {
      const key = this._shareKey(parsed.shareId);
      const raw = await this._cmd(['GET', key]);
      if (!raw) return null;
      let entry;
      try {
        entry = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch (_err) {
        return null;
      }
      if (!entry || (entry.expiresAtMs && entry.expiresAtMs <= Date.now())) {
        await this._cmd(['DEL', key]);
        return null;
      }
      if (readType === 'patch') {
        if (!entry.hasPatch || entry.patchReads >= entry.maxReads) return null;
      } else {
        if (entry.contextReads >= entry.maxReads) return null;
      }
      const bundle = decryptShareBundle(entry.enc, parsed.shareSecret, this.encryptionSecret, parsed.shareId);
      if (!bundle) return null;

      if (readType === 'patch') {
        entry.patchReads += 1;
      } else {
        entry.contextReads += 1;
      }
      const fullyConsumed = entry.hasPatch
        ? entry.contextReads >= entry.maxReads && entry.patchReads >= entry.maxReads
        : entry.contextReads >= entry.maxReads;

      if (fullyConsumed) {
        await this._cmd(['DEL', key]);
      } else {
        const remainingSec = Math.max(30, Math.ceil((entry.expiresAtMs - Date.now()) / 1000));
        await this._cmd(['SET', key, JSON.stringify(entry), 'EX', remainingSec]);
      }

      return {
        shareId: parsed.shareId,
        record: bundle.record,
        patch: bundle.patch,
        hasPatch: entry.hasPatch,
        burnAfterRead: entry.burnAfterRead,
        remainingReads: Math.max(0, entry.maxReads - (readType === 'patch' ? entry.patchReads : entry.contextReads))
      };
    });
  }

  async revokeShare(userId, shareIdOrCode) {
    const uid = String(userId || 'default');
    const parsed = parseShareCode(shareIdOrCode);
    const shareId = parsed ? parsed.shareId : String(shareIdOrCode || '').trim();
    if (!shareId) return false;
    const key = this._shareKey(shareId);
    const raw = await this._cmd(['GET', key]);
    if (!raw) return false;
    let entry;
    try {
      entry = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (_err) {
      return false;
    }
    if (!entry || entry.ownerId !== uid) return false;
    await this._cmd(['DEL', key]);
    return true;
  }

  async ping() {
    const start = Date.now();
    const res = await this._cmd(['PING']);
    return {
      ok: res === 'PONG' || Boolean(res),
      latencyMs: Date.now() - start
    };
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

  if (restUrl && restToken) {
    return new RedisSlotStore({ ...options, restUrl, restToken });
  }
  return new SlotStore(options);
}

module.exports = {
  SlotStore,
  RedisSlotStore,
  StorageError,
  createSlotStore,
  encryptBucketPayload,
  decryptBucketPayload,
  encryptShareBundle,
  decryptShareBundle,
  parseShareCode,
  DEFAULT_TTL_MS
};
