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
        team: {
          type: 'string',
          description: 'Optional shared team slug or ID to save into a shared team vault instead of your personal vault.'
        },
        mode: {
          type: 'string',
          enum: ['overwrite', 'append'],
          description: '"overwrite" (default) or "append" to merge multi-hop turns/artifacts.'
        },
        ttl_hours: {
          type: 'number',
          description: 'Expiration in hours (default 24, max 168).'
        },
        redact_secrets: {
          type: 'boolean',
          description: 'Automatically redact detected API keys, JWTs, Bearer tokens, and private keys (default true).'
        },
        expected_revision: {
          type: 'number',
          description: 'Optional optimistic concurrency guard: fail if the target slot current revision does not match this number (use 0 to require a brand-new slot).'
        },
        idempotency_key: {
          type: 'string',
          description: 'Optional client-generated idempotency key so retries of the same grab do not duplicate revisions.'
        },
        workspace: {
          type: 'object',
          description: 'Optional IDE/CLI project context envelope (Mode A same-machine & Mode B cross-machine patch handoff).',
          properties: {
            repo: {
              type: 'object',
              properties: {
                remote_url: { type: 'string', description: 'Git origin remote URL.' },
                branch: { type: 'string', description: 'Current git branch.' },
                base_commit: { type: 'string', description: 'Current git HEAD commit SHA.' },
                workspace_name: { type: 'string', description: 'Project or repository name.' },
                root_path: { type: 'string', description: 'Local workspace root path (for Mode A same-machine detection).' }
              }
            },
            touched_files: {
              type: 'array',
              description: 'Modified or actively investigated files.',
              items: {
                type: 'object',
                properties: {
                  path: { type: 'string' },
                  status: { type: 'string', description: 'e.g. "modified", "added", "deleted", "read"' },
                  summary: { type: 'string' }
                },
                required: ['path']
              }
            },
            task_plan: {
              type: 'object',
              description: 'Structured execution checklist.',
              properties: {
                done: { type: 'array', items: { type: 'string' } },
                in_progress: { type: 'array', items: { type: 'string' } },
                next: { type: 'array', items: { type: 'string' } },
                blockers: { type: 'array', items: { type: 'string' } }
              }
            },
            diagnostics: {
              type: 'object',
              description: 'Latest terminal command, exit code, or failing test output.',
              properties: {
                last_command: { type: 'string' },
                exit_code: { type: 'number' },
                error_summary: { type: 'string' }
              }
            },
            patch: {
              type: 'object',
              description: 'Optional uncommitted git diff for Mode B cross-machine/teammate handoff. Use patch_id from POST /api/patches for large diffs, or inline_diff for small diffs.',
              properties: {
                patch_id: { type: 'string', description: 'Encrypted patch ID returned by POST /api/patches.' },
                inline_diff: { type: 'string', description: 'Small unified git diff (sensitive files and secrets are stripped automatically).' },
                untracked_files: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      path: { type: 'string' },
                      content: { type: 'string' }
                    },
                    required: ['path', 'content']
                  }
                }
              }
            }
          }
        }
      },
      required: ['source_ai', 'messages']
    }
  },
  {
    name: 'continue_conversation',
    title: 'SwitchConvo Continue',
    description:
      'Command: "switchconvo continue" (or "switchconvo continue <slot>", "switchconvo continue team:<slug>/<slot>", "switchconvo continue share:<code>", alias "convo continue"). Loads a grabbed chat, auto-synced team workspace, or shared handoff to resume ONLY that thread here without external memory. Do not trigger on plain "continue".',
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
          description: 'Slot name to resume (default "latest"), "team:<slug>/<slot>" for a shared team slot, or "share:<code>" for a teammate share.'
        },
        team: {
          type: 'string',
          description: 'Optional shared team slug or ID to resume a teammate slot from (without needing a share code).'
        },
        share_code: {
          type: 'string',
          description: 'Optional teammate share code (e.g. "sc_...") to resume a shared conversation or project.'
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
        include_patch: {
          type: 'boolean',
          description: 'Include Mode B workspace patch metadata/diff and safe resume protocol (default true).'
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
    name: 'share_conversation',
    title: 'SwitchConvo Share',
    description:
      'Command: "switchconvo share <slot>". Creates an encrypted, expiring, burn-after-read share code (with optional Mode B project patch) so a teammate or another account can resume this conversation/project.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false
    },
    inputSchema: {
      type: 'object',
      properties: {
        slot: {
          type: 'string',
          description: 'Slot name to share (default "latest").'
        },
        ttl_minutes: {
          type: 'number',
          description: 'Share expiration in minutes (default 60, max 1440).'
        },
        burn_after_read: {
          type: 'boolean',
          description: 'Destroy share after first read (default true).'
        },
        max_reads: {
          type: 'number',
          description: 'Maximum reads when burn_after_read is false (default 5, max 50).'
        },
        include_patch: {
          type: 'boolean',
          description: 'Bundle any attached encrypted workspace patch into the share (default true).'
        },
        idempotency_key: {
          type: 'string',
          description: 'Optional client-generated idempotency key so retries return the same share code instead of creating duplicates.'
        }
      }
    }
  },
  {
    name: 'revoke_share',
    title: 'SwitchConvo Revoke Share',
    description: 'Command: "switchconvo revoke <share_code>". Immediately invalidates an active share code you created.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {
        share_code: {
          type: 'string',
          description: 'Share code or share ID to revoke.'
        }
      },
      required: ['share_code']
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
        team: {
          type: 'string',
          description: 'Optional shared team slug or ID to search inside a team vault.'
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
    description: 'Command: "switchconvo list" (or "switchconvo list team:<slug>"). List all saved or auto-synced handoff slots ready to continue.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {
        team: {
          type: 'string',
          description: 'Optional shared team slug or ID to list slots from a shared team vault.'
        }
      }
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
        },
        team: {
          type: 'string',
          description: 'Optional shared team slug or ID.'
        }
      }
    }
  },
  {
    name: 'create_team',
    title: 'SwitchConvo Create Team',
    description: 'Create a shared team vault so teammates can auto-sync on file save and continue each other\'s work without manual grab/share.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false
    },
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Human-readable team name (e.g. "Backend Team").'
        },
        slug: {
          type: 'string',
          description: 'Short URL-safe team slug (e.g. "backend").'
        }
      }
    }
  },
  {
    name: 'join_team',
    title: 'SwitchConvo Join Team',
    description: 'Join a shared team vault using an invite code (sct_...) so you can list and continue teammates\' auto-synced work.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {
        invite_code: {
          type: 'string',
          description: 'Team invite code (e.g. "sct_...").'
        }
      },
      required: ['invite_code']
    }
  },
  {
    name: 'list_teams',
    title: 'SwitchConvo List Teams',
    description: 'List all shared team vaults you belong to.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true
    },
    inputSchema: {
      type: 'object',
      properties: {}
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
  },
  {
    name: 'grab-project',
    title: 'switchconvo grab project',
    description: 'Snapshot current IDE/CLI project state (git repo, branch, commit, touched files, task plan, diagnostics, and optional Mode B patch) + chat.',
    arguments: [
      {
        name: 'slot',
        description: 'Optional slot name (defaults to "latest").',
        required: false
      }
    ]
  },
  {
    name: 'continue-project',
    title: 'switchconvo continue project',
    description: 'Resume a grabbed or shared project handoff in an IDE/CLI using the Safe Resume Protocol (Mode A same-machine or Mode B patch apply).',
    arguments: [
      {
        name: 'slot',
        description: 'Slot name or "share:<code>" (defaults to "latest").',
        required: false
      }
    ]
  },
  {
    name: 'share',
    title: 'switchconvo share',
    description: 'Generate an encrypted, expiring, burn-after-read share code for a saved conversation or project slot.',
    arguments: [
      {
        name: 'slot',
        description: 'Optional slot name (defaults to "latest").',
        required: false
      }
    ]
  }
];

