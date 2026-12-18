const crypto = require('crypto');

const LOG_LEVELS = { silent: 0, error: 1, warn: 2, info: 3, debug: 4 };
const MAX_LATENCY_SAMPLES = 512;

function resolveLogLevel(explicit) {
  const raw = String(explicit || process.env.SWITCHCONVO_LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'error' : 'info'))
    .trim()
    .toLowerCase();
  return LOG_LEVELS[raw] !== undefined ? raw : 'info';
}

function scrubLogValue(val) {
  if (typeof val !== 'string') return val;
  return val
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/sc_[a-f0-9]{8,32}_[a-f0-9]{16,64}/gi, 'sc_[REDACTED]');
}

function sanitizeFields(fields) {
  if (!fields || typeof fields !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    const lower = k.toLowerCase();
    if (lower.includes('secret') || lower.includes('token') || lower.includes('password') || lower === 'authorization') {
      out[k] = '[REDACTED]';
    } else if (typeof v === 'string') {
      out[k] = scrubLogValue(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * 07 · Observability — Structured JSON Logger with correlation IDs
 */
class StructuredLogger {
  constructor(options = {}) {
    this.service = options.service || 'switchconvo-mcp';
    this.instanceId = options.instanceId || crypto.randomBytes(4).toString('hex');
    this.level = resolveLogLevel(options.level);
    this.sink = typeof options.sink === 'function' ? options.sink : null;
  }

  _emit(level, event, fields = {}) {
    if (LOG_LEVELS[level] > LOG_LEVELS[this.level]) return;
    const record = {
      ts: new Date().toISOString(),
      level,
      service: this.service,
      instance: this.instanceId,
      event,
      ...sanitizeFields(fields)
    };
    if (this.sink) {
      this.sink(record);
      return;
    }
    const line = JSON.stringify(record);
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.log(line);
  }

  debug(event, fields) {
    this._emit('debug', event, fields);
  }

  info(event, fields) {
    this._emit('info', event, fields);
  }

  warn(event, fields) {
    this._emit('warn', event, fields);
  }

  error(event, fields) {
    this._emit('error', event, fields);
  }

  audit(action, fields = {}) {
    this._emit('info', `audit.${action}`, { audit: true, ...fields });
  }
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

/**
 * 06 & 07 · Observability + Token & Cost Metrics Registry
 * Tracks HTTP/MCP counters, latency percentiles, cache/breaker stats,
 * idempotency hits, rate limit rejections, and token/cost accounting.
 */
class MetricsRegistry {
  constructor(options = {}) {
    this.startedAtMs = Date.now();
    this.instanceId = options.instanceId || crypto.randomBytes(4).toString('hex');
    this.httpRequests = new Map(); // "METHOD /route STATUS" -> count
    this.toolCalls = new Map(); // "tool:ok|error" -> count
    this.latenciesMs = [];
    this.toolLatenciesMs = new Map(); // tool -> number[]
    this.counters = {
      rateLimitRejected: 0,
      loadShedRejected: 0,
      idempotencyReplayed: 0,
      idempotencyConflicts: 0,
      circuitBreakerTrips: 0,
      authFailures: 0,
      secretsRedacted: 0,
      tokensIngested: 0,
      tokensServed: 0,
      tokensTrimmed: 0,
      patchBytesOffloaded: 0
    };
    this.perUserTokens = new Map(); // userId -> { ingested, served, calls }
    this.maxTrackedUsers = 1000;
  }

  recordHttp(method, route, statusCode, durationMs) {
    const key = `${method} ${route} ${statusCode}`;
    this.httpRequests.set(key, (this.httpRequests.get(key) || 0) + 1);
    if (Number.isFinite(durationMs) && durationMs >= 0) {
      this.latenciesMs.push(durationMs);
      if (this.latenciesMs.length > MAX_LATENCY_SAMPLES) {
        this.latenciesMs.shift();
      }
    }
  }

  recordToolCall(toolName, isError, durationMs) {
    const key = `${toolName}:${isError ? 'error' : 'ok'}`;
    this.toolCalls.set(key, (this.toolCalls.get(key) || 0) + 1);
    if (Number.isFinite(durationMs) && durationMs >= 0) {
      let samples = this.toolLatenciesMs.get(toolName);
      if (!samples) {
        samples = [];
        this.toolLatenciesMs.set(toolName, samples);
      }
      samples.push(durationMs);
      if (samples.length > MAX_LATENCY_SAMPLES) samples.shift();
    }
  }

  recordTokens(userId, { ingested = 0, served = 0, trimmed = 0, patchBytes = 0 } = {}) {
    if (ingested > 0) this.counters.tokensIngested += ingested;
    if (served > 0) this.counters.tokensServed += served;
    if (trimmed > 0) this.counters.tokensTrimmed += trimmed;
    if (patchBytes > 0) this.counters.patchBytesOffloaded += patchBytes;

    const uid = String(userId || 'default');
    let entry = this.perUserTokens.get(uid);
    if (!entry) {
      if (this.perUserTokens.size >= this.maxTrackedUsers) {
        const oldest = this.perUserTokens.keys().next().value;
        if (oldest !== undefined) this.perUserTokens.delete(oldest);
      }
      entry = { ingested: 0, served: 0, calls: 0 };
      this.perUserTokens.set(uid, entry);
    }
    entry.ingested += ingested;
    entry.served += served;
    entry.calls += 1;
  }

  getUserTokenUsage(userId) {
    const entry = this.perUserTokens.get(String(userId || 'default'));
    return entry ? { ...entry } : { ingested: 0, served: 0, calls: 0 };
  }

  increment(counterName, delta = 1) {
    if (Object.prototype.hasOwnProperty.call(this.counters, counterName)) {
      this.counters[counterName] += delta;
    }
  }

  getSnapshot(extras = {}) {
    const sorted = [...this.latenciesMs].sort((a, b) => a - b);
    const toolLatencySummary = {};
    for (const [tool, arr] of this.toolLatenciesMs.entries()) {
      const s = [...arr].sort((a, b) => a - b);
      toolLatencySummary[tool] = {
        count: s.length,
        p50Ms: percentile(s, 50),
        p95Ms: percentile(s, 95),
        p99Ms: percentile(s, 99)
      };
    }

    const totalHttp = Array.from(this.httpRequests.values()).reduce((a, b) => a + b, 0);
    return {
      instanceId: this.instanceId,
      uptimeSec: Math.floor((Date.now() - this.startedAtMs) / 1000),
      http: {
        totalRequests: totalHttp,
        byRouteStatus: Object.fromEntries(this.httpRequests.entries()),
        latencyMs: {
          samples: sorted.length,
          p50: percentile(sorted, 50),
          p95: percentile(sorted, 95),
          p99: percentile(sorted, 99)
        }
      },
      mcp: {
        toolCalls: Object.fromEntries(this.toolCalls.entries()),
        toolLatencyMs: toolLatencySummary
      },
      tokens: {
        ingested: this.counters.tokensIngested,
        served: this.counters.tokensServed,
        trimmed: this.counters.tokensTrimmed,
        patchBytesOffloaded: this.counters.patchBytesOffloaded,
        estimatedTokensSavedByPatches: Math.ceil(this.counters.patchBytesOffloaded / 4),
        activeTrackedUsers: this.perUserTokens.size
      },
      resilience: {
        rateLimitRejected: this.counters.rateLimitRejected,
        loadShedRejected: this.counters.loadShedRejected,
        idempotencyReplayed: this.counters.idempotencyReplayed,
        idempotencyConflicts: this.counters.idempotencyConflicts,
        circuitBreakerTrips: this.counters.circuitBreakerTrips,
        authFailures: this.counters.authFailures,
        secretsRedacted: this.counters.secretsRedacted
      },
      ...extras
    };
  }

  toPrometheusText(extras = {}) {
    const snap = this.getSnapshot(extras);
    const lines = [
      '# HELP switchconvo_uptime_seconds Process uptime in seconds',
      '# TYPE switchconvo_uptime_seconds gauge',
      `switchconvo_uptime_seconds ${snap.uptimeSec}`,
      '# HELP switchconvo_http_requests_total Total HTTP requests',
      '# TYPE switchconvo_http_requests_total counter',
      `switchconvo_http_requests_total ${snap.http.totalRequests}`,
      '# HELP switchconvo_http_latency_ms HTTP request latency percentiles in milliseconds',
      '# TYPE switchconvo_http_latency_ms gauge',
      `switchconvo_http_latency_ms{quantile="0.5"} ${snap.http.latencyMs.p50}`,
      `switchconvo_http_latency_ms{quantile="0.95"} ${snap.http.latencyMs.p95}`,
      `switchconvo_http_latency_ms{quantile="0.99"} ${snap.http.latencyMs.p99}`,
      '# HELP switchconvo_tokens_total Total tokens processed by SwitchConvo',
      '# TYPE switchconvo_tokens_total counter',
      `switchconvo_tokens_total{direction="ingested"} ${snap.tokens.ingested}`,
      `switchconvo_tokens_total{direction="served"} ${snap.tokens.served}`,
      `switchconvo_tokens_total{direction="trimmed"} ${snap.tokens.trimmed}`,
      '# HELP switchconvo_rate_limit_rejected_total Requests rejected by rate limiter',
      '# TYPE switchconvo_rate_limit_rejected_total counter',
      `switchconvo_rate_limit_rejected_total ${snap.resilience.rateLimitRejected}`,
      '# HELP switchconvo_load_shed_rejected_total Requests shed due to overload or draining',
      '# TYPE switchconvo_load_shed_rejected_total counter',
      `switchconvo_load_shed_rejected_total ${snap.resilience.loadShedRejected}`,
      '# HELP switchconvo_idempotency_replayed_total Idempotent requests served from replay cache',
      '# TYPE switchconvo_idempotency_replayed_total counter',
      `switchconvo_idempotency_replayed_total ${snap.resilience.idempotencyReplayed}`,
      '# HELP switchconvo_circuit_breaker_trips_total Total circuit breaker open transitions',
      '# TYPE switchconvo_circuit_breaker_trips_total counter',
      `switchconvo_circuit_breaker_trips_total ${snap.resilience.circuitBreakerTrips}`
    ];

    for (const [k, count] of Object.entries(snap.mcp.toolCalls)) {
      const [tool, outcome] = k.split(':');
      lines.push(`switchconvo_mcp_tool_calls_total{tool="${tool}",outcome="${outcome}"} ${count}`);
    }

    if (snap.load) {
      lines.push('# HELP switchconvo_inflight_requests Current in-flight HTTP requests');
      lines.push('# TYPE switchconvo_inflight_requests gauge');
      lines.push(`switchconvo_inflight_requests ${snap.load.inFlight}`);
    }

    if (snap.storage && snap.storage.cache) {
      lines.push('# HELP switchconvo_cache_hit_rate Storage read-through cache hit rate');
      lines.push('# TYPE switchconvo_cache_hit_rate gauge');
      lines.push(`switchconvo_cache_hit_rate ${snap.storage.cache.hitRate}`);
    }

    return lines.join('\n') + '\n';
  }
}

function formatServerTiming(totalMs, extraParts = []) {
  const parts = [`total;dur=${Number(totalMs).toFixed(2)}`];
  for (const p of extraParts) {
    if (p) parts.push(p);
  }
  return parts.join(', ');
}

function normalizeMetricRoute(pathname) {
  if (!pathname) return '/';
  if (pathname.startsWith('/api/patches/')) return '/api/patches/:id';
  if (pathname.startsWith('/api/shares/')) return '/api/shares/:code/patch';
  if (pathname.startsWith('/oauth/callback/')) return '/oauth/callback/:provider';
  if (pathname.startsWith('/oauth/login/')) return '/oauth/login/:provider';
  if (pathname.startsWith('/assets/')) return '/assets/*';
  return pathname;
}

module.exports = {
  StructuredLogger,
  MetricsRegistry,
  formatServerTiming,
  normalizeMetricRoute
};
