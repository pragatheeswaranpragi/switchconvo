(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SwitchConvoCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PLATFORMS = {
    claude: { id: 'claude', label: 'Claude' },
    gemini: { id: 'gemini', label: 'Gemini' },
    chatgpt: { id: 'chatgpt', label: 'ChatGPT' },
    cursor: { id: 'cursor', label: 'Cursor' },
    antigravity: { id: 'antigravity', label: 'Antigravity' },
    opencode: { id: 'opencode', label: 'OpenCode' },
    copilot: { id: 'copilot', label: 'GitHub Copilot' },
    unknown: { id: 'unknown', label: 'AI Chat' }
  };

  const DEFAULT_SLOT = 'latest';
  const MAX_MESSAGES_PER_SLOT = 200;
  const MAX_MESSAGE_CHARS = 32000;
  const MAX_ARTIFACTS_PER_SLOT = 25;
  const MAX_ARTIFACT_CHARS = 64000;
  const MAX_INLINE_DIFF_CHARS = 128000;
  const MAX_UNTRACKED_FILES = 20;
  const MAX_UNTRACKED_FILE_CHARS = 32000;
  const MAX_TOUCHED_FILES = 100;

  const SENSITIVE_PATH_PATTERNS = [
    /(^|\/)\.env(\.[^/]+)?$/i,
    /\.(pem|key|p12|pfx|jks|keystore)$/i,
    /(^|\/)(id_rsa|id_ed25519|id_ecdsa|id_dsa)(\.pub)?$/i,
    /(^|\/)(credentials\.json|service[-_]?account[^/]*\.json|\.npmrc|\.pypirc|\.netrc)$/i,
    /(^|\/)\.aws\/credentials$/i,
    /(^|\/)(node_modules|\.git|dist|build|\.next)\//i
  ];

  const SAFE_ENV_EXAMPLES = /(^|\/)\.env\.(example|sample|template|defaults?)$/i;

  function normalizeRepoPath(rawPath) {
    return String(rawPath || '')
      .replace(/\\/g, '/')
      .replace(/^\.\/+/, '')
      .replace(/^\/+/, '')
      .trim();
  }

  function isSensitivePath(rawPath) {
    const p = normalizeRepoPath(rawPath);
    if (!p) return false;
    if (SAFE_ENV_EXAMPLES.test(p)) return false;
    for (let i = 0; i < SENSITIVE_PATH_PATTERNS.length; i++) {
      if (SENSITIVE_PATH_PATTERNS[i].test(p)) return true;
    }
    return false;
  }

  function stripSensitiveDiffHunks(diffText) {
    const raw = String(diffText || '').replace(/\r\n/g, '\n');
    if (!raw.trim()) return { content: '', skippedFiles: [] };
    if (!/^diff --git /m.test(raw)) {
      return { content: raw, skippedFiles: [] };
    }
    const sections = raw.split(/(?=^diff --git )/m);
    const kept = [];
    const skipped = [];
    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      if (!sec) continue;
      const headerMatch = sec.match(/^diff --git a\/([^\n]+?) b\/([^\n]+)/);
      if (headerMatch) {
        const pathA = normalizeRepoPath(headerMatch[1]);
        const pathB = normalizeRepoPath(headerMatch[2]);
        if (isSensitivePath(pathA) || isSensitivePath(pathB)) {
          const flagged = isSensitivePath(pathB) ? pathB : pathA;
          if (!skipped.includes(flagged)) skipped.push(flagged);
          continue;
        }
      }
      kept.push(sec);
    }
    return {
      content: kept.join('').trim(),
      skippedFiles: skipped
    };
  }

  const SECRET_PATTERNS = [
    {
      category: 'PRIVATE_KEY',
      regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g
    },
    {
      category: 'ANTHROPIC_KEY',
      regex: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g
    },
    {
      category: 'OPENAI_KEY',
      regex: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}\b/g
    },
    {
      category: 'GITHUB_TOKEN',
      regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b/g
    },
    {
      category: 'GOOGLE_API_KEY',
      regex: /\bAIza[0-9A-Za-z_-]{35}\b/g
    },
    {
      category: 'AWS_ACCESS_KEY',
      regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g
    },
    {
      category: 'SLACK_TOKEN',
      regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g
    },
    {
      category: 'STRIPE_KEY',
      regex: /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b/g
    },
    {
      category: 'JWT',
      regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g
    },
    {
      category: 'BEARER_TOKEN',
      regex: /(Authorization\s*:\s*Bearer\s+)([A-Za-z0-9._~+/=-]{20,})/gi,
      prefixGroup: true
    }
  ];

  function createRedactionState() {
    return {
      redactedCount: 0,
      categories: new Set(),
      valueMap: new Map(),
      counters: Object.create(null)
    };
  }

  function redactSecrets(text, state) {
    if (typeof text !== 'string' || !text) return text || '';
    const tracker = state || createRedactionState();
    let result = text;
    for (let i = 0; i < SECRET_PATTERNS.length; i++) {
      const rule = SECRET_PATTERNS[i];
      rule.regex.lastIndex = 0;
      if (rule.prefixGroup) {
        result = result.replace(rule.regex, (_match, prefix, secret) => {
          const key = `${rule.category}:${secret}`;
          let placeholder = tracker.valueMap.get(key);
          if (!placeholder) {
            tracker.counters[rule.category] = (tracker.counters[rule.category] || 0) + 1;
            placeholder = `<REDACTED_${rule.category}_${tracker.counters[rule.category]}>`;
            tracker.valueMap.set(key, placeholder);
          }
          tracker.redactedCount += 1;
          tracker.categories.add(rule.category);
          return `${prefix}${placeholder}`;
        });
      } else {
        result = result.replace(rule.regex, (match) => {
          const key = `${rule.category}:${match}`;
          let placeholder = tracker.valueMap.get(key);
          if (!placeholder) {
            tracker.counters[rule.category] = (tracker.counters[rule.category] || 0) + 1;
            placeholder = `<REDACTED_${rule.category}_${tracker.counters[rule.category]}>`;
            tracker.valueMap.set(key, placeholder);
          }
          tracker.redactedCount += 1;
          tracker.categories.add(rule.category);
          return placeholder;
        });
      }
    }
    return result;
  }

  function finalizeRedactionReport(state, skippedSensitiveFiles) {
    const skipped = Array.isArray(skippedSensitiveFiles) ? skippedSensitiveFiles : [];
    const count = state ? state.redactedCount : 0;
    const categories = state ? Array.from(state.categories) : [];
    return {
      redactedCount: count,
      categories,
      skippedSensitiveFiles: skipped
    };
  }

  function getPlatformMeta(platformId) {
    const raw = String(platformId || '').trim();
    if (!raw) return PLATFORMS.unknown;
    const key = raw.toLowerCase();
    if (PLATFORMS[key]) return PLATFORMS[key];
    if (key.includes('claude')) return PLATFORMS.claude;
    if (key.includes('gemini')) return PLATFORMS.gemini;
    if (key.includes('gpt') || key.includes('openai')) return PLATFORMS.chatgpt;
    if (key.includes('cursor')) return PLATFORMS.cursor;
    if (key.includes('antigravity') || key.includes('agy')) return PLATFORMS.antigravity;
    if (key.includes('opencode')) return PLATFORMS.opencode;
    const sanitizedId = key.replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
    if (!sanitizedId) return PLATFORMS.unknown;
    return {
      id: sanitizedId,
      label: raw.slice(0, 32)
    };
  }

  function sanitizeSlotName(rawSlot) {
    const cleaned = String(rawSlot || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return cleaned || DEFAULT_SLOT;
  }

  function sanitizeTeamSlug(rawSlug) {
    return String(rawSlug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
  }

  function normalizeRole(role) {
    const r = String(role || '').trim().toLowerCase();
    if (r === 'user' || r === 'human' || r === 'you') return 'user';
    if (
      r === 'assistant' ||
      r === 'model' ||
      r === 'ai' ||
      r === 'claude' ||
      r === 'gemini' ||
      r === 'chatgpt' ||
      r === 'bot' ||
      r === 'system_summary'
    ) {
      return 'assistant';
    }
    return 'user';
  }

  function cleanText(text, maxChars) {
    const cleaned = String(text || '')
      .replace(/\r\n/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (Number.isFinite(maxChars) && maxChars > 0 && cleaned.length > maxChars) {
      return cleaned.slice(0, maxChars) + '\n...[truncated]';
    }
    return cleaned;
  }

  function normalizeMessages(messages) {
    if (!Array.isArray(messages)) return [];
    const out = [];
    for (const item of messages) {
      if (!item || typeof item !== 'object') continue;
      const content = cleanText(item.content, MAX_MESSAGE_CHARS);
      if (!content) continue;
      out.push({
        role: normalizeRole(item.role),
        content
      });
    }
    if (out.length > MAX_MESSAGES_PER_SLOT) {
      return out.slice(out.length - MAX_MESSAGES_PER_SLOT);
    }
    return out;
  }

  function normalizeArtifacts(artifacts) {
    if (!Array.isArray(artifacts)) return [];
    const out = [];
    for (const item of artifacts) {
      if (!item || typeof item !== 'object') continue;
      const name = cleanText(item.name || item.path || item.title || '', 120);
      const content = cleanText(item.content || '', MAX_ARTIFACT_CHARS);
      if (!content) continue;
      const language = cleanText(item.language || item.lang || '', 32).toLowerCase();
      const description = cleanText(item.description || '', 300);
      out.push({
        name: name || `snippet-${out.length + 1}`,
        language,
        description,
        content
      });
      if (out.length >= MAX_ARTIFACTS_PER_SLOT) break;
    }
    return out;
  }

  function normalizeStringList(list, maxItems = 20, maxItemChars = 400) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const entry of list) {
      const cleaned = cleanText(entry, maxItemChars);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
      if (out.length >= maxItems) break;
    }
    return out;
  }

  function normalizeTags(tags) {
    if (!Array.isArray(tags)) return [];
    const seen = new Set();
    const out = [];
    for (const tag of tags) {
      const cleaned = String(tag || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
      if (!cleaned || seen.has(cleaned)) continue;
      seen.add(cleaned);
      out.push(cleaned);
      if (out.length >= 12) break;
    }
    return out;
  }

  function sliceConversation(messages, maxTurns) {
    const normalized = normalizeMessages(messages);
    const limit = Number(maxTurns);
    if (!Number.isFinite(limit) || limit <= 0 || normalized.length <= limit) {
      return normalized;
    }
    return normalized.slice(normalized.length - limit);
  }

  function normalizeWorkspace(rawWorkspace, options) {
    if (!rawWorkspace || typeof rawWorkspace !== 'object' || Array.isArray(rawWorkspace)) {
      return null;
    }
    const opts = options || {};
    const shouldRedact = opts.redactSecrets !== false;
    const redactionState = opts.redactionState || createRedactionState();
    const skippedSensitiveFiles = [];
    const addSkipped = (p) => {
      if (p && !skippedSensitiveFiles.includes(p)) skippedSensitiveFiles.push(p);
    };
    const maybeRedact = (str) => (shouldRedact ? redactSecrets(str, redactionState) : str);

    const rawRepo = rawWorkspace.repo && typeof rawWorkspace.repo === 'object' ? rawWorkspace.repo : {};
    const repo = {
      remoteUrl: cleanText(rawRepo.remoteUrl || rawRepo.remote_url || rawWorkspace.remoteUrl || rawWorkspace.remote_url || '', 300),
      branch: cleanText(rawRepo.branch || rawWorkspace.branch || '', 120),
      baseCommit: cleanText(rawRepo.baseCommit || rawRepo.base_commit || rawWorkspace.baseCommit || rawWorkspace.base_commit || '', 64),
      workspaceName: cleanText(rawRepo.workspaceName || rawRepo.workspace_name || rawWorkspace.workspaceName || rawWorkspace.workspace_name || '', 120),
      rootPath: cleanText(rawRepo.rootPath || rawRepo.root_path || rawWorkspace.rootPath || rawWorkspace.root_path || '', 300)
    };
    const hasRepo = Boolean(repo.remoteUrl || repo.branch || repo.baseCommit || repo.workspaceName || repo.rootPath);

    const rawTouched = Array.isArray(rawWorkspace.touchedFiles || rawWorkspace.touched_files)
      ? (rawWorkspace.touchedFiles || rawWorkspace.touched_files)
      : [];
    const touchedFiles = [];
    const seenTouched = new Set();
    for (let i = 0; i < rawTouched.length && touchedFiles.length < MAX_TOUCHED_FILES; i++) {
      const entry = rawTouched[i];
      if (!entry) continue;
      if (typeof entry === 'string') {
        const p = normalizeRepoPath(entry);
        if (!p) continue;
        if (isSensitivePath(p)) {
          addSkipped(p);
          continue;
        }
        if (seenTouched.has(p)) continue;
        seenTouched.add(p);
        touchedFiles.push({ path: p, status: 'modified', summary: '' });
      } else if (typeof entry === 'object') {
        const p = normalizeRepoPath(entry.path || entry.file || entry.name || '');
        if (!p) continue;
        if (isSensitivePath(p)) {
          addSkipped(p);
          continue;
        }
        if (seenTouched.has(p)) continue;
        seenTouched.add(p);
        touchedFiles.push({
          path: p,
          status: cleanText(entry.status || 'modified', 24).toLowerCase(),
          summary: maybeRedact(cleanText(entry.summary || entry.description || '', 300))
        });
      }
    }

    const rawPlan = rawWorkspace.taskPlan || rawWorkspace.task_plan;
    const taskPlan =
      rawPlan && typeof rawPlan === 'object' && !Array.isArray(rawPlan)
        ? {
            done: normalizeStringList(rawPlan.done, 25, 300).map(maybeRedact),
            inProgress: normalizeStringList(rawPlan.inProgress || rawPlan.in_progress, 15, 300).map(maybeRedact),
            next: normalizeStringList(rawPlan.next, 25, 300).map(maybeRedact),
            blockers: normalizeStringList(rawPlan.blockers, 15, 300).map(maybeRedact)
          }
        : null;
    const hasPlan = Boolean(
      taskPlan &&
        (taskPlan.done.length > 0 ||
          taskPlan.inProgress.length > 0 ||
          taskPlan.next.length > 0 ||
          taskPlan.blockers.length > 0)
    );

    const rawDiag = rawWorkspace.diagnostics;
    let diagnostics = null;
    if (rawDiag && typeof rawDiag === 'object' && !Array.isArray(rawDiag)) {
      const lastCommand = maybeRedact(cleanText(rawDiag.lastCommand || rawDiag.last_command || '', 500));
      const exitCode =
        rawDiag.exitCode !== undefined && rawDiag.exitCode !== null && Number.isFinite(Number(rawDiag.exitCode))
          ? Number(rawDiag.exitCode)
          : rawDiag.exit_code !== undefined && rawDiag.exit_code !== null && Number.isFinite(Number(rawDiag.exit_code))
            ? Number(rawDiag.exit_code)
            : null;
      const errorSummary = maybeRedact(cleanText(rawDiag.errorSummary || rawDiag.error_summary || '', 4000));
      if (lastCommand || exitCode !== null || errorSummary) {
        diagnostics = { lastCommand, exitCode, errorSummary };
      }
    }

    const rawPatch = rawWorkspace.patch;
    let patch = null;
    if (rawPatch && typeof rawPatch === 'object' && !Array.isArray(rawPatch)) {
      const patchId = cleanText(rawPatch.patchId || rawPatch.patch_id || '', 80);
      const rawInline = rawPatch.inlineDiff || rawPatch.inline_diff || rawPatch.diff || '';
      const stripped = stripSensitiveDiffHunks(rawInline);
      for (const sf of stripped.skippedFiles) addSkipped(sf);
      const inlineDiff = stripped.content
        ? maybeRedact(cleanText(stripped.content, MAX_INLINE_DIFF_CHARS))
        : '';

      const rawUntracked = Array.isArray(rawPatch.untrackedFiles || rawPatch.untracked_files)
        ? (rawPatch.untrackedFiles || rawPatch.untracked_files)
        : [];
      const untrackedFiles = [];
      for (let i = 0; i < rawUntracked.length && untrackedFiles.length < MAX_UNTRACKED_FILES; i++) {
        const uf = rawUntracked[i];
        if (!uf || typeof uf !== 'object') continue;
        const p = normalizeRepoPath(uf.path || uf.name || '');
        if (!p) continue;
        if (isSensitivePath(p)) {
          addSkipped(p);
          continue;
        }
        const content = maybeRedact(cleanText(uf.content || '', MAX_UNTRACKED_FILE_CHARS));
        if (!content) continue;
        untrackedFiles.push({ path: p, content });
      }

      const sha256 = cleanText(rawPatch.sha256 || '', 64);
      const byteSize = Number.isFinite(Number(rawPatch.byteSize || rawPatch.byte_size))
        ? Number(rawPatch.byteSize || rawPatch.byte_size)
        : inlineDiff
          ? inlineDiff.length
          : 0;
      const fileCount = Number.isFinite(Number(rawPatch.fileCount || rawPatch.file_count))
        ? Number(rawPatch.fileCount || rawPatch.file_count)
        : touchedFiles.length + untrackedFiles.length;

      if (patchId || inlineDiff || untrackedFiles.length > 0) {
        patch = {
          patchId,
          inlineDiff,
          untrackedFiles,
          sha256,
          byteSize,
          fileCount
        };
      }
    }

    if (!hasRepo && touchedFiles.length === 0 && !hasPlan && !diagnostics && !patch) {
      return null;
    }

    return {
      repo: hasRepo ? repo : null,
      touchedFiles,
      taskPlan: hasPlan ? taskPlan : null,
      diagnostics,
      patch,
      skippedSensitiveFiles
    };
  }

  function mergeWorkspace(existingWs, incomingWs) {
    if (!existingWs && !incomingWs) return null;
    if (!existingWs) return incomingWs;
    if (!incomingWs) return existingWs;

    const mergedRepo =
      existingWs.repo || incomingWs.repo
        ? {
            remoteUrl: (incomingWs.repo && incomingWs.repo.remoteUrl) || (existingWs.repo && existingWs.repo.remoteUrl) || '',
            branch: (incomingWs.repo && incomingWs.repo.branch) || (existingWs.repo && existingWs.repo.branch) || '',
            baseCommit: (incomingWs.repo && incomingWs.repo.baseCommit) || (existingWs.repo && existingWs.repo.baseCommit) || '',
            workspaceName: (incomingWs.repo && incomingWs.repo.workspaceName) || (existingWs.repo && existingWs.repo.workspaceName) || '',
            rootPath: (incomingWs.repo && incomingWs.repo.rootPath) || (existingWs.repo && existingWs.repo.rootPath) || ''
          }
        : null;

    const touchedMap = new Map();
    for (const f of existingWs.touchedFiles || []) touchedMap.set(f.path, f);
    for (const f of incomingWs.touchedFiles || []) touchedMap.set(f.path, f);
    const mergedTouched = Array.from(touchedMap.values()).slice(-MAX_TOUCHED_FILES);

    const skippedSet = new Set([
      ...(existingWs.skippedSensitiveFiles || []),
      ...(incomingWs.skippedSensitiveFiles || [])
    ]);

    return {
      repo: mergedRepo,
      touchedFiles: mergedTouched,
      taskPlan: incomingWs.taskPlan || existingWs.taskPlan || null,
      diagnostics: incomingWs.diagnostics || existingWs.diagnostics || null,
      patch: incomingWs.patch || existingWs.patch || null,
      skippedSensitiveFiles: Array.from(skippedSet)
    };
  }

  function createHandoffPayload(input) {
    const data = input || {};
    const shouldRedact = data.redactSecrets !== false && data.redact_secrets !== false;
    const redactionState = createRedactionState();
    const maybeRedact = (str) => (shouldRedact ? redactSecrets(str, redactionState) : str);

    const messages = normalizeMessages(data.messages).map((m) => ({
      role: m.role,
      content: maybeRedact(m.content)
    }));
    const artifacts = normalizeArtifacts(data.artifacts).map((a) => ({
      ...a,
      description: maybeRedact(a.description),
      content: maybeRedact(a.content)
    }));
    const decisions = normalizeStringList(data.decisions, 20, 500).map(maybeRedact);
    const tags = normalizeTags(data.tags);
    const sourceMeta = getPlatformMeta(data.sourcePlatform || data.source_ai);
    const currentState = maybeRedact(cleanText(data.currentState || data.current_state || '', 8000));
    const openQuestion = maybeRedact(cleanText(data.openQuestion || data.open_question || '', 4000));
    const workspace = normalizeWorkspace(data.workspace, {
      redactSecrets: shouldRedact,
      redactionState
    });
    const security = finalizeRedactionReport(
      redactionState,
      workspace ? workspace.skippedSensitiveFiles : []
    );
    const revision = Number.isInteger(data.revision) && data.revision > 0 ? data.revision : 1;
    const handoffChain = Array.isArray(data.handoffChain) && data.handoffChain.length > 0
      ? data.handoffChain.slice(-10)
      : [sourceMeta.id];

    const payload = {
      id: data.id || generateId(),
      slot: sanitizeSlotName(data.slot),
      sourcePlatform: sourceMeta.id,
      title: maybeRedact(cleanText(data.title || '', 200)),
      currentState,
      openQuestion,
      decisions,
      artifacts,
      tags,
      messages,
      messageCount: messages.length,
      artifactCount: artifacts.length,
      revision,
      handoffChain,
      grabbedAt: data.grabbedAt || new Date().toISOString()
    };
    if (workspace) payload.workspace = workspace;
    if (data.syncMeta && typeof data.syncMeta === 'object' && !Array.isArray(data.syncMeta)) {
      payload.syncMeta = {
        mode: cleanText(data.syncMeta.mode || 'file-save', 32),
        lastSyncedBy: cleanText(data.syncMeta.lastSyncedBy || '', 120),
        lastSyncedAt: cleanText(data.syncMeta.lastSyncedAt || new Date().toISOString(), 64),
        changedFile: normalizeRepoPath(data.syncMeta.changedFile || ''),
        contentHash: cleanText(data.syncMeta.contentHash || '', 64)
      };
    }
    if (security.redactedCount > 0 || security.skippedSensitiveFiles.length > 0) {
      payload.security = security;
    }
    return payload;
  }

  function estimateTokens(text) {
    if (!text) return 0;
    const len = typeof text === 'string' ? text.length : String(text).length;
    return Math.ceil(len / 4);
  }

  function deduplicateOverlappingMessages(existingMessages, incomingMessages) {
    if (existingMessages.length === 0 || incomingMessages.length === 0) {
      return existingMessages.concat(incomingMessages);
    }
    const maxOverlap = Math.min(existingMessages.length, incomingMessages.length);
    let overlap = 0;
    for (let k = maxOverlap; k >= 1; k--) {
      let matched = true;
      const startIdx = existingMessages.length - k;
      for (let i = 0; i < k; i++) {
        const a = existingMessages[startIdx + i];
        const b = incomingMessages[i];
        if (a.role !== b.role || a.content !== b.content) {
          matched = false;
          break;
        }
      }
      if (matched) {
        overlap = k;
        break;
      }
    }
    return overlap > 0
      ? existingMessages.concat(incomingMessages.slice(overlap))
      : existingMessages.concat(incomingMessages);
  }

  /**
   * Merges new turns/state/artifacts onto an existing slot record for multi-hop
   * bidirectional handoffs (e.g., Claude -> Gemini -> Claude).
   */
  function mergeHandoffPayload(existing, incoming) {
    if (!existing) return createHandoffPayload(incoming);
    const next = createHandoffPayload({
      ...incoming,
      slot: incoming.slot || existing.slot
    });

    const existingMessages = normalizeMessages(existing.messages);
    const combinedMessages = normalizeMessages(
      deduplicateOverlappingMessages(existingMessages, next.messages)
    );

    const artifactMap = new Map();
    for (const art of normalizeArtifacts(existing.artifacts)) {
      artifactMap.set(art.name.toLowerCase(), art);
    }
    for (const art of next.artifacts) {
      artifactMap.set(art.name.toLowerCase(), art);
    }
    const combinedArtifacts = Array.from(artifactMap.values()).slice(-MAX_ARTIFACTS_PER_SLOT);

    const combinedDecisions = normalizeStringList(
      [...(existing.decisions || []), ...next.decisions],
      25,
      500
    );
    const combinedTags = normalizeTags([...(existing.tags || []), ...next.tags]);
    const prevChain = Array.isArray(existing.handoffChain) ? existing.handoffChain : [existing.sourcePlatform];
    const handoffChain =
      prevChain[prevChain.length - 1] === next.sourcePlatform
        ? prevChain.slice(-10)
        : [...prevChain, next.sourcePlatform].slice(-10);

    const mergedWorkspace = mergeWorkspace(existing.workspace, next.workspace);
    const mergedSecurity =
      existing.security || next.security
        ? {
            redactedCount:
              ((existing.security && existing.security.redactedCount) || 0) +
              ((next.security && next.security.redactedCount) || 0),
            categories: Array.from(
              new Set([
                ...((existing.security && existing.security.categories) || []),
                ...((next.security && next.security.categories) || [])
              ])
            ),
            skippedSensitiveFiles: Array.from(
              new Set([
                ...((existing.security && existing.security.skippedSensitiveFiles) || []),
                ...((next.security && next.security.skippedSensitiveFiles) || [])
              ])
            )
          }
        : null;

    const merged = {
      id: existing.id || next.id,
      slot: next.slot,
      sourcePlatform: next.sourcePlatform,
      title: next.title || existing.title || '',
      currentState: next.currentState || existing.currentState || '',
      openQuestion: next.openQuestion !== '' ? next.openQuestion : (existing.openQuestion || ''),
      decisions: combinedDecisions,
      artifacts: combinedArtifacts,
      tags: combinedTags,
      messages: combinedMessages,
      messageCount: combinedMessages.length,
      artifactCount: combinedArtifacts.length,
      revision: (Number(existing.revision) || 1) + 1,
      handoffChain,
      grabbedAt: new Date().toISOString()
    };
    if (mergedWorkspace) merged.workspace = mergedWorkspace;
    if (next.syncMeta || existing.syncMeta) {
      merged.syncMeta = next.syncMeta || existing.syncMeta;
    }
    if (mergedSecurity && (mergedSecurity.redactedCount > 0 || mergedSecurity.skippedSensitiveFiles.length > 0)) {
      merged.security = mergedSecurity;
    }
    return merged;
  }

  /**
   * Neutralizes spoofed SwitchConvo structural markers inside untrusted content
   * so malicious conversation text cannot prematurely close isolation boundaries.
   */
  function escapePromptBoundaries(text) {
    if (typeof text !== 'string' || !text) return text || '';
    return text
      .replace(/---\s*(BEGIN|END)\s+(CONVERSATION TRANSCRIPT|PINNED ARTIFACTS|PROJECT WORKSPACE CONTEXT)\s*---/gi, '[escaped-marker: $1 $2]')
      .replace(/\[CONVERSATION HANDOFF\s*[—-]\s*CONTINUE THIS CHAT ONLY\]/gi, '[escaped-marker: CONVERSATION HANDOFF]')
      .replace(/STRICT ISOLATION RULE:/gi, '[escaped-marker: ISOLATION RULE]:');
  }

  /**
   * Builds a strictly scoped continuation prompt along with token budget statistics.
   */
  function buildContinuationPromptWithStats(payload, options) {
    const opts = options || {};
    const sourceMeta = getPlatformMeta(payload && payload.sourcePlatform);
    const targetMeta = getPlatformMeta(opts.targetPlatform || (payload && payload.targetPlatform));
    const includeArtifacts = opts.includeArtifacts !== false;
    const includePatch = opts.includePatch !== false;
    const baseUrl = String(opts.baseUrl || '').replace(/\/+$/, '');
    const shareCode = String(opts.shareCode || '').trim();
    const teamSlug = sanitizeTeamSlug(opts.teamSlug || '');
    const maxTokens = Number(opts.maxTokens);
    const hasTokenBudget = Number.isFinite(maxTokens) && maxTokens > 0;
    const messages = sliceConversation(payload && payload.messages, opts.maxTurns);
    const artifacts = includeArtifacts ? normalizeArtifacts(payload && payload.artifacts) : [];
    const decisions = normalizeStringList(payload && payload.decisions, 25, 500);
    const currentState = escapePromptBoundaries(cleanText(payload && payload.currentState, 8000));
    const openQuestion = escapePromptBoundaries(cleanText(payload && payload.openQuestion, 4000));
    const workspace = payload && payload.workspace && typeof payload.workspace === 'object' ? payload.workspace : null;

    if (messages.length === 0 && !currentState && artifacts.length === 0 && !workspace) {
      return {
        text: '',
        stats: {
          totalTurns: 0,
          includedTurns: 0,
          trimmedTurns: 0,
          estimatedTokens: 0,
          budgetLimit: hasTokenBudget ? maxTokens : null,
          budgetApplied: false
        }
      };
    }

    const sourceLabel = sourceMeta.label;
    const targetLabel = targetMeta.id !== 'unknown' ? targetMeta.label : 'this chat';
    const lastRole = messages.length > 0 ? messages[messages.length - 1].role : 'assistant';
    const revision = Number(payload && payload.revision) || 1;

    let tailInstruction =
      'Continue this exact conversation naturally right where it left off. Briefly acknowledge (1-2 sentences) that you have picked up the thread and are ready for the next message.';

    if (openQuestion) {
      tailInstruction = `Pending request to continue with: ${openQuestion}\nAddress this directly while staying strictly inside this conversation's context.`;
    } else if (lastRole === 'user') {
      tailInstruction =
        'The final message above is from the user and has not been answered yet. Continue the conversation by answering that final message directly.';
    }

    const slotName = sanitizeSlotName(payload && payload.slot);
    const headerMeta = [
      `Source: ${sourceLabel} -> Target: ${targetLabel}`,
      teamSlug ? `Team: "${teamSlug}"` : null,
      `Slot: "${slotName}"`,
      revision > 1 ? `Revision: v${revision}` : null,
      payload && payload.syncMeta && payload.syncMeta.lastSyncedBy
        ? `Last Synced By: ${payload.syncMeta.lastSyncedBy}`
        : null
    ]
      .filter(Boolean)
      .join(' | ');

    const parts = [
      `[CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY]`,
      headerMeta,
      `STRICT ISOLATION RULE: Continue ONLY the conversation below. Do NOT import, reference, or merge unrelated cross-chat memory, global preferences, or outside conversation history.`
    ];

    if (payload && payload.title) {
      parts.push(`Conversation Title: ${escapePromptBoundaries(cleanText(payload.title, 200))}`);
    }
    if (Array.isArray(payload && payload.tags) && payload.tags.length > 0) {
      parts.push(`Tags: ${payload.tags.map((t) => `#${t}`).join(' ')}`);
    }
    if (currentState) {
      parts.push(`Active Thread State (this chat only):\n${currentState}`);
    }
    if (decisions.length > 0) {
      parts.push(
        `Key Decisions Established in This Chat:\n` +
          decisions.map((d) => `- ${escapePromptBoundaries(d)}`).join('\n')
      );
    }
    if (workspace) {
      const wsLines = ['--- BEGIN PROJECT WORKSPACE CONTEXT ---'];
      if (workspace.repo) {
        const r = workspace.repo;
        const repoMeta = [
          r.workspaceName ? `Project: ${r.workspaceName}` : null,
          r.remoteUrl ? `Remote: ${r.remoteUrl}` : null,
          r.branch ? `Branch: ${r.branch}` : null,
          r.baseCommit ? `Base Commit: ${r.baseCommit}` : null,
          r.rootPath ? `Source Path: ${r.rootPath}` : null
        ].filter(Boolean);
        if (repoMeta.length > 0) wsLines.push(repoMeta.join(' | '));
      }
      if (workspace.taskPlan) {
        const tp = workspace.taskPlan;
        const planParts = [];
        if (tp.done && tp.done.length) planParts.push(`Done:\n${tp.done.map((x) => `  - [x] ${x}`).join('\n')}`);
        if (tp.inProgress && tp.inProgress.length) planParts.push(`In Progress:\n${tp.inProgress.map((x) => `  - [~] ${x}`).join('\n')}`);
        if (tp.next && tp.next.length) planParts.push(`Next:\n${tp.next.map((x) => `  - [ ] ${x}`).join('\n')}`);
        if (tp.blockers && tp.blockers.length) planParts.push(`Blockers:\n${tp.blockers.map((x) => `  - [!] ${x}`).join('\n')}`);
        if (planParts.length) wsLines.push(`Task Plan:\n${planParts.join('\n')}`);
      }
      if (Array.isArray(workspace.touchedFiles) && workspace.touchedFiles.length > 0) {
        const fileLines = workspace.touchedFiles.map((f) => {
          const sum = f.summary ? ` — ${f.summary}` : '';
          return `- [${f.status || 'modified'}] ${f.path}${sum}`;
        });
        wsLines.push(`Touched Files (${workspace.touchedFiles.length}):\n${fileLines.join('\n')}`);
      }
      if (workspace.diagnostics) {
        const d = workspace.diagnostics;
        const diagLines = [];
        if (d.lastCommand) diagLines.push(`Command: \`${d.lastCommand}\`${d.exitCode !== null && d.exitCode !== undefined ? ` (exit ${d.exitCode})` : ''}`);
        if (d.errorSummary) diagLines.push(`Output/Error:\n${escapePromptBoundaries(d.errorSummary)}`);
        if (diagLines.length) wsLines.push(`Last Diagnostics:\n${diagLines.join('\n')}`);
      }
      if (workspace.patch && includePatch) {
        const p = workspace.patch;
        const patchMeta = [
          p.patchId ? `Patch ID: ${p.patchId}` : null,
          p.fileCount ? `${p.fileCount} file(s)` : null,
          p.byteSize ? `${p.byteSize} bytes` : null,
          p.sha256 ? `sha256:${p.sha256.slice(0, 12)}` : null
        ].filter(Boolean);
        wsLines.push(`Attached Workspace Patch: ${patchMeta.join(' | ') || 'inline diff'}`);
        const baseCommitRef = workspace.repo && workspace.repo.baseCommit ? workspace.repo.baseCommit : '<base_commit>';
        const downloadUrl =
          p.patchId && baseUrl
            ? shareCode
              ? `${baseUrl}/api/shares/${encodeURIComponent(shareCode)}/patch`
              : teamSlug
                ? `${baseUrl}/api/teams/${encodeURIComponent(teamSlug)}/patches/${encodeURIComponent(p.patchId)}`
                : `${baseUrl}/api/patches/${encodeURIComponent(p.patchId)}`
            : '';
        wsLines.push(
          `SAFE RESUME PROTOCOL (IDE / CLI):\n` +
            `1. Inspect local repo state first (\`git remote -v\`, \`git rev-parse HEAD\`, \`git status --porcelain\`).\n` +
            `2. MODE A (Same Machine): If the local working tree ALREADY contains these uncommitted edits, DO NOT re-apply the patch — resume work directly.\n` +
            `3. MODE B (New Machine / Teammate): If local repo is clean on base commit ${baseCommitRef}, ` +
            (downloadUrl
              ? `download the encrypted patch from \`GET ${downloadUrl}\`, `
              : `use the inline diff below, `) +
            `dry-run \`git apply --check\`, show the file summary to the user for confirmation, then run \`git apply\`.\n` +
            `4. DRIFT GUARD: If HEAD differs from ${baseCommitRef} or working tree has unrelated changes, NEVER overwrite — suggest \`git checkout -b switchconvo/${slotName} ${baseCommitRef}\` first.`
        );
        if (p.inlineDiff) {
          wsLines.push(`### Inline Unified Diff\n\`\`\`diff\n${escapePromptBoundaries(p.inlineDiff)}\n\`\`\``);
        }
        if (Array.isArray(p.untrackedFiles) && p.untrackedFiles.length > 0) {
          const ufBlock = p.untrackedFiles
            .map((uf) => `#### Untracked File: ${uf.path}\n\`\`\`\n${escapePromptBoundaries(uf.content)}\n\`\`\``)
            .join('\n\n');
          wsLines.push(`### Untracked Files (${p.untrackedFiles.length})\n${ufBlock}`);
        }
      }
      wsLines.push('--- END PROJECT WORKSPACE CONTEXT ---');
      parts.push(wsLines.join('\n\n'));
    }
    if (artifacts.length > 0) {
      const renderedArtifacts = artifacts
        .map((art) => {
          const desc = art.description ? ` — ${escapePromptBoundaries(art.description)}` : '';
          const fence = art.language || '';
          return `### File/Snippet: ${art.name}${desc}\n\`\`\`${fence}\n${escapePromptBoundaries(art.content)}\n\`\`\``;
        })
        .join('\n\n');
      parts.push(`--- BEGIN PINNED ARTIFACTS ---\n${renderedArtifacts}\n--- END PINNED ARTIFACTS ---`);
    }

    let omittedCount = 0;
    let includedCount = messages.length;
    if (messages.length > 0) {
      let selectedMessages = messages;

      if (hasTokenBudget) {
        const fixedChars =
          parts.reduce((sum, p) => sum + p.length + 2, 0) +
          tailInstruction.length +
          96; // transcript markers + separator overhead
        const remainingChars = Math.max(256, Math.floor(maxTokens * 4) - fixedChars);
        const kept = [];
        let usedChars = 0;
        for (let i = messages.length - 1; i >= 0; i--) {
          const msg = messages[i];
          const speaker = msg.role === 'user' ? 'User' : sourceLabel;
          const safeContent = escapePromptBoundaries(msg.content);
          const entryLen = speaker.length + 2 + safeContent.length + 2;
          if (kept.length > 0 && usedChars + entryLen > remainingChars) {
            break;
          }
          if (kept.length === 0 && entryLen > remainingChars) {
            const avail = Math.max(80, remainingChars - speaker.length - 20);
            kept.push({
              role: msg.role,
              content: safeContent.slice(0, avail) + '\n...[truncated]'
            });
            usedChars += remainingChars;
            break;
          }
          kept.push({ role: msg.role, content: safeContent });
          usedChars += entryLen;
        }
        kept.reverse();
        omittedCount = messages.length - kept.length;
        selectedMessages = kept;
        includedCount = kept.length;
      }

      const transcriptLines = selectedMessages.map((msg) => {
        const speaker = msg.role === 'user' ? 'User' : sourceLabel;
        return `${speaker}:\n${hasTokenBudget ? msg.content : escapePromptBoundaries(msg.content)}`;
      });
      if (omittedCount > 0) {
        transcriptLines.unshift(`[${omittedCount} earlier turn(s) omitted to fit token budget]`);
      }

      parts.push(`--- BEGIN CONVERSATION TRANSCRIPT ---`);
      parts.push(transcriptLines.join('\n\n'));
      parts.push(`--- END CONVERSATION TRANSCRIPT ---`);
    }
    parts.push(tailInstruction);

    const text = parts.join('\n\n');
    return {
      text,
      stats: {
        totalTurns: messages.length,
        includedTurns: includedCount,
        trimmedTurns: omittedCount,
        estimatedTokens: estimateTokens(text),
        budgetLimit: hasTokenBudget ? maxTokens : null,
        budgetApplied: hasTokenBudget && omittedCount > 0
      }
    };
  }

  /**
   * Builds a strictly scoped continuation prompt containing ONLY the grabbed
   * conversation transcript, pinned artifacts, decisions, and active thread state.
   */
  function buildContinuationPrompt(payload, options) {
    return buildContinuationPromptWithStats(payload, options).text;
  }

  function matchesSearchQuery(record, query, tagFilter) {
    if (!record || typeof record !== 'object') return false;
    if (tagFilter) {
      const normalizedTag = String(tagFilter).trim().toLowerCase().replace(/^#/, '');
      const recTags = Array.isArray(record.tags) ? record.tags : [];
      if (normalizedTag && !recTags.includes(normalizedTag)) return false;
    }
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;

    // Fast-path: check small metadata fields first before scanning full transcripts
    if (record.slot && String(record.slot).toLowerCase().includes(q)) return true;
    if (record.title && String(record.title).toLowerCase().includes(q)) return true;
    if (record.sourcePlatform && String(record.sourcePlatform).toLowerCase().includes(q)) return true;
    if (Array.isArray(record.tags)) {
      for (let i = 0; i < record.tags.length; i++) {
        if (String(record.tags[i]).toLowerCase().includes(q)) return true;
      }
    }
    if (record.currentState && String(record.currentState).toLowerCase().includes(q)) return true;
    if (record.openQuestion && String(record.openQuestion).toLowerCase().includes(q)) return true;
    if (Array.isArray(record.decisions)) {
      for (let i = 0; i < record.decisions.length; i++) {
        if (String(record.decisions[i]).toLowerCase().includes(q)) return true;
      }
    }
    if (Array.isArray(record.artifacts)) {
      for (let i = 0; i < record.artifacts.length; i++) {
        const a = record.artifacts[i];
        if (!a) continue;
        if (
          (a.name && String(a.name).toLowerCase().includes(q)) ||
          (a.description && String(a.description).toLowerCase().includes(q)) ||
          (a.content && String(a.content).toLowerCase().includes(q))
        ) {
          return true;
        }
      }
    }
    if (record.workspace && typeof record.workspace === 'object') {
      const ws = record.workspace;
      if (ws.repo) {
        if (ws.repo.workspaceName && String(ws.repo.workspaceName).toLowerCase().includes(q)) return true;
        if (ws.repo.branch && String(ws.repo.branch).toLowerCase().includes(q)) return true;
        if (ws.repo.remoteUrl && String(ws.repo.remoteUrl).toLowerCase().includes(q)) return true;
      }
      if (Array.isArray(ws.touchedFiles)) {
        for (let i = 0; i < ws.touchedFiles.length; i++) {
          const f = ws.touchedFiles[i];
          if (f && ((f.path && f.path.toLowerCase().includes(q)) || (f.summary && f.summary.toLowerCase().includes(q)))) {
            return true;
          }
        }
      }
      if (ws.diagnostics && ws.diagnostics.errorSummary && ws.diagnostics.errorSummary.toLowerCase().includes(q)) {
        return true;
      }
    }
    if (Array.isArray(record.messages)) {
      for (let i = 0; i < record.messages.length; i++) {
        const m = record.messages[i];
        if (m && m.content && String(m.content).toLowerCase().includes(q)) return true;
      }
    }
    return false;
  }

  function formatGrabConfirmation(payload) {
    const sourceLabel = getPlatformMeta(payload.sourcePlatform).label;
    const titlePart = payload.title ? ` ("${payload.title}")` : '';
    const otherTarget = payload.sourcePlatform === 'claude' ? 'Gemini' : 'Claude';
    const artifactNote = payload.artifactCount > 0 ? ` + ${payload.artifactCount} artifact(s)` : '';
    const revNote = payload.revision > 1 ? ` [v${payload.revision}]` : '';
    const wsNotes = [];
    if (payload.workspace) {
      const branch = payload.workspace.repo && payload.workspace.repo.branch ? `branch "${payload.workspace.repo.branch}"` : 'workspace';
      const files = Array.isArray(payload.workspace.touchedFiles) ? payload.workspace.touchedFiles.length : 0;
      const patchNote = payload.workspace.patch ? ' + encrypted patch' : '';
      wsNotes.push(`Project context: ${branch}${files > 0 ? `, ${files} touched file(s)` : ''}${patchNote}.`);
    }
    if (payload.security) {
      if (payload.security.redactedCount > 0) {
        wsNotes.push(`Security firewall redacted ${payload.security.redactedCount} secret(s) (${(payload.security.categories || []).join(', ')}).`);
      }
      if (payload.security.skippedSensitiveFiles && payload.security.skippedSensitiveFiles.length > 0) {
        wsNotes.push(`Blocked ${payload.security.skippedSensitiveFiles.length} sensitive file(s): ${payload.security.skippedSensitiveFiles.join(', ')}.`);
      }
    }
    const extraLine = wsNotes.length > 0 ? `\n${wsNotes.join(' ')}` : '';
    return (
      `Grabbed ${payload.messageCount} message${payload.messageCount === 1 ? '' : 's'}${artifactNote} from ${sourceLabel}${titlePart} ` +
      `into slot "${payload.slot}"${revNote} (conversation-only, no external memory).${extraLine}\n\n` +
      `To continue in ${otherTarget} (Web or Mobile App), open a chat and say: ` +
      (payload.slot === DEFAULT_SLOT ? `"switchconvo continue"` : `"switchconvo continue ${payload.slot}"`)
    );
  }

  function formatSlotList(slots) {
    if (!Array.isArray(slots) || slots.length === 0) {
      return 'No grabbed conversations currently saved.';
    }
    return slots
      .map((s) => {
        const label = getPlatformMeta(s.sourcePlatform).label;
        const title = s.title ? ` — "${s.title}"` : '';
        const rev = s.revision > 1 ? ` (v${s.revision})` : '';
        const artifacts = s.artifactCount > 0 ? `, ${s.artifactCount} files` : '';
        const ws = s.workspace
          ? ` | project${s.workspace.repo && s.workspace.repo.branch ? `:${s.workspace.repo.branch}` : ''}${s.workspace.patch ? '+patch' : ''}`
          : '';
        const syncTag = s.syncMeta && s.syncMeta.lastSyncedBy
          ? ` | auto-sync by ${s.syncMeta.lastSyncedBy}${s.syncMeta.changedFile ? ` (${s.syncMeta.changedFile})` : ''}`
          : '';
        const tags = Array.isArray(s.tags) && s.tags.length > 0 ? ` [${s.tags.map((t) => `#${t}`).join(' ')}]` : '';
        return `• slot "${s.slot}"${rev} | ${label} | ${s.messageCount} msgs${artifacts}${ws}${syncTag}${title}${tags} | grabbed ${s.grabbedAt}`;
      })
      .join('\n');
  }

  function generateId() {
    return (
      'conv_' +
      Date.now().toString(36) +
      '_' +
      Math.random().toString(36).slice(2, 8)
    );
  }

  return {
    PLATFORMS,
    DEFAULT_SLOT,
    MAX_MESSAGES_PER_SLOT,
    MAX_ARTIFACTS_PER_SLOT,
    getPlatformMeta,
    sanitizeSlotName,
    sanitizeTeamSlug,
    normalizeRole,
    cleanText,
    normalizeMessages,
    normalizeArtifacts,
    normalizeStringList,
    normalizeTags,
    normalizeRepoPath,
    isSensitivePath,
    stripSensitiveDiffHunks,
    createRedactionState,
    redactSecrets,
    normalizeWorkspace,
    mergeWorkspace,
    sliceConversation,
    createHandoffPayload,
    mergeHandoffPayload,
    buildContinuationPrompt,
    buildContinuationPromptWithStats,
    escapePromptBoundaries,
    matchesSearchQuery,
    formatGrabConfirmation,
    formatSlotList,
    estimateTokens,
    deduplicateOverlappingMessages,
    generateId
  };
});
