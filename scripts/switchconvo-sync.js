#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const Core = require('../shared/handoff-core');

const DEFAULT_DEBOUNCE_MS = 1500;
const MAX_UNTRACKED_SYNC_FILES = 10;
const MAX_UNTRACKED_SYNC_BYTES = 16 * 1024;
const MAX_DIFF_BYTES = 512 * 1024;

const IGNORED_PATH_PATTERNS = [
  /(^|\/)(\.git|node_modules|dist|build|\.next|\.cache|coverage|renders)(\/|$)/i,
  /\.(swp|swo|tmp|bak|log|pyc|o|obj|exe|dll|so|dylib|png|jpg|jpeg|gif|webp|ico|mp4|mov|zip|tar|gz)$/i,
  /(^|\/)(\.DS_Store|Thumbs\.db)$/i
];

function normalizePath(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/^\/+/, '');
}

function shouldIgnorePath(relPath) {
  const norm = normalizePath(relPath);
  if (!norm) return true;
  if (Core.isSensitivePath(norm)) return true;
  for (let i = 0; i < IGNORED_PATH_PATTERNS.length; i++) {
    if (IGNORED_PATH_PATTERNS[i].test(norm)) return true;
  }
  return false;
}

function runGit(cwd, args, maxBuffer = 2 * 1024 * 1024) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      maxBuffer,
      stdio: ['ignore', 'pipe', 'ignore']
    });
  } catch (_err) {
    return '';
  }
}

function parsePorcelainStatus(statusText) {
  const touchedFiles = [];
  const untrackedPaths = [];
  const lines = String(statusText || '').split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.length < 4) continue;
    const code = line.slice(0, 2);
    let filePath = line.slice(3).trim();
    if (filePath.includes(' -> ')) {
      filePath = filePath.split(' -> ').pop().trim();
    }
    filePath = filePath.replace(/^"|"$/g, '');
    const norm = normalizePath(filePath);
    if (!norm || shouldIgnorePath(norm)) continue;
    let status = 'modified';
    if (code === '??') {
      status = 'added';
      untrackedPaths.push(norm);
    } else if (code.includes('A')) {
      status = 'added';
    } else if (code.includes('D')) {
      status = 'deleted';
    }
    touchedFiles.push({ path: norm, status });
  }
  return { touchedFiles, untrackedPaths };
}

function readSafeUntrackedFiles(cwd, untrackedPaths) {
  const out = [];
  for (const rel of untrackedPaths) {
    if (out.length >= MAX_UNTRACKED_SYNC_FILES) break;
    if (shouldIgnorePath(rel)) continue;
    const full = path.resolve(cwd, rel);
    if (!full.startsWith(path.resolve(cwd) + path.sep)) continue;
    try {
      const stat = fs.statSync(full);
      if (!stat.isFile() || stat.size === 0 || stat.size > MAX_UNTRACKED_SYNC_BYTES) continue;
      const buf = fs.readFileSync(full);
      // Skip binary files containing null bytes
      if (buf.includes(0)) continue;
      out.push({ path: rel, content: buf.toString('utf8') });
    } catch (_err) {
      // Skip unreadable file
    }
  }
  return out;
}

