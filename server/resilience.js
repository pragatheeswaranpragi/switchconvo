const crypto = require('crypto');

function sleepMs(ms) {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    if (typeof t.unref === 'function') t.unref();
  });
}

function sha256Hex(input) {
  return crypto
    .createHash('sha256')
    .update(typeof input === 'string' ? input : JSON.stringify(input || ''))
    .digest('hex');
}

/**
 * 01 · Rate Limiting — Multi-tier Sliding Window / Token Bucket limiter
 * Supports per-IP and per-user quotas, standard X-RateLimit-* headers,
 * and optional distributed store backing with graceful in-memory fallback.
 */
class TieredRateLimiter {
  constructor(options = {}) {
    this.tiers = {
      mcp_read: { windowMs: 60_000, max: Number(options.mcpReadPerMin) || 120 },
      mcp_write: { windowMs: 60_000, max: Number(options.mcpWritePerMin) || 60 },
      patch_upload: { windowMs: 60_000, max: Number(options.patchUploadPerMin) || 30 },
      share_consume: { windowMs: 60_000, max: Number(options.shareConsumePerMin) || 30 },
      auth: { windowMs: 60_000, max: Number(options.authPerMin) || 20 },
      ...(options.tiers || {})
    };
    this.maxKeys = Number(options.maxKeys) > 0 ? Number(options.maxKeys) : 5000;
    this.buckets = new Map(); // key -> number[] timestamps
    this.store = options.store || null;
  }

  _pruneIfNeeded(cutoff) {
    if (this.buckets.size < this.maxKeys) return;
    for (const [k, list] of this.buckets.entries()) {
      if (list.every((ts) => ts <= cutoff)) this.buckets.delete(k);
    }
    while (this.buckets.size >= this.maxKeys) {
      const oldest = this.buckets.keys().next().value;
      if (oldest === undefined) break;
      this.buckets.delete(oldest);
    }
  }

  checkSync(tierName, subjectKey, now = Date.now()) {
    const tier = this.tiers[tierName] || { windowMs: 60_000, max: 60 };
    const key = `${tierName}:${subjectKey}`;
    const cutoff = now - tier.windowMs;
    const prev = this.buckets.get(key) || [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= tier.max) {
      this.buckets.set(key, active);
      const resetMs = active[0] + tier.windowMs;
      const retryAfterSec = Math.max(1, Math.ceil((resetMs - now) / 1000));
      return {
        allowed: false,
        limit: tier.max,
        remaining: 0,
        resetEpochSec: Math.ceil(resetMs / 1000),
        retryAfterSec
      };
    }

    active.push(now);
    this.buckets.set(key, active);
    this._pruneIfNeeded(cutoff);
    const resetMs = active[0] + tier.windowMs;
    return {
      allowed: true,
      limit: tier.max,
      remaining: Math.max(0, tier.max - active.length),
      resetEpochSec: Math.ceil(resetMs / 1000),
      retryAfterSec: 0
    };
  }

  async check(tierName, subjectKey, now = Date.now()) {
    const tier = this.tiers[tierName] || { windowMs: 60_000, max: 60 };
    if (this.store && typeof this.store.incrementRateLimit === 'function') {
      try {
        const windowSec = Math.max(1, Math.ceil(tier.windowMs / 1000));
        const windowBucket = Math.floor(now / tier.windowMs);
        const distKey = `${tierName}:${subjectKey}:${windowBucket}`;
        const count = await this.store.incrementRateLimit(distKey, windowSec);
        if (Number.isFinite(count) && count > 0) {
          const resetMs = (windowBucket + 1) * tier.windowMs;
          const allowed = count <= tier.max;
          return {
            allowed,
            limit: tier.max,
            remaining: Math.max(0, tier.max - count),
            resetEpochSec: Math.ceil(resetMs / 1000),
            retryAfterSec: allowed ? 0 : Math.max(1, Math.ceil((resetMs - now) / 1000))
          };
        }
      } catch (_err) {
        // Fall back to local sliding window if distributed counter fails
      }
    }
    return this.checkSync(tierName, subjectKey, now);
  }

  toHeaders(result) {
    if (!result) return {};
    const headers = {
      'X-RateLimit-Limit': String(result.limit),
      'X-RateLimit-Remaining': String(result.remaining),
      'X-RateLimit-Reset': String(result.resetEpochSec)
    };
    if (!result.allowed && result.retryAfterSec) {
      headers['Retry-After'] = String(result.retryAfterSec);
    }
    return headers;
  }
}

/**
 * 02 · Retry & Fault Tolerance — Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN)
 */
class CircuitBreaker {
  constructor(options = {}) {
    this.name = options.name || 'default';
    this.failureThreshold = Number(options.failureThreshold) > 0 ? Number(options.failureThreshold) : 5;
    this.resetTimeoutMs = Number(options.resetTimeoutMs) > 0 ? Number(options.resetTimeoutMs) : 15_000;
    this.halfOpenMaxSuccesses = Number(options.halfOpenMaxSuccesses) > 0 ? Number(options.halfOpenMaxSuccesses) : 2;
    this.onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : null;

    this.state = 'CLOSED';
    this.consecutiveFailures = 0;
    this.halfOpenSuccesses = 0;
    this.openedAtMs = 0;
    this.totalTrips = 0;
  }