function hasAnyHandoffContent(input) {
  if (input.currentState && String(input.currentState).trim()) return true;
  if (input.workspace && typeof input.workspace === 'object' && !Array.isArray(input.workspace)) {
    if (Core.normalizeWorkspace(input.workspace)) return true;
  }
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

function parseTeamSlotRef(rawSlot, rawTeam) {
  const explicitTeam = String(rawTeam || '').trim();
  const slotStr = String(rawSlot || '').trim();
  if (explicitTeam) {
    return { teamRef: explicitTeam, slot: slotStr || undefined };
  }
  const m = slotStr.match(/^team:([^/\s]+)(?:\/(.+))?$/i);
  if (m) {
    return { teamRef: m[1], slot: m[2] ? m[2].trim() : undefined };
  }
  return { teamRef: '', slot: slotStr || undefined };
}

async function resolveVaultTarget(store, userId, rawSlot, rawTeam) {
  const { teamRef, slot } = parseTeamSlotRef(rawSlot, rawTeam);
  if (!teamRef) {
    return { ok: true, vaultId: userId, team: null, slot };
  }
  if (typeof store.resolveTeamVault !== 'function') {
    return {
      ok: false,
      error: {
        isError: true,
        content: [{ type: 'text', text: 'Shared team vaults are not supported by the current storage backend.' }]
      }
    };
  }
  const resolved = await store.resolveTeamVault(userId, teamRef);
  if (!resolved.ok) {
    return {
      ok: false,
      error: {
        isError: true,
        content: [
          {
            type: 'text',
            text:
              resolved.reason === 'forbidden'
                ? `Access denied: you are not a member of team "${teamRef}". Ask a teammate for the invite code and run join_team.`
                : `Team "${teamRef}" not found.`
          }
        ]
      }
    };
  }
  return { ok: true, vaultId: resolved.vaultId, team: resolved.team, slot };
}

async function executeTool(store, userId, name, rawArgs = {}, context = {}) {
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};
  const baseUrl = String((context && context.baseUrl) || '').replace(/\/+$/, '');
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

      if (args.workspace !== undefined && (args.workspace === null || typeof args.workspace !== 'object' || Array.isArray(args.workspace))) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Invalid "workspace" parameter: expected an object.' }]
        };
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

      const rawExpectedRev = args.expected_revision !== undefined ? args.expected_revision : args.expectedRevision;
      let expectedRevision;
      if (rawExpectedRev !== undefined && rawExpectedRev !== null && rawExpectedRev !== '') {
        const revNum = Number(rawExpectedRev);
        if (!Number.isInteger(revNum) || revNum < 0) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Invalid "expected_revision" parameter: expected a non-negative integer.' }]
          };
        }
        expectedRevision = revNum;
      }

      const targetVault = await resolveVaultTarget(store, userId, args.slot, args.team);
      if (!targetVault.ok) return targetVault.error;

      let workspaceInput = args.workspace;
      if (workspaceInput && workspaceInput.patch && typeof workspaceInput.patch === 'object') {
        const rawPatchId = workspaceInput.patch.patch_id || workspaceInput.patch.patchId;
        if (rawPatchId && typeof store.getPatch === 'function') {
          const storedPatch = await store.getPatch(targetVault.vaultId, rawPatchId) || await store.getPatch(userId, rawPatchId);
          if (!storedPatch) {
            return {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: `Patch "${rawPatchId}" not found or expired for this account. Upload the patch via POST /api/patches first.`
                }
              ]
            };
          }
          workspaceInput = {
            ...workspaceInput,
            patch: {
              ...workspaceInput.patch,
              patchId: storedPatch.patchId,
              sha256: storedPatch.sha256,
              byteSize: storedPatch.byteSize,
              fileCount: storedPatch.fileCount
            }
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
        slot: targetVault.slot,
        workspace: workspaceInput,
        redactSecrets: args.redact_secrets !== undefined ? args.redact_secrets : args.redactSecrets
      };

      if (!hasAnyHandoffContent(normalizedInput)) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Cannot grab an empty conversation. Include at least one message, code artifact, workspace context, or active thread state from the current chat.'
            }
          ]
        };
      }

      const maxGrabTokens = Number(context.maxGrabTokens || process.env.SWITCHCONVO_MAX_GRAB_TOKENS || 0);
      if (Number.isFinite(maxGrabTokens) && maxGrabTokens > 0) {
        const incomingEstTokens = Core.estimateTokens(
          String(normalizedInput.currentState || '') +
            String(normalizedInput.openQuestion || '') +
            (Array.isArray(normalizedInput.messages) ? normalizedInput.messages.map((m) => (m && m.content) || '').join('') : '') +
            (Array.isArray(normalizedInput.artifacts) ? normalizedInput.artifacts.map((a) => (a && a.content) || '').join('') : '')
        );
        if (incomingEstTokens > maxGrabTokens) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Grab payload (~${incomingEstTokens} tokens) exceeds configured token budget limit of ${maxGrabTokens} tokens. Trim older turns or upload large diffs via POST /api/patches.`
              }
            ]
          };
        }
      }

      const mode = args.mode === 'append' ? 'append' : 'overwrite';
      const idemKey = args.idempotency_key || args.idempotencyKey || '';

      const runGrab = async () => {
        let saved;
        try {
          saved = await store.saveSlot(targetVault.vaultId, normalizedInput, {
            mode,
            ttlHours: rawTtl,
            expectedRevision
          });
        } catch (err) {
          if (err && err.name === 'StorageError' && err.code === 'STORAGE_REVISION_CONFLICT') {
            return {
              isError: true,
              content: [{ type: 'text', text: err.message }]
            };
          }
          throw err;
        }

        const estimatedTokens = Core.estimateTokens(
          (saved.currentState || '') +
            (saved.openQuestion || '') +
            (saved.messages || []).map((m) => m.content).join('') +
            (saved.artifacts || []).map((a) => a.content).join('')
        );

        if (context && context.metrics) {
          context.metrics.recordTokens(userId, { ingested: estimatedTokens });
          if (saved.security && saved.security.redactedCount > 0) {
            context.metrics.increment('secretsRedacted', saved.security.redactedCount);
          }
        }
        if (context && context.logger && saved.security && saved.security.redactedCount > 0) {
          context.logger.audit('secret_redaction', {
            requestId: context.requestId,
            slot: saved.slot,
            redactedCount: saved.security.redactedCount,
            categories: saved.security.redactedCategories
          });
        }

        const structured = {
          slot: saved.slot,
          team: targetVault.team ? targetVault.team.slug : undefined,
          sourcePlatform: saved.sourcePlatform,
          messageCount: saved.messageCount,
          artifactCount: saved.artifactCount || 0,
          estimatedTokens,
          revision: saved.revision || 1,
          handoffChain: saved.handoffChain || [saved.sourcePlatform],
          tags: saved.tags || [],
          title: saved.title,
          grabbedAt: saved.grabbedAt
        };
        if (saved.workspace) {
          structured.workspace = {
            repo: saved.workspace.repo,
            touchedFileCount: (saved.workspace.touchedFiles || []).length,
            hasPatch: Boolean(saved.workspace.patch),
            patchId: saved.workspace.patch ? saved.workspace.patch.patchId || undefined : undefined
          };
        }
        if (saved.security) {
          structured.security = saved.security;
        }

        return {
          isError: false,
          content: [
            {
              type: 'text',
              text: Core.formatGrabConfirmation(saved)
            }
          ],
          structuredContent: structured
        };
      };

      if (idemKey && context && context.idempotency) {
        const exec = await context.idempotency.execute(userId, `tool:grab:${idemKey}`, args, runGrab);
        if (exec.conflict) {
          if (context.metrics) context.metrics.increment('idempotencyConflicts');
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Idempotency conflict: key "${idemKey}" was already used with different grab_conversation arguments.`
              }
            ]
          };
        }
        if (exec.replayed && context.metrics) {
          context.metrics.increment('idempotencyReplayed');
        }
        return exec.replayed && exec.result && exec.result.structuredContent
          ? {
              ...exec.result,
              structuredContent: { ...exec.result.structuredContent, idempotencyReplayed: true }
            }
          : exec.result;
      }

      return runGrab();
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

      const rawSlotStr = String(args.slot || '').trim();
      const detectedShareCode =
        args.share_code ||
        args.shareCode ||
        (/^share:/i.test(rawSlotStr) || /^sc_[a-f0-9]+_[a-f0-9]+$/i.test(rawSlotStr) ? rawSlotStr : '');

      const consume = args.consume === true;
      const includeArtifacts = args.include_artifacts !== undefined ? args.include_artifacts : args.includeArtifacts;
      const includePatch = args.include_patch !== undefined ? args.include_patch : args.includePatch;

      let record = null;
      let shareMeta = null;
      let teamMeta = null;
      let targetVaultId = userId;
      if (detectedShareCode) {
        if (typeof store.consumeShare !== 'function') {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Share handoffs are not supported by the current storage backend.' }]
          };
        }
        const shared = await store.consumeShare(detectedShareCode, { readType: 'context' });
        if (!shared || !shared.record) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: 'Shared handoff code is invalid, expired, or has already been consumed.'
              }
            ]
          };
        }
        record = shared.record;
        shareMeta = {
          shareId: shared.shareId,
          shareCode: String(detectedShareCode).replace(/^share:/i, '').trim(),
          hasPatch: shared.hasPatch,
          burnAfterRead: shared.burnAfterRead,
          remainingReads: shared.remainingReads
        };
      } else {
        const targetVault = await resolveVaultTarget(store, userId, args.slot, args.team);
        if (!targetVault.ok) return targetVault.error;
        targetVaultId = targetVault.vaultId;
        teamMeta = targetVault.team;
        record =
          consume && typeof store.getAndConsumeSlot === 'function'
            ? await store.getAndConsumeSlot(targetVaultId, targetVault.slot)
            : await store.getSlot(targetVaultId, targetVault.slot);
      }

      if (!record) {
        return {
          isError: false,
          content: [
            {
              type: 'text',
              text: teamMeta
                ? `No synced or grabbed conversation found in team "${teamMeta.slug}". Have a teammate run file-save sync or "switchconvo grab" into team "${teamMeta.slug}".`
                : 'No grabbed conversation found. On any AI (Claude, Gemini, ChatGPT, or IDE), first say "switchconvo grab", then come back and say "switchconvo continue".'
            }
          ]
        };
      }

      const built = Core.buildContinuationPromptWithStats(record, {
        targetPlatform: args.target_ai || args.targetPlatform,
        maxTurns: rawMaxTurns,
        maxTokens: rawMaxTokens,
        includeArtifacts,
        includePatch,
        baseUrl,
        shareCode: shareMeta ? shareMeta.shareCode : '',
        teamSlug: teamMeta ? teamMeta.slug : ''
      });
      const promptText = built.text;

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

      if (!shareMeta && consume && typeof store.getAndConsumeSlot !== 'function') {
        await store.dropSlot(targetVaultId, record.slot);
      }

      if (context && context.metrics) {
        context.metrics.recordTokens(userId, {
          served: built.stats.estimatedTokens,
          trimmed: built.stats.trimmedTurns > 0 ? Math.max(0, Core.estimateTokens((record.messages || []).map((m) => m.content).join('')) - built.stats.estimatedTokens) : 0
        });
      }
      if (shareMeta && context && context.logger) {
        context.logger.audit('share_consumed', {
          requestId: context.requestId,
          shareId: shareMeta.shareId,
          remainingReads: shareMeta.remainingReads
        });
      }

      const structured = {
        slot: record.slot,
        team: teamMeta ? teamMeta.slug : undefined,
        sourcePlatform: record.sourcePlatform,
        targetPlatform: Core.getPlatformMeta(args.target_ai || args.targetPlatform).id,
        messageCount: record.messageCount,
        artifactCount: record.artifactCount || 0,
        estimatedTokens: built.stats.estimatedTokens,
        tokenBudget: built.stats,
        revision: record.revision || 1,
        handoffChain: record.handoffChain || [record.sourcePlatform],
        tags: record.tags || [],
        title: record.title,
        consumed: Boolean(consume || (shareMeta && shareMeta.burnAfterRead))
      };
      if (record.workspace) {
        structured.workspace = {
          repo: record.workspace.repo,
          touchedFileCount: (record.workspace.touchedFiles || []).length,
          hasPatch: Boolean(record.workspace.patch),
          patchId: record.workspace.patch ? record.workspace.patch.patchId || undefined : undefined
        };
      }
      if (shareMeta) {
        structured.share = {
          shareId: shareMeta.shareId,
          hasPatch: shareMeta.hasPatch,
          burnAfterRead: shareMeta.burnAfterRead,
          remainingReads: shareMeta.remainingReads
        };
      }

      return {
        isError: false,
        content: [
          {
            type: 'text',
            text: promptText
          }
        ],
        structuredContent: structured
      };
    }

    case 'share_conversation': {
      if (typeof store.createShare !== 'function') {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Sharing is not supported by the current storage backend.' }]
        };
      }
      const ttlMinutes = args.ttl_minutes !== undefined ? args.ttl_minutes : args.ttlMinutes;
      if (ttlMinutes !== undefined && ttlMinutes !== null && (!Number.isFinite(Number(ttlMinutes)) || Number(ttlMinutes) <= 0)) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Invalid "ttl_minutes" parameter: expected a positive number.' }]
        };
      }
      const burnAfterRead =
        args.burn_after_read !== undefined
          ? args.burn_after_read === true
          : args.burnAfterRead !== undefined
            ? args.burnAfterRead === true
            : true;
      const maxReads = args.max_reads !== undefined ? args.max_reads : args.maxReads;
      const includePatch = args.include_patch !== false && args.includePatch !== false;

      const record = await store.getSlot(userId, args.slot);
      if (!record) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `No grabbed conversation found in slot "${Core.sanitizeSlotName(args.slot)}". Run "switchconvo grab" first.`
            }
          ]
        };
      }

      let patchRecord = null;
      const attachedPatchId = record.workspace && record.workspace.patch && record.workspace.patch.patchId;
      if (includePatch && attachedPatchId && typeof store.getPatch === 'function') {
        patchRecord = await store.getPatch(userId, attachedPatchId);
      }

      const shareIdemKey = args.idempotency_key || args.idempotencyKey || '';
      const runShare = async () => {
        const created = await store.createShare(userId, record, patchRecord, {
          ttlMinutes,
          burnAfterRead,
          maxReads
        });

        if (context && context.logger) {
          context.logger.audit('share_created', {
            requestId: context.requestId,
            shareId: created.shareId,
            slot: created.slot,
            burnAfterRead: created.burnAfterRead,
            hasPatch: created.hasPatch
          });
        }

        const expiryIso = new Date(created.expiresAtMs).toISOString();
        const policy = created.burnAfterRead
          ? 'burn-after-read (1 use)'
          : `up to ${created.maxReads} reads`;
        const patchNote = created.hasPatch ? ' (includes encrypted Mode B workspace patch)' : '';
        const text =
          `Created encrypted share code for slot "${created.slot}"${patchNote}.\n` +
          `Share Code: ${created.shareCode}\n` +
          `Policy: ${policy} | Expires: ${expiryIso}\n\n` +
          `Send this command to your teammate or target CLI/IDE:\n` +
          `"switchconvo continue share:${created.shareCode}"`;

        return {
          isError: false,
          content: [{ type: 'text', text }],
          structuredContent: {
            shareCode: created.shareCode,
            shareId: created.shareId,
            slot: created.slot,
            hasPatch: created.hasPatch,
            burnAfterRead: created.burnAfterRead,
            maxReads: created.maxReads,
            expiresAt: expiryIso
          }
        };
      };

      if (shareIdemKey && context && context.idempotency) {
        const exec = await context.idempotency.execute(userId, `tool:share:${shareIdemKey}`, args, runShare);
        if (exec.conflict) {
          if (context.metrics) context.metrics.increment('idempotencyConflicts');
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Idempotency conflict: key "${shareIdemKey}" was already used with different share_conversation arguments.`
              }
            ]
          };
        }
        if (exec.replayed && context.metrics) {
          context.metrics.increment('idempotencyReplayed');
        }
        return exec.result;
      }

      return runShare();
    }

    case 'revoke_share': {
      if (typeof store.revokeShare !== 'function') {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Share revocation is not supported by the current storage backend.' }]
        };
      }
      const code = String(args.share_code || args.shareCode || '').trim();
      if (!code) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Missing required "share_code" parameter.' }]
        };
      }
      const revoked = await store.revokeShare(userId, code);
      return {
        isError: false,
        content: [
          {
            type: 'text',
            text: revoked
              ? 'Share code revoked and permanently deleted.'
              : 'Share code not found, already expired/consumed, or not owned by this account.'
          }
        ],
        structuredContent: { revoked }
      };
    }

    case 'search_conversations': {
      const targetVault = await resolveVaultTarget(store, userId, undefined, args.team);
      if (!targetVault.ok) return targetVault.error;
      const matches = await store.searchSlots(targetVault.vaultId, {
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
          team: targetVault.team ? targetVault.team.slug : undefined,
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
            syncMeta: s.syncMeta || undefined,
            grabbedAt: s.grabbedAt
          }))
        }
      };
    }

    case 'list_grabbed_conversations': {
      const targetVault = await resolveVaultTarget(store, userId, undefined, args.team);
      if (!targetVault.ok) return targetVault.error;
      const slots = await store.listSlots(targetVault.vaultId);
      return {
        isError: false,
        content: [
          {
            type: 'text',
            text: Core.formatSlotList(slots)
          }
        ],
        structuredContent: {
          team: targetVault.team ? targetVault.team.slug : undefined,
          slots: slots.map((s) => ({
            slot: s.slot,
            sourcePlatform: s.sourcePlatform,
            title: s.title,
            messageCount: s.messageCount,
            artifactCount: s.artifactCount || 0,
            revision: s.revision || 1,
            tags: s.tags || [],
            syncMeta: s.syncMeta || undefined,
            grabbedAt: s.grabbedAt
          }))
        }
      };
    }

    case 'drop_conversation': {
      const targetVault = await resolveVaultTarget(store, userId, args.slot, args.team);
      if (!targetVault.ok) return targetVault.error;
      const res = await store.dropSlot(targetVault.vaultId, targetVault.slot);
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

    case 'create_team': {
      if (typeof store.createTeam !== 'function') {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Shared team vaults are not supported by the current storage backend.' }]
        };
      }
      try {
        const team = await store.createTeam(userId, {
          name: args.name || '',
          slug: args.slug || ''
        });
        const text =
          `Created shared team vault "${team.name}" (slug: "${team.slug}").\n` +
          `Invite Code: ${team.inviteCode}\n\n` +
          `1. Share this invite code with teammates so they can join with join_team.\n` +
          `2. Start auto-sync on file save: node scripts/switchconvo-sync.js --team ${team.slug}\n` +
          `3. Any teammate can continue synced work anytime: "switchconvo continue team:${team.slug}"`;
        return {
          isError: false,
          content: [{ type: 'text', text }],
          structuredContent: {
            teamId: team.teamId,
            slug: team.slug,
            name: team.name,
            role: team.role,
            inviteCode: team.inviteCode,
            memberCount: team.memberCount
          }
        };
      } catch (err) {
        if (err && err.name === 'StorageError' && err.code === 'STORAGE_TEAM_EXISTS') {
          return {
            isError: true,
            content: [{ type: 'text', text: err.message }]
          };
        }
        throw err;
      }
    }

    case 'join_team': {
      if (typeof store.joinTeam !== 'function') {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Shared team vaults are not supported by the current storage backend.' }]
        };
      }
      const inviteCode = String(args.invite_code || args.inviteCode || '').trim();
      if (!inviteCode) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Missing required "invite_code" parameter.' }]
        };
      }
      const joined = await store.joinTeam(userId, inviteCode);
      if (!joined) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Invalid team invite code.' }]
        };
      }
      return {
        isError: false,
        content: [
          {
            type: 'text',
            text:
              `Joined team "${joined.name}" (slug: "${joined.slug}", ${joined.memberCount} member(s)).\n` +
              `You can now list teammates' auto-synced work with "switchconvo list team:${joined.slug}" or resume with "switchconvo continue team:${joined.slug}".`
          }
        ],
        structuredContent: {
          teamId: joined.teamId,
          slug: joined.slug,
          name: joined.name,
          role: joined.role,
          memberCount: joined.memberCount
        }
      };
    }

    case 'list_teams': {
      if (typeof store.listUserTeams !== 'function') {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Shared team vaults are not supported by the current storage backend.' }]
        };
      }
      const teams = await store.listUserTeams(userId);
      const text =
        teams.length === 0
          ? 'You are not a member of any shared team vaults yet. Call create_team or join_team.'
          : teams
              .map(
                (t) =>
                  `• team "${t.slug}" ("${t.name}") | role: ${t.role} | ${t.memberCount} member(s)${t.inviteCode ? ` | invite: ${t.inviteCode}` : ''}`
              )
              .join('\n');
      return {
        isError: false,
        content: [{ type: 'text', text }],
        structuredContent: {
          teams: teams.map((t) => ({
            teamId: t.teamId,
            slug: t.slug,
            name: t.name,
            role: t.role,
            memberCount: t.memberCount,
            inviteCode: t.inviteCode
          }))
        }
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
  if (name === 'grab-project') {
    return {
      description: 'Grab current IDE/CLI project state (git repo, touched files, task plan, diagnostics, optional Mode B patch) and conversation.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              `Inspect the current local git workspace (\`git remote get-url origin\`, \`git rev-parse --abbrev-ref HEAD\`, \`git rev-parse HEAD\`, \`git status --porcelain\`). ` +
              `If uncommitted changes exist for cross-machine handoff, either pipe \`git diff\` to POST /api/patches to get a \`patch_id\` (recommended for large diffs) or pass a small \`inline_diff\` (never include .env or key files). ` +
              `Then call "grab_conversation" using slot "${slot}" with the \`workspace\` object (repo, touched_files, task_plan, diagnostics, patch) plus ONLY the messages, artifacts, and decisions from THIS chat.`
          }
        }
      ]
    };
  }
  if (name === 'continue-project') {
    const target = String(args.slot || '').trim() || slot;
    return {
      description: 'Resume a grabbed or shared project handoff in an IDE/CLI using the Safe Resume Protocol.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              `Call "continue_conversation" for "${target}" (with include_patch: true). ` +
              `Follow the returned SAFE RESUME PROTOCOL strictly: inspect local git state first, skip patch if already on the same machine (Mode A), or dry-run \`git apply --check\` and ask user confirmation before applying (Mode B).`
          }
        }
      ]
    };
  }
  if (name === 'share') {
    return {
      description: 'Create an encrypted, expiring, burn-after-read share code for a slot.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Call "share_conversation" for slot "${slot}" and present the returned share code and teammate continue command.`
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