function collectWorkspaceSnapshot(cwd, changedFile = '') {
  const absDir = path.resolve(cwd || process.cwd());
  const workspaceName = path.basename(absDir);
  const remoteUrl = runGit(absDir, ['remote', 'get-url', 'origin']).trim();
  const branch = runGit(absDir, ['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  const baseCommit = runGit(absDir, ['rev-parse', 'HEAD']).trim();
  const statusRaw = runGit(absDir, ['status', '--porcelain']);
  const { touchedFiles, untrackedPaths } = parsePorcelainStatus(statusRaw);

  let diff = runGit(absDir, ['diff', 'HEAD'], MAX_DIFF_BYTES * 2);
  if (!diff && !baseCommit) {
    // Repo with no commits yet: capture staged + unstaged diff
    diff = runGit(absDir, ['diff'], MAX_DIFF_BYTES * 2);
  }
  if (Buffer.byteLength(diff, 'utf8') > MAX_DIFF_BYTES) {
    diff = diff.slice(0, MAX_DIFF_BYTES) + '\n... [diff truncated by switchconvo-sync]';
  }

  const untrackedFiles = readSafeUntrackedFiles(absDir, untrackedPaths);
  const cleanChanged = normalizePath(changedFile);

  const contentHash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        branch,
        baseCommit,
        diff,
        touchedFiles,
        untrackedFiles
      })
    )
    .digest('hex');

  return {
    repo: {
      remote_url: remoteUrl,
      branch,
      base_commit: baseCommit,
      workspace_name: workspaceName,
      root_path: absDir
    },
    touched_files: touchedFiles,
    changed_file: cleanChanged && !shouldIgnorePath(cleanChanged) ? cleanChanged : '',
    diff,
    untracked_files: untrackedFiles,
    content_hash: contentHash
  };
}

async function pushSyncSnapshot({ url, token, team = '', slot = '', snapshot, fetchImpl = fetch }) {
  const endpoint = `${String(url || '').replace(/\/+$/, '')}/api/sync`;
  const payload = {
    ...snapshot,
    team: team || undefined,
    slot: slot || undefined
  };
  const headers = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers.Authorization = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  }
  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });
  let data = null;
  try {
    data = await res.json();
  } catch (_err) {
    data = null;
  }
  if (!res.ok) {
    const msg = (data && (data.message || data.error)) || `HTTP ${res.status}`;
    const err = new Error(`SwitchConvo sync failed (${res.status}): ${msg}`);
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data;
}

function createFileSaveWatcher({
  dir = process.cwd(),
  url,
  token,
  team = '',
  slot = '',
  debounceMs = DEFAULT_DEBOUNCE_MS,
  onSync = null,
  onError = null,
  fetchImpl = fetch
}) {
  const absDir = path.resolve(dir);
  let timer = null;
  let lastHash = '';
  let lastChangedFile = '';
  let inFlight = false;
  let pendingResync = false;
  let closed = false;

  const runSync = async (changedFile) => {
    if (closed) return null;
    if (inFlight) {
      pendingResync = true;
      lastChangedFile = changedFile || lastChangedFile;
      return null;
    }
    inFlight = true;
    try {
      const snapshot = collectWorkspaceSnapshot(absDir, changedFile);
      if (snapshot.content_hash === lastHash) {
        return { ok: true, unchanged: true, localSkip: true };
      }
      const result = await pushSyncSnapshot({ url, token, team, slot, snapshot, fetchImpl });
      lastHash = snapshot.content_hash;
      if (typeof onSync === 'function') onSync(result, snapshot);
      return result;
    } catch (err) {
      if (typeof onError === 'function') onError(err);
      return null;
    } finally {
      inFlight = false;
      if (pendingResync && !closed) {
        pendingResync = false;
        const nextFile = lastChangedFile;
        lastChangedFile = '';
        scheduleSync(nextFile);
      }
    }
  };

  const scheduleSync = (changedFile) => {
    if (closed) return;
    lastChangedFile = changedFile || lastChangedFile;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      const targetFile = lastChangedFile;
      lastChangedFile = '';
      void runSync(targetFile);
    }, Math.max(100, Number(debounceMs) || DEFAULT_DEBOUNCE_MS));
  };

  const watcher = fs.watch(absDir, { recursive: true }, (_eventType, filename) => {
    if (!filename) return;
    const rel = normalizePath(filename);
    if (shouldIgnorePath(rel)) return;
    scheduleSync(rel);
  });

  watcher.on('error', (err) => {
    if (typeof onError === 'function') onError(err);
  });

  return {
    syncNow: (changedFile = '') => runSync(changedFile),
    close: () => {
      closed = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      watcher.close();
    }
  };
}