  _transition(nextState) {
    if (this.state === nextState) return;
    const prev = this.state;
    this.state = nextState;
    if (nextState === 'OPEN') {
      this.openedAtMs = Date.now();
      this.halfOpenSuccesses = 0;
      this.totalTrips += 1;
    } else if (nextState === 'HALF_OPEN') {
      this.halfOpenSuccesses = 0;
    } else if (nextState === 'CLOSED') {
      this.consecutiveFailures = 0;
      this.halfOpenSuccesses = 0;
    }
    if (this.onStateChange) {
      try {
        this.onStateChange(this.name, prev, nextState);
      } catch (_err) {
        // Never let observer callback break breaker
      }
    }
  }

  canExecute(now = Date.now()) {
    if (this.state === 'CLOSED') return true;
    if (this.state === 'OPEN') {
      if (now - this.openedAtMs >= this.resetTimeoutMs) {
        this._transition('HALF_OPEN');
        return true;
      }
      return false;
    }
    // HALF_OPEN permits probe traffic
    return true;
  }

  recordSuccess() {
    if (this.state === 'HALF_OPEN') {
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= this.halfOpenMaxSuccesses) {
        this._transition('CLOSED');
      }
      return;
    }
    this.consecutiveFailures = 0;
  }

  recordFailure() {
    if (this.state === 'HALF_OPEN') {
      this._transition('OPEN');
      return;
    }
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.failureThreshold) {
      this._transition('OPEN');
    }
  }

  getSnapshot() {
    return {
      name: this.name,
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      totalTrips: this.totalTrips,
      openedAt: this.openedAtMs ? new Date(this.openedAtMs).toISOString() : null
    };
  }
}

/**
 * Full-jitter exponential backoff delay calculation (prevents thundering herds).
 */
function computeJitteredBackoffMs(attempt, baseMs = 100, maxMs = 4000) {
  const cap = Math.min(maxMs, baseMs * Math.pow(2, Math.max(0, attempt)));
  if (cap <= 0) return 0;
  return Math.floor(Math.random() * cap);
}

/**
 * 03 · Caching — Bounded TTL LRU Cache + Singleflight request coalescing
 */
class BoundedTTLCache {
  constructor(options = {}) {
    this.maxEntries = Number(options.maxEntries) > 0 ? Number(options.maxEntries) : 256;
    this.ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : 10_000;
    this.map = new Map(); // key -> { value, expiresAtMs }
    this.inflight = new Map(); // key -> Promise
    this.stats = { hits: 0, misses: 0, sets: 0, invalidations: 0, evictions: 0, coalesced: 0 };
  }

  get(key, now = Date.now()) {
    const entry = this.map.get(key);
    if (!entry) {
      this.stats.misses += 1;
      return undefined;
    }
    if (entry.expiresAtMs <= now) {
      this.map.delete(key);
      this.stats.misses += 1;
      return undefined;
    }
    // Refresh LRU order
    this.map.delete(key);
    this.map.set(key, entry);
    this.stats.hits += 1;
    return entry.value;
  }

