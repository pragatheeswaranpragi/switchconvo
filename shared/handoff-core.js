(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SwitchconvoCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PLATFORMS = {
    claude: { id: 'claude', label: 'Claude' },
    gemini: { id: 'gemini', label: 'Gemini' },
    antigravity: { id: 'antigravity', label: 'Antigravity' },
    chatgpt: { id: 'chatgpt', label: 'ChatGPT' },
    cursor: { id: 'cursor', label: 'Cursor' },
    opencode: { id: 'opencode', label: 'OpenCode' },
    unknown: { id: 'unknown', label: 'AI Chat' }
  };

  const DEFAULT_SLOT = 'latest';

  function getPlatformMeta(platformId) {
    const key = String(platformId || '').trim().toLowerCase();
    return PLATFORMS[key] || PLATFORMS.unknown;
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
      r === 'antigravity' ||
      r === 'bot'
    ) {
      return 'assistant';
    }
    return 'user';
  }

  function cleanText(text) {
    return String(text || '')
      .replace(/\r\n/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function normalizeMessages(messages) {
    if (!Array.isArray(messages)) return [];
    const out = [];
    for (const item of messages) {
      if (!item || typeof item !== 'object') continue;
      const content = cleanText(item.content);
      if (!content) continue;
      out.push({
        role: normalizeRole(item.role),
        content
      });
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

  function deriveAutoTitle(messages, currentState) {
    const firstUser = (messages || []).find((m) => m.role === 'user' && m.content);
    const seed = firstUser ? firstUser.content : (messages && messages[0] && messages[0].content) || currentState || '';
    const firstLine = String(seed).split('\n')[0].replace(/\s+/g, ' ').trim();
    if (!firstLine) return '';
    return firstLine.length > 60 ? firstLine.slice(0, 57).trimEnd() + '...' : firstLine;
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(Number(ms || 0) / 1000));
    if (totalSec < 60) return `${totalSec}s`;
    const totalMin = Math.floor(totalSec / 60);
    if (totalMin < 60) return `${totalMin}m`;
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }

  function formatRelativeAge(timestampMs, now = Date.now()) {
    const diff = Math.max(0, now - Number(timestampMs || now));
    if (diff < 60_000) return 'just now';
    return `${formatDuration(diff)} ago`;
  }

  function createHandoffPayload(input) {
    const data = input || {};
    const messages = normalizeMessages(data.messages);
    const sourceMeta = getPlatformMeta(data.sourcePlatform || data.source_ai);
    const currentState = cleanText(data.currentState || data.current_state || '');
    const openQuestion = cleanText(data.openQuestion || data.open_question || '');
    const explicitTitle = cleanText(data.title || '');
    const title = explicitTitle || deriveAutoTitle(messages, currentState);

    return {
      id: data.id || generateId(),
      slot: sanitizeSlotName(data.slot),
      sourcePlatform: sourceMeta.id,
      title,
      currentState,
      openQuestion,
      messages,
      messageCount: messages.length,
      grabbedAt: data.grabbedAt || new Date().toISOString()
    };
  }

  /**
   * Builds a strictly scoped continuation prompt containing ONLY the grabbed
   * conversation transcript and active thread state (explicitly excluding
   * unrelated cross-chat or global account memory).
   */
  function estimateTokens(text) {
    if (!text) return 0;
    const len = typeof text === 'string' ? text.length : String(text).length;
    return Math.ceil(len / 4);
  }

  function buildContinuationPrompt(payload, options) {
    const opts = options || {};
    const sourceMeta = getPlatformMeta(payload && payload.sourcePlatform);
    const targetMeta = getPlatformMeta(opts.targetPlatform || (payload && payload.targetPlatform));
    const maxTokens = Number(opts.maxTokens);
    const hasTokenBudget = Number.isFinite(maxTokens) && maxTokens > 0;
    const messages = sliceConversation(payload && payload.messages, opts.maxTurns);
    const currentState = cleanText(payload && payload.currentState);
    const openQuestion = cleanText(payload && payload.openQuestion);

    if (messages.length === 0 && !currentState) {
      return '';
    }

    const sourceLabel = sourceMeta.label;
    const targetLabel = targetMeta.id !== 'unknown' ? targetMeta.label : 'this chat';
    const lastRole = messages.length > 0 ? messages[messages.length - 1].role : 'assistant';

    let tailInstruction =
      'Continue this exact conversation naturally right where it left off. Briefly acknowledge (1-2 sentences) that you have picked up the thread and are ready for the next message.';

    if (openQuestion) {
      tailInstruction = `Pending request to continue with: ${openQuestion}\nAddress this directly while staying strictly inside this conversation's context.`;
    } else if (lastRole === 'user') {
      tailInstruction =
        'The final message above is from the user and has not been answered yet. Continue the conversation by answering that final message directly.';
    }

    const parts = [
      `[CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY]`,
      `Source: ${sourceLabel} -> Target: ${targetLabel} | Slot: "${sanitizeSlotName(payload && payload.slot)}"`,
      `STRICT ISOLATION RULE: Continue ONLY the conversation below. Do NOT import, reference, or merge unrelated cross-chat memory, global preferences, or outside conversation history.`
    ];

    if (payload && payload.title) {
      parts.push(`Conversation Title: ${cleanText(payload.title)}`);
    }
    if (currentState) {
      parts.push(`Active Thread State (this chat only):\n${currentState}`);
    }
    if (messages.length > 0) {
      let selectedMessages = messages;
      let omittedCount = 0;

      if (hasTokenBudget) {
        const fixedChars =
          parts.reduce((sum, p) => sum + p.length + 2, 0) +
          tailInstruction.length +
          96;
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

  function formatGrabConfirmation(payload, now = Date.now()) {
    const sourceLabel = getPlatformMeta(payload.sourcePlatform).label;
    const titlePart = payload.title ? ` ("${payload.title}")` : '';
    const otherTarget =
      payload.sourcePlatform === 'claude'
        ? 'Gemini or Antigravity'
        : payload.sourcePlatform === 'antigravity'
          ? 'Gemini or Claude'
          : 'Antigravity or Claude';
    const expiryPart =
      payload.expiresAtMs && payload.expiresAtMs > now
        ? ` · auto-expires in ${formatDuration(payload.expiresAtMs - now)}`
        : '';
    const continueCmd =
      payload.slot === DEFAULT_SLOT ? `"convo continue this"` : `"convo continue ${payload.slot}"`;
    return (
      `Grabbed ${payload.messageCount} message${payload.messageCount === 1 ? '' : 's'} from ${sourceLabel}${titlePart} ` +
      `into slot "${payload.slot}" (conversation-only, encrypted${expiryPart}).\n\n` +
      `Open ${otherTarget} (Web or Mobile) and say: ${continueCmd}`
    );
  }

  function formatSlotList(slots, now = Date.now()) {
    if (!Array.isArray(slots) || slots.length === 0) {
      return 'No grabbed conversations saved. Say "convo grab this" in Claude or Gemini to save a chat.';
    }
    return slots
      .map((s) => {
        const label = getPlatformMeta(s.sourcePlatform).label;
        const title = s.title ? ` — "${s.title}"` : '';
        const age = s.updatedAtMs ? formatRelativeAge(s.updatedAtMs, now) : s.grabbedAt;
        const ttl = s.expiresAtMs && s.expiresAtMs > now ? ` · ${formatDuration(s.expiresAtMs - now)} left` : '';
        return `• slot "${s.slot}" | ${label} | ${s.messageCount} msgs${title} | ${age}${ttl}`;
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
    getPlatformMeta,
    sanitizeSlotName,
    normalizeRole,
    cleanText,
    normalizeMessages,
    sliceConversation,
    createHandoffPayload,
    buildContinuationPrompt,
    formatGrabConfirmation,
    formatSlotList,
    deriveAutoTitle,
    formatDuration,
    formatRelativeAge,
    estimateTokens,
    generateId
  };
});