function parseCliArgs(argv) {
  const opts = {
    url: process.env.SWITCHCONVO_URL || 'http://localhost:3847',
    token: process.env.SWITCHCONVO_TOKEN || '',
    team: process.env.SWITCHCONVO_TEAM || '',
    slot: process.env.SWITCHCONVO_SLOT || '',
    dir: process.cwd(),
    debounce: Number(process.env.SWITCHCONVO_DEBOUNCE_MS || DEFAULT_DEBOUNCE_MS),
    once: false,
    help: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--once') opts.once = true;
    else if (arg === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (arg === '--token' && argv[i + 1]) opts.token = argv[++i];
    else if (arg === '--team' && argv[i + 1]) opts.team = argv[++i];
    else if (arg === '--slot' && argv[i + 1]) opts.slot = argv[++i];
    else if (arg === '--dir' && argv[i + 1]) opts.dir = argv[++i];
    else if (arg === '--debounce' && argv[i + 1]) opts.debounce = Number(argv[++i]);
  }
  return opts;
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      `SwitchConvo File-Save Auto-Sync Watcher\n\n` +
        `Usage:\n` +
        `  node scripts/switchconvo-sync.js --url <server> --token <token> [--team <slug>] [--slot <name>] [--dir <path>] [--debounce 1500] [--once]\n\n` +
        `Env vars:\n` +
        `  SWITCHCONVO_URL, SWITCHCONVO_TOKEN, SWITCHCONVO_TEAM, SWITCHCONVO_SLOT, SWITCHCONVO_DEBOUNCE_MS\n`
    );
    process.exit(0);
  }
  if (!opts.token) {
    console.error('[switchconvo-sync] Missing --token (or SWITCHCONVO_TOKEN env var).');
    process.exit(1);
  }

  if (opts.once) {
    const snapshot = collectWorkspaceSnapshot(opts.dir);
    const res = await pushSyncSnapshot({
      url: opts.url,
      token: opts.token,
      team: opts.team,
      slot: opts.slot,
      snapshot
    });
    const status = res.unchanged ? 'unchanged' : `v${res.revision}`;
    console.log(
      `[switchconvo-sync] Synced (${status}) -> ${res.team ? `team:${res.team}/` : ''}${res.slot} | continue: "${res.continue_command}"`
    );
    return;
  }

  console.log(
    `[switchconvo-sync] Watching ${path.resolve(opts.dir)} -> ${opts.url}` +
      `${opts.team ? ` (team: ${opts.team})` : ' (personal vault)'} | debounce: ${opts.debounce}ms`
  );

  const handle = createFileSaveWatcher({
    dir: opts.dir,
    url: opts.url,
    token: opts.token,
    team: opts.team,
    slot: opts.slot,
    debounceMs: opts.debounce,
    onSync: (res, snapshot) => {
      if (res.unchanged) return;
      const fileNote = snapshot.changed_file ? ` [${snapshot.changed_file}]` : '';
      const redactedNote = res.redacted_count > 0 ? ` | redacted ${res.redacted_count} secret(s)` : '';
      console.log(
        `[switchconvo-sync] Synced v${res.revision}${fileNote} -> ${res.team ? `team:${res.team}/` : ''}${res.slot}${redactedNote} | continue: "${res.continue_command}"`
      );
    },
    onError: (err) => {
      console.error(`[switchconvo-sync] Error: ${err && err.message ? err.message : err}`);
    }
  });

  // Perform initial sync on startup so teammates have current state immediately
  await handle.syncNow();

  process.on('SIGINT', () => {
    handle.close();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    handle.close();
    process.exit(0);
  });
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`[switchconvo-sync] Fatal: ${err && err.message ? err.message : err}`);
    process.exit(1);
  });
}

module.exports = {
  shouldIgnorePath,
  parsePorcelainStatus,
  collectWorkspaceSnapshot,
  pushSyncSnapshot,
  createFileSaveWatcher,
  parseCliArgs
};
