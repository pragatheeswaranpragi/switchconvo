const Core = require('../shared/handoff-core');

const TOOLS = [
  {
    name: 'grab_conversation',
    title: 'SwitchConvo Grab',
    description:
      'Command: "switchconvo grab" (or "switchconvo grab <slot>", alias "convo grab this"). Saves ONLY the current chat (recent turns, code artifacts, decisions, open question) for handoff to another AI. Exclude global memory, user profile, and other chats.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {
        source_ai: {
          type: 'string',
          description: 'Source AI platform (e.g. "claude", "gemini", "chatgpt", "cursor", "antigravity", "opencode").'
        },
        title: {
          type: 'string',
          description: 'Short title for this chat.'
        },
        messages: {
          type: 'array',
          description: 'Ordered turns from ONLY this chat (preserve code snippets verbatim).',
          items: {
            type: 'object',
            properties: {
              role: { type: 'string', enum: ['user', 'assistant'] },
              content: { type: 'string' }
            },
            required: ['role', 'content']
          }
        },
        artifacts: {
          type: 'array',
          description: 'Verbatim code files, schemas, or diffs from this chat.',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Filename or snippet title.' },
              language: { type: 'string', description: 'Language (e.g. "js", "py", "sql").' },
              description: { type: 'string', description: 'Brief context.' },
              content: { type: 'string', description: 'Verbatim content.' }
            },
            required: ['content']
          }
        },
        decisions: {
          type: 'array',
          description: 'Agreed decisions in this chat.',
          items: { type: 'string' }
        },
        tags: {
          type: 'array',
          description: 'Short search tags (e.g. ["auth", "backend"]).',
          items: { type: 'string' }
        },
        current_state: {
          type: 'string',
          description: 'Concise active state of this chat only.'
        },
        open_question: {
          type: 'string',
          description: 'Exact unanswered request or next step.'
        },
        slot: {
          type: 'string',
          description: 'Slot name (default "latest").'
        },
        mode: {
          type: 'string',
          enum: ['overwrite', 'append'],
          description: '"overwrite" (default) or "append" to merge multi-hop turns/artifacts.'
        },
        ttl_hours: {
          type: 'number',
          description: 'Expiration in hours (default 24, max 168).'
        }
      },
      required: ['source_ai', 'messages']
    }
  },
  {
    name: 'continue_conversation',
    title: 'SwitchConvo Continue',
    description:
      'Command: "switchconvo continue" (or "switchconvo continue <slot>", alias "convo continue"). Loads a grabbed chat to resume ONLY that thread here without external memory. Do not trigger on plain "continue".',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {
        target_ai: {
          type: 'string',
          description: 'Target AI platform continuing the chat.'
        },
        slot: {
          type: 'string',
          description: 'Slot name to resume (default "latest").'
        },
        max_turns: {
          type: 'number',
          description: 'Max recent turns to return (omit for all).'
        },
        max_tokens: {
          type: 'number',
          description: 'Optional approximate token budget; trims oldest turns first while keeping state, decisions, and artifacts.'
        },
        include_artifacts: {
          type: 'boolean',
          description: 'Include pinned artifacts (default true). Set false for lightweight summary-only handoff.'
        },
        consume: {
          type: 'boolean',
          description: 'Delete slot after reading (default false).'
        }
      },
      required: ['target_ai']
    }
  },
  {
    name: 'search_conversations',
    title: 'SwitchConvo Search',
    description: 'Command: "switchconvo search <query>". Search saved slots by keyword or tag without loading full transcripts.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Keyword to match across title, state, decisions, artifacts, or messages.'
        },
        tag: {
          type: 'string',
          description: 'Optional tag filter.'
        },
        limit: {
          type: 'number',
          description: 'Max results (default 10, max 50).'
        }
      }
    }
  },
  {
    name: 'list_grabbed_conversations',
    title: 'SwitchConvo List',
    description: 'Command: "switchconvo list". List all saved handoff slots ready to continue.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'drop_conversation',
    title: 'SwitchConvo Drop',
    description: 'Command: "switchconvo drop <slot>". Delete a saved slot (or "all").',
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {
        slot: {
          type: 'string',
          description: 'Slot name or "all" (default "latest").'
        }
      }
    }
  }
];

const PROMPTS = [
  {
    name: 'grab',
    title: 'switchconvo grab',
    description: 'Package ONLY the current conversation (no external memory) to continue on Claude, Gemini, ChatGPT, or another AI.',
    arguments: [
      {
        name: 'slot',
        description: 'Optional slot name (defaults to "latest").',
        required: false
      }
    ]
  },
  {
    name: 'continue',
    title: 'switchconvo continue',
    description: 'Resume the grabbed conversation right where it left off without unrelated memory.',
    arguments: [
      {
        name: 'slot',
        description: 'Optional slot name (defaults to "latest").',
        required: false
      }
    ]
  },
  {
    name: 'search',
    title: 'switchconvo search',
    description: 'Search saved conversation slots by keyword or tag.',
    arguments: [
      {
        name: 'query',
        description: 'Keyword or topic to search for.',
        required: true
      }
    ]
  }
];

