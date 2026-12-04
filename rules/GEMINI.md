# switchconvo — Gemini Conversation Handoff

When the `switchconvo` MCP server is connected:

- **`convo grab this`** (or `convo grab this as <slot>`): Call `grab_conversation` with `source_ai: "gemini"` and include **only** the messages, code, and active decisions from the current conversation (no global memory).
- **`convo continue this`** (or `convo continue <slot>`): Call `continue_conversation` with `target_ai: "gemini"`. Never trigger on plain `"continue"` without `"convo"`.
- **`convo list`**: Call `list_grabbed_conversations`.
- **`convo drop`** / **`convo drop all`**: Call `drop_conversation`.
