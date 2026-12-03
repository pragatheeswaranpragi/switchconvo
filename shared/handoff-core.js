(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BrainerCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PLATFORMS = {
    claude: { id: 'claude', label: 'Claude' },
    gemini: { id: 'gemini', label: 'Gemini' },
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

  function createHandoffPayload(input) {
    const data = input || {};
    const messages = normalizeMessages(data.messages);
    const sourceMeta = getPlatformMeta(data.sourcePlatform || data.source_ai);
    const currentState = cleanText(data.currentState || data.current_state || '');
    const openQuestion = cleanText(data.openQuestion || data.open_question || '');

    return {
      id: data.id || generateId(),
      slot: sanitizeSlotName(data.slot),
      sourcePlatform: sourceMeta.id,
      title: cleanText(data.title || ''),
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
  function buildContinuationPrompt(payload, options) {
    const opts = options || {};
    const sourceMeta = getPlatformMeta(payload && payload.sourcePlatform);
    const targetMeta = getPlatformMeta(opts.targetPlatform || (payload && payload.targetPlatform));
    const messages = sliceConversation(payload && payload.messages, opts.maxTurns);
    const currentState = cleanText(payload && payload.currentState);
    const openQuestion = cleanText(payload && payload.openQuestion);

    if (messages.length === 0 && !currentState) {
      return '';
    }

    const sourceLabel = sourceMeta.label;
    const targetLabel = targetMeta.id !== 'unknown' ? targetMeta.label : 'this chat';
    const lastRole = messages.length > 0 ? messages[messages.length - 1].role : 'assistant';

    const transcriptLines = messages.map((msg) => {
      const speaker = msg.role === 'user' ? 'User' : sourceLabel;
      return `${speaker}:\n${msg.content}`;
    });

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
    if (transcriptLines.length > 0) {
      parts.push(`--- BEGIN CONVERSATION TRANSCRIPT ---`);
      parts.push(transcriptLines.join('\n\n'));
      parts.push(`--- END CONVERSATION TRANSCRIPT ---`);
    }
    parts.push(tailInstruction);

    return parts.join('\n\n');
  }

  function formatGrabConfirmation(payload) {
    const sourceLabel = getPlatformMeta(payload.sourcePlatform).label;
    const titlePart = payload.title ? ` ("${payload.title}")` : '';
    const otherTarget = payload.sourcePlatform === 'claude' ? 'Gemini' : 'Claude';
    return (
      `Grabbed ${payload.messageCount} message${payload.messageCount === 1 ? '' : 's'} from ${sourceLabel}${titlePart} ` +
      `into slot "${payload.slot}" (conversation-only, no external memory).\n\n` +
      `To continue in ${otherTarget} (Web or Mobile App), open a chat and say: ` +
      (payload.slot === DEFAULT_SLOT ? `"Brainer continue"` : `"Brainer continue ${payload.slot}"`)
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
        return `• slot "${s.slot}" | ${label} | ${s.messageCount} msgs${title} | grabbed ${s.grabbedAt}`;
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
    generateId
  };
});