function hasAnyHandoffContent(input) {
  if (input.currentState && String(input.currentState).trim()) return true;
  if (Array.isArray(input.messages)) {
    for (let i = 0; i < input.messages.length; i++) {
      const m = input.messages[i];
      if (m && typeof m === 'object' && String(m.content || '').trim()) return true;
    }
  }
  if (Array.isArray(input.artifacts)) {
    for (let i = 0; i < input.artifacts.length; i++) {
      const a = input.artifacts[i];
      if (a && typeof a === 'object' && String(a.content || '').trim()) return true;
    }
  }
  return false;
}

async function executeTool(store, userId, name, rawArgs = {}) {
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};
  switch (name) {
    case 'grab_conversation': {
      const arrayFields = ['messages', 'artifacts', 'decisions', 'tags'];
      for (const field of arrayFields) {
        if (args[field] !== undefined && !Array.isArray(args[field])) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Invalid "${field}" parameter: expected an array.` }]
          };
        }
      }

      if (args.mode !== undefined && args.mode !== 'overwrite' && args.mode !== 'append') {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Invalid "mode" parameter: expected "overwrite" or "append".' }]
        };
      }

      const rawTtl = args.ttl_hours !== undefined ? args.ttl_hours : args.ttlHours;
      if (rawTtl !== undefined && rawTtl !== null && rawTtl !== '') {
        const ttlNum = Number(rawTtl);
        if (!Number.isFinite(ttlNum) || ttlNum <= 0) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Invalid "ttl_hours" parameter: expected a positive number.' }]
          };
        }
      }

      const normalizedInput = {
        sourcePlatform: args.source_ai || args.sourcePlatform,
        title: args.title,
        messages: args.messages,
        artifacts: args.artifacts,
        decisions: args.decisions,
        tags: args.tags,
        currentState: args.current_state || args.currentState,
        openQuestion: args.open_question || args.openQuestion,
        slot: args.slot
      };

      if (!hasAnyHandoffContent(normalizedInput)) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Cannot grab an empty conversation. Include at least one message, code artifact, or active thread state from the current chat.'
            }
          ]
        };
      }

      const mode = args.mode === 'append' ? 'append' : 'overwrite';
      const saved = await store.saveSlot(userId, normalizedInput, {
        mode,
        ttlHours: rawTtl
      });

      const estimatedTokens = Core.estimateTokens(
        (saved.currentState || '') +
          (saved.openQuestion || '') +
          (saved.messages || []).map((m) => m.content).join('') +
          (saved.artifacts || []).map((a) => a.content).join('')
      );

      return {
        isError: false,
        content: [
          {
            type: 'text',
            text: Core.formatGrabConfirmation(saved)
          }
        ],
        structuredContent: {
          slot: saved.slot,
          sourcePlatform: saved.sourcePlatform,
          messageCount: saved.messageCount,
          artifactCount: saved.artifactCount || 0,
          estimatedTokens,
          revision: saved.revision || 1,
          handoffChain: saved.handoffChain || [saved.sourcePlatform],
          tags: saved.tags || [],
          title: saved.title,
          grabbedAt: saved.grabbedAt
        }
      };
    }

    case 'continue_conversation': {
      const rawMaxTurns = args.max_turns !== undefined ? args.max_turns : args.maxTurns;
      if (rawMaxTurns !== undefined && rawMaxTurns !== null && (!Number.isFinite(Number(rawMaxTurns)) || Number(rawMaxTurns) <= 0)) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Invalid "max_turns" parameter: expected a positive number.' }]
        };
      }
      const rawMaxTokens = args.max_tokens !== undefined ? args.max_tokens : args.maxTokens;
      if (rawMaxTokens !== undefined && rawMaxTokens !== null && (!Number.isFinite(Number(rawMaxTokens)) || Number(rawMaxTokens) <= 0)) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Invalid "max_tokens" parameter: expected a positive number.' }]
        };
      }

      const consume = args.consume === true;
      const includeArtifacts = args.include_artifacts !== undefined ? args.include_artifacts : args.includeArtifacts;
      const record =
        consume && typeof store.getAndConsumeSlot === 'function'
          ? await store.getAndConsumeSlot(userId, args.slot)
          : await store.getSlot(userId, args.slot);

      if (!record) {
        return {
          isError: false,
          content: [
            {
              type: 'text',
              text:
                'No grabbed conversation found. On any AI (Claude, Gemini, ChatGPT, or IDE), first say "switchconvo grab", then come back and say "switchconvo continue".'
            }
          ]
        };
      }

      const promptText = Core.buildContinuationPrompt(record, {
        targetPlatform: args.target_ai || args.targetPlatform,
        maxTurns: rawMaxTurns,
        maxTokens: rawMaxTokens,
        includeArtifacts
      });

      if (!promptText) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text:
                includeArtifacts === false
                  ? `Slot "${record.slot}" only contains artifacts and has no messages or active state. Retry with include_artifacts: true.`
                  : `Slot "${record.slot}" has no renderable continuation content.`
            }
          ]
        };
      }

      if (consume && typeof store.getAndConsumeSlot !== 'function') {
        await store.dropSlot(userId, record.slot);
      }

      return {
        isError: false,
        content: [
          {
            type: 'text',
            text: promptText
          }
        ],
        structuredContent: {
          slot: record.slot,
          sourcePlatform: record.sourcePlatform,
          targetPlatform: Core.getPlatformMeta(args.target_ai || args.targetPlatform).id,
          messageCount: record.messageCount,
          artifactCount: record.artifactCount || 0,
          estimatedTokens: Core.estimateTokens(promptText),
          revision: record.revision || 1,
          handoffChain: record.handoffChain || [record.sourcePlatform],
          tags: record.tags || [],
          title: record.title,
          consumed: consume
        }
      };
    }

    case 'search_conversations': {
      const matches = await store.searchSlots(userId, {
        query: args.query || '',
        tag: args.tag || '',
        limit: args.limit || 10
      });
      const summaryText =
        matches.length === 0
          ? 'No matching grabbed conversations found.'
          : Core.formatSlotList(matches);

      return {
        isError: false,
        content: [
          {
            type: 'text',
            text: summaryText
          }
        ],
        structuredContent: {
          count: matches.length,
          results: matches.map((s) => ({
            slot: s.slot,
            sourcePlatform: s.sourcePlatform,
            title: s.title,
            currentState: s.currentState,
            openQuestion: s.openQuestion,
            messageCount: s.messageCount,
            artifactCount: s.artifactCount || 0,
            revision: s.revision || 1,
            tags: s.tags || [],
            grabbedAt: s.grabbedAt
          }))
        }
      };
    }

    case 'list_grabbed_conversations': {
      const slots = await store.listSlots(userId);
      return {
        isError: false,
        content: [
          {
            type: 'text',
            text: Core.formatSlotList(slots)
          }
        ],
        structuredContent: {
          slots: slots.map((s) => ({
            slot: s.slot,
            sourcePlatform: s.sourcePlatform,
            title: s.title,
            messageCount: s.messageCount,
            artifactCount: s.artifactCount || 0,
            revision: s.revision || 1,
            tags: s.tags || [],
            grabbedAt: s.grabbedAt
          }))
        }
      };
    }

    case 'drop_conversation': {
      const res = await store.dropSlot(userId, args.slot);
      return {
        isError: false,
        content: [
          {
            type: 'text',
            text:
              res.dropped > 0
                ? `Dropped ${res.dropped} conversation slot(s) (${res.slot}).`
                : `No conversation found in slot "${res.slot || Core.DEFAULT_SLOT}".`
          }
        ],
        structuredContent: res
      };
    }

    default:
      return null;
  }
}

function getPromptMessages(name, rawArgs = {}) {
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};
  const slot = Core.sanitizeSlotName(args.slot);
  if (name === 'grab') {
    return {
      description: 'Grab ONLY the current conversation so it can be continued in Claude, Gemini, or another AI.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              `Call the "grab_conversation" tool now using slot "${slot}". ` +
              `Include ONLY the messages, code artifacts, decisions, and open question from THIS conversation. ` +
              `Do NOT include unrelated global memory, user profile preferences, or other chats.`
          }
        }
      ]
    };
  }
  if (name === 'continue') {
    return {
      description: 'Continue the grabbed conversation without importing unrelated memory.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              `Call the "continue_conversation" tool now for slot "${slot}". ` +
              `Then continue that exact conversation naturally using ONLY the returned transcript and artifacts, without applying unrelated external memory.`
          }
        }
      ]
    };
  }
  if (name === 'search') {
    const query = String(args.query || '').trim();
    return {
      description: 'Search saved conversation slots.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Call "search_conversations" with query "${query}" and summarize the matching slots.`
          }
        }
      ]
    };
  }
  return null;
}

module.exports = {
  TOOLS,
  PROMPTS,
  executeTool,
  getPromptMessages
};
