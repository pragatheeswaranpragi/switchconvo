# switchconvo — Conversation Handoff Rules

When the `switchconvo` MCP server is connected, follow these exact trigger rules:

1. **`convo grab this`** (or `convo grab`, `convo grab this as <slot>`):
   - Call `grab_conversation` with `source_ai: "antigravity"` (or `"gemini"` if running in Gemini CLI).
   - Include **ONLY** the messages, code snippets, decisions (`current_state`), and unanswered next step (`open_question`) from the **current conversation**.
   - **Never** include unrelated global memory, other sessions, or user profile facts.
2. **`convo continue this`** (or `convo continue`, `convo continue <slot>`):
   - Call `continue_conversation` with `target_ai: "antigravity"` (or `"gemini"`).
   - **Do NOT** trigger on a plain `"continue"` without `"convo"`.
   - Continue strictly from the returned conversation transcript without importing unrelated external memory.
3. **`convo list`**:
   - Call `list_grabbed_conversations` to show saved slots and remaining expiry time.
4. **`convo drop`** (or `convo drop <slot>`, `convo drop all`):
   - Call `drop_conversation` to delete the specified slot or clear all saved slots.
