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

  function createHandoffPayload(input) {
    const data = input || {};
    const messages = normalizeMessages(data.messages);
    const artifacts = normalizeArtifacts(data.artifacts);
    const decisions = normalizeStringList(data.decisions, 20, 500);
    const tags = normalizeTags(data.tags);
    const sourceMeta = getPlatformMeta(data.sourcePlatform || data.source_ai);
    const currentState = cleanText(data.currentState || data.current_state || '', 8000);
    const openQuestion = cleanText(data.openQuestion || data.open_question || '', 4000);
    const revision = Number.isInteger(data.revision) && data.revision > 0 ? data.revision : 1;
    const handoffChain = Array.isArray(data.handoffChain) && data.handoffChain.length > 0
      ? data.handoffChain.slice(-10)
      : [sourceMeta.id];

    return {
      id: data.id || generateId(),
      slot: sanitizeSlotName(data.slot),
      sourcePlatform: sourceMeta.id,
      title: cleanText(data.title || '', 200),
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

    return {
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
  }

  /**
   * Builds a strictly scoped continuation prompt containing ONLY the grabbed
   * conversation transcript, pinned artifacts, decisions, and active thread state.
   */
  function buildContinuationPrompt(payload, options) {
    const opts = options || {};
    const sourceMeta = getPlatformMeta(payload && payload.sourcePlatform);
    const targetMeta = getPlatformMeta(opts.targetPlatform || (payload && payload.targetPlatform));
    const includeArtifacts = opts.includeArtifacts !== false;
    const maxTokens = Number(opts.maxTokens);
    const hasTokenBudget = Number.isFinite(maxTokens) && maxTokens > 0;
    const messages = sliceConversation(payload && payload.messages, opts.maxTurns);
    const artifacts = includeArtifacts ? normalizeArtifacts(payload && payload.artifacts) : [];
    const decisions = normalizeStringList(payload && payload.decisions, 25, 500);
    const currentState = cleanText(payload && payload.currentState, 8000);
    const openQuestion = cleanText(payload && payload.openQuestion, 4000);

    if (messages.length === 0 && !currentState && artifacts.length === 0) {
      return '';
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
      `Slot: "${slotName}"`,
      revision > 1 ? `Revision: v${revision}` : null
    ]
      .filter(Boolean)
      .join(' | ');

    const parts = [
      `[CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY]`,
      headerMeta,
      `STRICT ISOLATION RULE: Continue ONLY the conversation below. Do NOT import, reference, or merge unrelated cross-chat memory, global preferences, or outside conversation history.`
    ];

    if (payload && payload.title) {
      parts.push(`Conversation Title: ${cleanText(payload.title, 200)}`);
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
          decisions.map((d) => `- ${d}`).join('\n')
      );
    }
    if (artifacts.length > 0) {
      const renderedArtifacts = artifacts
        .map((art) => {
          const desc = art.description ? ` — ${art.description}` : '';
          const fence = art.language || '';
          return `### File/Snippet: ${art.name}${desc}\n\`\`\`${fence}\n${art.content}\n\`\`\``;
        })
        .join('\n\n');
      parts.push(`--- BEGIN PINNED ARTIFACTS ---\n${renderedArtifacts}\n--- END PINNED ARTIFACTS ---`);
    }

    if (messages.length > 0) {
      let selectedMessages = messages;
      let omittedCount = 0;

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
          const entryLen = speaker.length + 2 + msg.content.length + 2;
          if (kept.length > 0 && usedChars + entryLen > remainingChars) {
            break;
          }
          if (kept.length === 0 && entryLen > remainingChars) {
            const avail = Math.max(80, remainingChars - speaker.length - 20);
            kept.push({
              role: msg.role,
              content: msg.content.slice(0, avail) + '\n...[truncated]'
            });
            usedChars += remainingChars;
            break;
          }
          kept.push(msg);
          usedChars += entryLen;
        }
        kept.reverse();
        omittedCount = messages.length - kept.length;
        selectedMessages = kept;
      }

      const transcriptLines = selectedMessages.map((msg) => {
        const speaker = msg.role === 'user' ? 'User' : sourceLabel;
        return `${speaker}:\n${msg.content}`;
      });
      if (omittedCount > 0) {
        transcriptLines.unshift(`[${omittedCount} earlier turn(s) omitted to fit token budget]`);
      }

      parts.push(`--- BEGIN CONVERSATION TRANSCRIPT ---`);
      parts.push(transcriptLines.join('\n\n'));
      parts.push(`--- END CONVERSATION TRANSCRIPT ---`);
    }
    parts.push(tailInstruction);

    return parts.join('\n\n');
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
    return (
      `Grabbed ${payload.messageCount} message${payload.messageCount === 1 ? '' : 's'}${artifactNote} from ${sourceLabel}${titlePart} ` +
      `into slot "${payload.slot}"${revNote} (conversation-only, no external memory).\n\n` +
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
        const tags = Array.isArray(s.tags) && s.tags.length > 0 ? ` [${s.tags.map((t) => `#${t}`).join(' ')}]` : '';
        return `• slot "${s.slot}"${rev} | ${label} | ${s.messageCount} msgs${artifacts}${title}${tags} | grabbed ${s.grabbedAt}`;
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
    normalizeRole,
    cleanText,
    normalizeMessages,
    normalizeArtifacts,
    normalizeStringList,
    normalizeTags,
    sliceConversation,
    createHandoffPayload,
    mergeHandoffPayload,
    buildContinuationPrompt,
    matchesSearchQuery,
    formatGrabConfirmation,
    formatSlotList,
    estimateTokens,
    deduplicateOverlappingMessages,
    generateId
  };
});
