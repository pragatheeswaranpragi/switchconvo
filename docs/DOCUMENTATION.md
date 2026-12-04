# switchconvo AI Plugin — Full Documentation

**switchconvo** (`switchconvo-ai-plugin`, v2.0.0) is a zero-dependency **Remote Streamable HTTP MCP** (Model Context Protocol) server that enables **bidirectional, conversation-only handoff** between **Claude** and **Gemini** across **Web, Desktop, and iOS/Android Mobile Apps** — with no browser extension required.

* Say **"switchconvo grab this"** in Claude (or Gemini) to capture *only* the current conversation.
* Say **"switchconvo continue"** in Gemini (or Claude) to resume *only* that exact thread with strict isolation rules so unrelated global account memory is never imported.

For step-by-step setup (Local, Vercel, Docker, Claude & Gemini pairing), see the dedicated [Installation Guide](./INSTALLATION.md).

---

## 1. System Architecture

switchconvo exposes a single HTTP service (`server/server.js`) that serves:

1. **OAuth 2.1 + PKCE + RFC 9728 Discovery** (`server/auth.js`) so Claude and Gemini cloud connectors can discover, register, and authenticate securely.
2. **Streamable HTTP MCP Endpoint** (`/mcp`, `server/mcp-handler.js`) implementing JSON-RPC 2.0 over HTTP `POST`, optional SSE heartbeats over `GET`, and session termination over `DELETE`.
3. **MCP Tools & Prompts** (`server/mcp-tools.js`) for grabbing, continuing, listing, and dropping conversation slots.
4. **Conversation Isolation Engine** (`shared/handoff-core.js`) that normalizes turns and wraps transcripts in strict scoping directives.
5. **Dual-Mode Slot Storage** (`server/store.js`) supporting atomic local JSON persistence (`SlotStore`) and serverless-safe Upstash Redis / Vercel KV REST persistence (`RedisSlotStore`).

```mermaid
flowchart LR
    subgraph Clients["AI Clients (Web & Mobile)"]
        C["Claude App / Web"]
        G["Gemini App / Web"]
    end

    subgraph Edge["HTTP / Serverless Entry"]
        V["Vercel (api/index.js) or Node HTTP (server/server.js)"]
    end

    subgraph Auth["Auth & Discovery (server/auth.js)"]
        W["/.well-known/oauth-*"]
        O["/oauth/register, /authorize, /token"]
    end

    subgraph MCP["MCP Engine"]
        H["McpHandler (/mcp)"]
        T["mcp-tools.js (4 tools, 2 prompts)"]
        Core["handoff-core.js (Isolation & Prompt Builder)"]
    end

    subgraph Storage["Persistence (server/store.js)"]
        FS["SlotStore (JSON /tmp or data/slots.json)"]
        KV["RedisSlotStore (Upstash / Vercel KV REST)"]
    end

    C <-->|"HTTPS + Bearer"| V
    G <-->|"HTTPS + Bearer"| V
    V --> Auth
    V --> H
    H --> T
    T --> Core
    T --> Storage
```

### Repository Layout

| Path | Responsibility |
| :--- | :--- |
| `api/index.js` | Vercel serverless function entrypoint exporting `createRequestHandler()` with `bodyParser: false` |
| `vercel.json` | Routes all incoming paths (`/(.*)`) to `/api/index.js` |
| `server/server.js` | HTTP router, CORS, payload size guard (2 MB), landing page (`/`), `/api/health`, OAuth & MCP routing |
| `server/auth.js` | OAuth 2.1 + PKCE (`S256`), RFC 9728 metadata, stateless HMAC-SHA256 codes & Bearer tokens, static token support |
| `server/mcp-handler.js` | Streamable HTTP MCP transport (`initialize`, `ping`, `tools/list`, `tools/call`, `prompts/list`, `prompts/get`, SSE `GET`, `DELETE`) |
| `server/mcp-tools.js` | Tool schemas, prompt definitions (`/grab`, `/continue`), and tool execution logic |
| `server/store.js` | `SlotStore` (local JSON with atomic write + 24h TTL) and `RedisSlotStore` (Upstash/Vercel KV REST) |
| `shared/handoff-core.js` | UMD module for slot sanitization, role/text normalization, turn slicing, and strict isolation prompt generation |
| `tests/` | `node --test` suite covering OAuth 2.1 PKCE, stateless cross-instance codes, MCP lifecycle, `handoff-core`, and `RedisSlotStore` |

---

## 2. Engineering Behind switchconvo

### 2.1 Streamable HTTP MCP Transport (`server/mcp-handler.js`)