  set(key, value, ttlMs = this.ttlMs, now = Date.now()) {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
        this.stats.evictions += 1;
      }
    }
    this.map.set(key, { value, expiresAtMs: now + ttlMs });
    this.stats.sets += 1;
  }

  delete(key) {
    if (this.map.delete(key)) {
      this.stats.invalidations += 1;
    }
  }

  clear() {
    this.map.clear();
  }

  async getOrLoad(key, loaderFn, ttlMs = this.ttlMs) {
    const cached = this.get(key);
    if (cached !== undefined) return cached;

    if (this.inflight.has(key)) {
      this.stats.coalesced += 1;
      return this.inflight.get(key);
    }

    const promise = Promise.resolve()
      .then(() => loaderFn())
      .then((val) => {
        if (val !== undefined) {
          this.set(key, val, ttlMs);
        }
        return val;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  getStats() {
    const total = this.stats.hits + this.stats.misses;
    return {
      ...this.stats,
      size: this.map.size,
      maxEntries: this.maxEntries,
      hitRate: total > 0 ? Number((this.stats.hits / total).toFixed(4)) : 0
    };
  }
}

/**
 * 04 · Async Processing — Bounded concurrency runner & timeout wrapper
 */
async function runWithConcurrency(items, concurrency, workerFn) {
  const limit = Math.max(1, Number(concurrency) || 1);
  const results = new Array(items.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await workerFn(items[idx], idx);
    }
  }

  const workers = [];
  const count = Math.min(limit, items.length);
  for (let i = 0; i < count; i++) {
    workers.push(worker());
  }
  await Promise.all(workers);
  return results;
}

function withTimeout(promise, timeoutMs, errorMessage = 'Operation timed out') {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise;
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(errorMessage);
      err.code = 'OPERATION_TIMEOUT';
      reject(err);
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

/**
 * 05 · Scalability — Load Shedding & Graceful Drain Controller
 */
class LoadShedder {
  constructor(options = {}) {
    this.maxConcurrent = Number(options.maxConcurrent) > 0 ? Number(options.maxConcurrent) : 250;
    this.inFlight = 0;
    this.peakInFlight = 0;
    this.shedCount = 0;
    this.draining = false;
  }

  tryAcquire() {
    if (this.draining || this.inFlight >= this.maxConcurrent) {
      this.shedCount += 1;
      return {
        acquired: false,
        reason: this.draining ? 'draining' : 'overloaded',
        retryAfterSec: this.draining ? 2 : 1
      };
    }
    this.inFlight += 1;
    if (this.inFlight > this.peakInFlight) this.peakInFlight = this.inFlight;
    return { acquired: true };
  }

  release() {
    if (this.inFlight > 0) this.inFlight -= 1;
  }

  startDraining() {
    this.draining = true;
  }

  getSnapshot() {
    return {
      inFlight: this.inFlight,
      peakInFlight: this.peakInFlight,
      maxConcurrent: this.maxConcurrent,
      shedCount: this.shedCount,
      draining: this.draining
    };
  }
}

/**
 * 09 · Idempotency & State — Request/Tool Idempotency Manager
 * Detects exact replays (returns cached result) and payload mismatches (409 Conflict).
 */
class IdempotencyManager {
  constructor(options = {}) {
    this.ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : 10 * 60 * 1000; // 10 min
    this.maxEntries = Number(options.maxEntries) > 0 ? Number(options.maxEntries) : 2000;
    this.store = options.store || null;
    this.entries = new Map(); // scopedKey -> { fingerprint, status, value, expiresAtMs }
    this.inflight = new Map(); // scopedKey -> { fingerprint, promise }
  }

  _scopedKey(userId, rawKey) {
    const cleanKey = String(rawKey || '').trim().slice(0, 128);
    if (!cleanKey) return '';
    return `${String(userId || 'default')}:${cleanKey}`;
  }

  _prune(now = Date.now()) {
    if (this.entries.size < this.maxEntries) return;
    for (const [k, v] of this.entries.entries()) {
      if (v.expiresAtMs <= now) this.entries.delete(k);
    }
    while (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  async execute(userId, rawKey, payloadForHash, fn) {
    const scopedKey = this._scopedKey(userId, rawKey);
    if (!scopedKey) {
      const result = await fn();
      return { replayed: false, conflict: false, result };
    }

    const fingerprint = sha256Hex(payloadForHash);
    const now = Date.now();

    // 1. Check local cache
    const local = this.entries.get(scopedKey);
    if (local && local.expiresAtMs > now) {
      if (local.fingerprint !== fingerprint) {
        return { replayed: false, conflict: true, result: null };
      }
      return { replayed: true, conflict: false, result: local.result };
    }

    // 2. Check distributed store if available
    if (this.store && typeof this.store.getIdempotency === 'function') {
      try {
        const remote = await this.store.getIdempotency(scopedKey);
        if (remote) {
          if (remote.fingerprint !== fingerprint) {
            return { replayed: false, conflict: true, result: null };
          }
          this.entries.set(scopedKey, {
            fingerprint: remote.fingerprint,
            result: remote.result,
            expiresAtMs: now + this.ttlMs
          });
          return { replayed: true, conflict: false, result: remote.result };
        }
      } catch (_err) {
        // Proceed with local execution if remote idempotency lookup fails
      }
    }

    // 3. Coalesce concurrent identical idempotent calls
    const active = this.inflight.get(scopedKey);
    if (active) {
      if (active.fingerprint !== fingerprint) {
        return { replayed: false, conflict: true, result: null };
      }
      const res = await active.promise;
      return { replayed: true, conflict: false, result: res };
    }

    const promise = Promise.resolve().then(() => fn());
    this.inflight.set(scopedKey, { fingerprint, promise });

    try {
      const result = await promise;
      this._prune(now);
      this.entries.set(scopedKey, {
        fingerprint,
        result,
        expiresAtMs: now + this.ttlMs
      });
      if (this.store && typeof this.store.setIdempotency === 'function') {
        try {
          await this.store.setIdempotency(scopedKey, { fingerprint, result }, Math.ceil(this.ttlMs / 1000));
        } catch (_err) {
          // Non-fatal
        }
      }
      return { replayed: false, conflict: false, result };
    } finally {
      this.inflight.delete(scopedKey);
    }
  }
}

module.exports = {
  sleepMs,
  sha256Hex,
  TieredRateLimiter,
  CircuitBreaker,
  computeJitteredBackoffMs,
  BoundedTTLCache,
  runWithConcurrency,
  withTimeout,
  LoadShedder,
  IdempotencyManager
};
