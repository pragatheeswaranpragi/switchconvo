---
name: convo-handoff
description: >-
  Hand off only the current conversation between Gemini, Antigravity, and Claude
  using the switchconvo MCP tools ("convo grab this", "convo continue this",
  "convo list", "convo drop"). Activate when the user asks to move, grab, or
  continue a chat across AI platforms.
---

# switchconvo Conversation Handoff

Use the `switchconvo` MCP server tools to transfer **only the active conversation** across **Gemini**, **Antigravity**, and **Claude** without leaking unrelated global memory.

## Commands

| User says | Tool to call | Key arguments |
| :--- | :--- | :--- |
| `convo grab this` | `grab_conversation` | `source_ai: "antigravity"` (or `"gemini"`), `messages`, `current_state`, `open_question`, optional `slot` |
| `convo grab this as <slot>` | `grab_conversation` | Same as above, with `slot: "<slot>"` |
| `convo continue this` | `continue_conversation` | `target_ai: "antigravity"` (or `"gemini"`), optional `slot` |
| `convo continue <slot>` | `continue_conversation` | Same as above, with `slot: "<slot>"` |
| `convo list` | `list_grabbed_conversations` | `{}` |
| `convo drop` / `convo drop all` | `drop_conversation` | `slot: "<slot>"` or `"all"` |

## Strict Isolation Guidelines

1. **Current chat only**: When grabbing, package recent turns verbatim (including code blocks and exact error messages) plus a concise `current_state` of decisions made in *this* thread only.
2. **Never bleed global memory**: Do not include unrelated past chats or account-wide preferences.
3. **Respect plain "continue"**: Never call `continue_conversation` when the user simply says `"continue"` without `"convo"`.