Cloud AI clients (Claude Web/Mobile and Gemini Web/Mobile) connect to remote MCP servers over **Streamable HTTP** rather than `stdio`:

* **Protocol Version Negotiation**: Supports `2025-06-18`, `2025-03-26`, and `2024-11-05`. If a client requests an unsupported version, switchconvo negotiates to `2025-06-18`.
* **Session Management**: `initialize` generates a UUID `Mcp-Session-Id` response header. Notifications (such as `notifications/initialized`, which omit `id`) return `202 Accepted` with an empty body. `DELETE /mcp` terminates a session and subsequent calls with that terminated ID return `404`.
* **Batch & Single JSON-RPC 2.0**: `handlePost` accepts either a single JSON-RPC object or an array batch (`Empty batch` returns `400`).
* **Serverless Compatibility**: On `POST /mcp`, if a request arrives at a fresh serverless instance that did not hold the original `initialize` `Map` entry, switchconvo still processes `tools/list`, `tools/call`, and `prompts/*` using the authenticated `userId` while preserving the `Mcp-Session-Id` header.
* **Optional SSE Channel**: `GET /mcp` with `Accept: text/event-stream` opens an SSE stream with 25-second `: ping` heartbeats; without that `Accept` header, it returns `405 Method Not Allowed`.

### 2.2 Conversation-Only Isolation (`shared/handoff-core.js`)

The core engineering goal of switchconvo is **preventing cross-chat memory contamination**. When switching from Claude to Gemini (or vice versa), users want *only* the active problem transferred — not unrelated global user preferences or other chats.

switchconvo enforces isolation at three layers:

1. **Tool & Server Instructions**: Both `initialize` (`instructions`) and `grab_conversation` / `continue_conversation` tool descriptions instruct the model to capture and resume *only* the current thread and trigger *only* on `"switchconvo grab this"` / `"switchconvo continue"` (never on plain `"continue"`).
2. **Structured Payload Normalization** (`createHandoffPayload`):
   * `sanitizeSlotName`: Normalizes slot names to lowercase `[a-z0-9_-]`, max 32 chars, defaulting to `"latest"`.
   * `normalizeRole`: Maps `user`/`human`/`you` → `user` and `assistant`/`model`/`ai`/`claude`/`gemini`/`bot` → `assistant`.
   * `cleanText`: Normalizes `\r\n`, non-breaking spaces (`\u00a0`), and collapses 3+ consecutive newlines.
3. **Scoped Continuation Prompt** (`buildContinuationPrompt`):
   * Wraps the transcript with `[CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY]` and an explicit `STRICT ISOLATION RULE` prohibiting importing or merging unrelated cross-chat memory.
   * Supports `maxTurns` slicing (`sliceConversation`) to keep only the most recent `N` messages when desired.
   * Detects whether the final message is from `user` (instructing the target AI to answer it directly) or `assistant` (instructing a brief 1–2 sentence acknowledgment), or uses `openQuestion` if provided.

### 2.3 OAuth 2.1 + PKCE & Stateless Serverless Auth (`server/auth.js`)

Remote MCP connectors require OAuth 2.1 with Dynamic Client Registration and RFC 9728 Protected Resource Metadata:

1. **Discovery**: Unauthenticated requests to `/mcp` return `401` with `WWW-Authenticate: Bearer resource_metadata="https://<host>/.well-known/oauth-protected-resource"`.
2. **Metadata Endpoints**:
   * `GET /.well-known/oauth-protected-resource` (and `/mcp` suffix) advertises the resource URL and authorization server.
   * `GET /.well-known/oauth-authorization-server` advertises `/oauth/authorize`, `/oauth/token`, `/oauth/register`, and `S256` PKCE support.
3. **Dynamic Client Registration**: `POST /oauth/register` issues a `switchconvo_<random>` `client_id` (`201 Created`).
4. **PIN-Protected Consent Screen**: `GET /oauth/authorize` renders a dark-mode authorization form. If `SWITCHCONVO_PIN` is set, the user must enter it; `POST /oauth/authorize` verifies it with `crypto.timingSafeEqual` (`timingSafeEqualStr`).
5. **Stateless Authorization Codes & Bearer Tokens**:
   * Authorization codes (`scode_<HS256-JWT>`) are **HMAC-SHA256 signed payloads** (5-minute TTL) containing `clientId`, `redirectUri`, `codeChallenge`, `codeChallengeMethod`, `scope`, `userId`, and a unique `jti`. Because the code is self-contained and cryptographically verified, `/oauth/authorize` and `/oauth/token` do **not** need shared memory — making OAuth 2.1 work reliably across separate Vercel serverless function instances as long as `SWITCHCONVO_AUTH_SECRET` is configured.
   * `POST /oauth/token` validates `grant_type=authorization_code`, checks `redirect_uri`, verifies `SHA256(code_verifier) == code_challenge` (`S256` PKCE), and returns a signed `Bearer` token with a 30-day TTL (`TOKEN_TTL_SEC`).
