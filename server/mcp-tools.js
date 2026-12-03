const Core = require('../shared/handoff-core');

const TOOLS = [
  {
    name: 'grab_conversation',
    title: 'Brainer Grab This',
    description:
      'Unique command: "Brainer grab this" (or "Brainer grab this as <slot>"). Saves ONLY the current conversation so it can be continued in another AI (Claude or Gemini, on web or mobile). Trigger this ONLY when the user invokes the Brainer grab command (e.g., "Brainer grab this"). IMPORTANT: Include ONLY messages and active state from the CURRENT conversation — do NOT include unrelated global memory, user profile facts, or other chats.',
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
          enum: ['claude', 'gemini'],
          description: 'Which AI platform this conversation is being grabbed from ("claude" or "gemini").'
        },
        title: {
          type: 'string',
          description: 'Short descriptive title of this specific conversation.'
        },
        messages: {
          type: 'array',
          description: 'Ordered messages from ONLY the current conversation (include recent turns verbatim, preserving code snippets and exact details).',
          items: {
            type: 'object',
            properties: {
              role: {
                type: 'string',
                enum: ['user', 'assistant']
              },
              content: {
                type: 'string'
              }
            },
            required: ['role', 'content']
          }
        },
        current_state: {
          type: 'string',
          description: 'Optional concise summary of key decisions, constraints, or code state established in THIS conversation only.'
        },
        open_question: {
          type: 'string',
          description: 'Optional exact unanswered request or next step to continue with.'
        },
        slot: {
          type: 'string',
          description: 'Optional slot name (defaults to "latest"). Use a short name like "auth-bug" if keeping multiple separate threads.'
        }
      },
      required: ['source_ai', 'messages']
    }
  },
  {
    name: 'continue_conversation',
    title: 'Brainer Continue',
    description:
      'Unique command: "Brainer continue" (or "Brainer continue <slot>"). Retrieves a previously grabbed conversation from Claude or Gemini and continues ONLY that conversation here (without pulling in unrelated external memory). Trigger this ONLY when the user says "Brainer continue" (do NOT trigger on plain "continue" without "Brainer").',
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
          enum: ['claude', 'gemini'],
          description: 'Which AI platform is continuing the conversation ("claude" or "gemini").'
        },
        slot: {
          type: 'string',
          description: 'Optional slot name to resume (defaults to "latest", which returns the most recently grabbed conversation).'
        },
        max_turns: {
          type: 'number',
          description: 'Optional limit on how many recent messages to include (0 or omitted returns all saved messages in the thread).'
        },
        consume: {
          type: 'boolean',
          description: 'If true, deletes the slot immediately after retrieving it. Defaults to false.'
        }
      },
      required: ['target_ai']
    }
  },
  {
    name: 'list_grabbed_conversations',
    title: 'List Grabbed Conversations',
    description: 'List all currently saved conversation handoff slots ready to continue.',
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
    title: 'Drop Grabbed Conversation',
    description: 'Clear/delete a grabbed conversation slot (or "all") when you are done with it.',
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
          description: 'Slot name to delete, or "all" to clear all grabbed conversations. Defaults to "latest".'
        }
      }
    }
  }
];

const PROMPTS = [
  {
    name: 'grab',
    title: 'Brainer grab this',
    description: 'Package ONLY the current conversation (no external memory) to continue on Claude or Gemini.',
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
    title: 'Brainer continue',
    description: 'Resume the grabbed conversation right where it left off without unrelated memory.',
    arguments: [
      {
        name: 'slot',
        description: 'Optional slot name (defaults to "latest").',
        required: false
      }
    ]
  }
];

async function executeTool(store, userId, name, args = {}) {
  switch (name) {
    case 'grab_conversation': {
      const payload = Core.createHandoffPayload({
        sourcePlatform: args.source_ai || args.sourcePlatform,
        title: args.title,
        messages: args.messages,
        currentState: args.current_state || args.currentState,
        openQuestion: args.open_question || args.openQuestion,
        slot: args.slot
      });

      if (payload.messages.length === 0 && !payload.currentState) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Cannot grab an empty conversation. Include at least one message or active thread state from the current chat.'
            }
          ]
        };
      }

      const saved = await store.saveSlot(userId, payload);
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
          title: saved.title,
          grabbedAt: saved.grabbedAt
        }
      };
    }

    case 'continue_conversation': {
      const record = await store.getSlot(userId, args.slot);
      if (!record) {
        return {
          isError: false,
          content: [
            {
              type: 'text',
              text:
                'No grabbed conversation found. On Claude or Gemini (web or mobile), first say "Brainer grab this", then come back and say "Brainer continue".'
            }
          ]
        };
      }

      const promptText = Core.buildContinuationPrompt(record, {
        targetPlatform: args.target_ai || args.targetPlatform,
        maxTurns: args.max_turns || args.maxTurns
      });

      if (args.consume === true) {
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
          targetPlatform: Core.getPlatformMeta(args.target_ai).id,
          messageCount: record.messageCount,
          title: record.title,
          consumed: Boolean(args.consume)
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

function getPromptMessages(name, args = {}) {
  const slot = Core.sanitizeSlotName(args.slot);
  if (name === 'grab') {
    return {
      description: 'Grab ONLY the current conversation so it can be continued in Claude or Gemini.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              `Call the "grab_conversation" tool now using slot "${slot}". ` +
              `Include ONLY the messages, code, decisions, and open question from THIS conversation. ` +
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
              `Then continue that exact conversation naturally using ONLY the returned transcript, without applying unrelated external memory.`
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