6. **Alternative Auth Modes**:
   * **Static Bearer / URL Token**: Setting `SWITCHCONVO_ACCESS_TOKEN` allows `Authorization: Bearer <token>` or `/mcp/<token>`.
   * **Local Dev Open Mode**: Setting `SWITCHCONVO_NO_AUTH=1` disables auth checks (local testing only).

### 2.4 Persistence & TTL (`server/store.js`)

* **Default TTL**: Every grabbed slot expires after **24 hours** (`DEFAULT_TTL_MS = 86,400,000 ms`). Expired slots are pruned on read/write.
* **`lastSlot` Tracking**: Each user bucket tracks `lastSlot`. Calling `continue_conversation` with no `slot` (or `"latest"`) automatically returns the **most recently grabbed** conversation, even if it was saved under a named slot like `"auth-flow"`.
* **Local / Docker (`SlotStore`)**: Persists to `data/slots.json` (or `/tmp/switchconvo-slots.json` on Vercel if no Redis env vars are set) using atomic write-and-rename (`slots.json.tmp` → `slots.json`).
* **Serverless Production (`RedisSlotStore`)**: When `KV_REST_API_URL` + `KV_REST_API_TOKEN` (Vercel KV) or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` are present, `createSlotStore()` automatically uses `RedisSlotStore`, storing each user's bucket under `switchconvo:user:<userId>` with Redis `EX` expiration via native `fetch` (zero external packages).

---

## 3. How to Install

See the [Installation Guide](./INSTALLATION.md) for full instructions covering:
* **Local Node.js + Cloudflare Tunnel**
* **Vercel Serverless + Upstash Redis / Vercel KV**
* **Docker (Cloud Run / Fly.io / Render)**
* **Connecting Claude & Gemini (Web + Mobile)**

---

## 4. How to Use

### 4.1 Available MCP Tools

| Tool | Trigger Phrase | Arguments | Behavior |
| :--- | :--- | :--- | :--- |
| `grab_conversation` | `"switchconvo grab this"` or `"switchconvo grab this as <slot>"` | `source_ai` (`claude` \| `gemini`), `messages` (`[{role, content}]`), optional `title`, `current_state`, `open_question`, `slot` | Saves only the current thread to the specified slot (default `"latest"`). |
| `continue_conversation` | `"switchconvo continue"` or `"switchconvo continue <slot>"` | `target_ai` (`claude` \| `gemini`), optional `slot`, `max_turns`, `consume` (`boolean`) | Returns the strictly scoped continuation prompt. If `consume: true`, deletes the slot after retrieval. |
| `list_grabbed_conversations` | `"switchconvo list slots"` | *(none)* | Lists all active (non-expired) slots for the user, sorted newest first. |
| `drop_conversation` | `"switchconvo drop <slot>"` or `"switchconvo drop all"` | `slot` (default `"latest"`, or `"all"` / `"*"`) | Deletes one slot or clears all slots. |

### 4.2 MCP Prompts

switchconvo also registers two slash prompts:
* `/grab` (`slot` optional) — Prompts the AI to invoke `grab_conversation` with only the current thread.
* `/continue` (`slot` optional) — Prompts the AI to invoke `continue_conversation` and resume strictly from the returned transcript.

### 4.3 Everyday Workflows

#### Workflow A: Claude → Gemini (Quick Handoff)
1. In **Claude** (Web, Desktop, or iOS/Android), while working on a debugging session, say:
   > `switchconvo grab this`
2. Claude calls `grab_conversation` and confirms the message count and slot (`"latest"`).
3. Open **Gemini** (Web or Mobile) in a fresh chat and say:
   > `switchconvo continue`
4. Gemini calls `continue_conversation`, receives only that conversation's transcript and active state, and picks up right where Claude left off.

#### Workflow B: Multiple Parallel Threads Using Named Slots
1. In **Gemini**, while designing an API:
   > `switchconvo grab this as api-schema`
2. In another **Gemini** chat about CSS layout:
   > `switchconvo grab this as css-grid`
3. In **Claude**, resume a specific thread:
   > `switchconvo continue api-schema`
4. Clean up when finished:
   > `switchconvo drop api-schema` (or `switchconvo drop all`)
