# SwitchConvo v2.1 — Eppadi Work Aagudhu? (Complete Tanglish Guide)

Hey nanba! 👋
Indha guide-la **SwitchConvo** end-to-end eppadi work aagudhu — login (OAuth 2.1 + Google/GitHub SSO) start panni, chat-a grab panni, compress + encrypt panni Redis-la save panradhu, apram vera AI-la **zero noise, zero memory bleed** oda continue panradhu varaikkum full flow-a simple Tanglish-la paakalam.

---

## 1. Big Picture — SwitchConvo Enna Problem Solve Pannudhu?

Imagine panniko:
Nee **Claude** (Web / Desktop / Mobile)-la oru backend bug solve pannittu irukka. 30 turns poyiduchu, rate limit vanthuruchu, illa **Gemini / Antigravity / Cursor / OpenCode**-la continue pannanum nu thonudhu.

Normal-a enna pannuva?
* Full chat-a copy-paste pannuva → 40,000+ wasted tokens, noisy logs, rate limit seekiram full aagidum.
* Global Memory / RAG MCP use panna → Old unrelated chats & profile facts mix aagi AI confuse aagum ("memory bleed").

**SwitchConvo** idha 2 simple commands-la clean-a solve pannudhu:
1. Source AI-la sollu: **`"convo grab this"`**
2. Target AI open panni sollu: **`"convo continue"`**

Avlo dhaan! Browser extension thevai illa. **Web, Desktop, iOS, Android, IDE** ellathulayum work aagum, because idhu oru **Zero-Dependency Streamable HTTP MCP Server** (`v2.1.0`), live on Google Cloud Run:
> `https://switchconvo-342930770242.us-central1.run.app/mcp`

> **Core Rule (Conversation-Only Firewall):** Nee grab panna **andha oru current chat** (recent turns + verbatim code artifacts + key decisions + open question) mattum dhaan transfer aagum. Unrelated past chats-o global memory-o eppovume mix aagaadhu.

---

## 2. Complete End-to-End Architecture Flow

```mermaid
flowchart TB
    subgraph Clients["1. AI Clients (Web / Desktop / Mobile / IDE)"]
        C1["Claude / Gemini / ChatGPT"]
        C2["Antigravity / Cursor / OpenCode"]
    end

    subgraph Edge["2. HTTP & Security Layer (server/server.js + server/auth.js)"]
        CORS["CORS Preflight Cache (24h) + Body Size Guard (2 MB)"]
        AUTH["OAuth 2.1 + PKCE (S256) + Google/GitHub SSO"]
        UID["Per-Email Vault ID: acct_sha256(email)"]
    end

    subgraph MCP["3. Streamable HTTP MCP Engine (server/mcp-handler.js + mcp-tools.js)"]
        PROTO["JSON-RPC 2.0 (2025-06-18) · Parallel Read-Only Batches · Gzip"]
        TOOLS["5 Tools · 3 Prompts · Resources (switchconvo://slots/{slot})"]
    end

    subgraph Core["4. Handoff Core (shared/handoff-core.js)"]
        NORM["Clean & Normalize + Multi-Hop Turn Dedup"]
        BUDGET["Token Budget Slicer (max_turns / max_tokens) + Isolation Prompt"]
    end

    subgraph Vault["5. Encrypted Vault Storage (server/store.js)"]
        CRYPTO["Cached HKDF-SHA256 Key + Deflate (~85% smaller) + AES-256-GCM"]
        REDIS["Upstash Redis / Vercel KV (Serverless) or Local slots.json"]
    end

    C1 & C2 -->|"POST /mcp (Bearer Token)"| CORS
    CORS --> AUTH --> UID --> PROTO --> TOOLS
    TOOLS --> NORM --> CRYPTO --> REDIS
    REDIS --> CRYPTO --> BUDGET --> PROTO --> C1 & C2
```

---

## 3. Step-by-Step Request Lifecycle (A-to-Z Flow)

### Phase 1: First-Time Connect & OAuth 2.1 + Google/GitHub SSO

```mermaid
sequenceDiagram
    participant AI as Claude / Gemini / IDE
    participant S as SwitchConvo (/mcp & /oauth)
    participant G as Google / GitHub SSO

    AI->>S: POST /mcp (no token)
    S-->>AI: 401 Unauthorized + WWW-Authenticate (/.well-known/oauth-protected-resource)
    AI->>S: POST /oauth/register (Stateless RFC 7591 DCR)
    S-->>AI: HMAC-signed client_id
    AI->>S: GET /oauth/authorize (with PKCE code_challenge S256)
    alt Browser SSO cookie already active
        S-->>AI: 302 0-Click Silent Redirect with auth code!
    else First login on this browser
        S->>G: Redirect to Google / GitHub Sign-In
        G-->>S: Verified email callback (/oauth/callback/google)
        S-->>AI: Set 30-day SSO Cookie + 302 Redirect with signed auth code
    end
    AI->>S: POST /oauth/token (code + PKCE code_verifier)
    S-->>AI: 30-day Access Token + 180-day Rotating Refresh Token
```

1. **Discovery (`/.well-known/oauth-protected-resource` & `/.well-known/oauth-authorization-server`):** AI client automatically finds our OAuth endpoints.
2. **Stateless Dynamic Client Registration (`/oauth/register`):** Server signs the `client_id` using `SWITCHCONVO_AUTH_SECRET` — serverless cold starts-la kooda client registration break aagaadhu.
3. **0-Click Browser SSO:** Nee Claude-la oru thadava Google Sign-In pannita, browser-la 30-day HttpOnly session cookie set aagidum. Next time Gemini connect pannum podhu click kooda panna thevai illa — silent-a auto-authorize aagidum!
4. **Per-Email Vault Isolation:** Un verified email-a `SHA-256` hash panni `acct_<24-hex>` nu `userId` create pannum. Claude-layum Gemini-layum same Google/GitHub email use panna **same private vault** share aagum; vera yaaralayum unga slots-a paaka mudiyaadhu.

---

### Phase 2: `"convo grab this"` — Grabbing & Saving the Thread

1. **Trigger:** Nee Claude-la **`"convo grab this"`** (illa **`"convo grab this as auth-bug"`**) nu solluva.
2. **Tool Call:** Claude `grab_conversation` tool-a call panni **indha chat mattum** anuppum:
   * `source_ai` (e.g. `"claude"`), `title`, `messages` (recent turns verbatim)
   * `artifacts` (code files, SQL schemas, diffs verbatim)
   * `decisions` (agreed architectural decisions), `tags`, `current_state`, `open_question`
   * `mode`: `"overwrite"` (default) or `"append"` (multi-hop handoffs like Claude → Gemini → Claude)
3. **Validation & Deduplication (`mcp-tools.js` + `handoff-core.js`):**
   * Fast-path empty check (`hasAnyHandoffContent`) avoids double-normalizing huge payloads.
   * `mode: "append"` use panna, `deduplicateOverlappingMessages()` overlapping turns-a automatic-a detect panni remove pannum — so duplicate tokens waste aagaadhu, `revision` (`v1 → v2 → v3`) and `handoffChain` (`["claude", "gemini"]`) auto-update aagum!
4. **Compress + Encrypt + Save (`server/store.js`):**
   * **HKDF Key Cache:** `SWITCHCONVO_ENCRYPTION_KEY` + `userId` vechu per-user 32-byte AES key derive panni memory-la cache pannikkum (ovvoru request-kum CPU waste illa).
   * **Deflate Compression:** Payload `>= 512 bytes` irundha encryption-ku munnadi `zlib.deflateRawSync` panni compress pannum (`z: 1` flag) — Redis/disk size **~85% kammi** aagum!
   * **AES-256-GCM Encryption:** Random 12-byte IV + Auth Tag oda encrypt panni Upstash Redis-la (`switchconvo:user:<userId>`) TTL (default 24h, max 7 days) & quota (max 50 slots/user) oda save pannum.
5. **Telemetry Response:** Server confirmation message + `structuredContent` (including `estimatedTokens`, `revision`, `artifactCount`, `handoffChain`) return pannum.

---

### Phase 3: `"convo continue"` — Resuming with Zero Noise

1. **Trigger:** Nee Gemini / Antigravity / Cursor open panni **`"convo continue"`** (illa **`"convo continue auth-bug"`**) nu solluva.
   * *Note:* Plain `"continue"` sonna trigger aagaadhu — `"convo continue"` sonna mattum dhaan trigger aagum!
2. **Fetch & Decrypt:**
   * `continue_conversation` tool `store.getSlot(userId, slot)` call pannum.
   * `consume: true` pass panna, **`getAndConsumeSlot()`** single Redis `GET` round-trip-laye read + delete pannidum (extra round-trip save!).
   * Server cached HKDF key vechu AES-256-GCM decrypt + inflate pannum.
3. **Token-Budgeted Isolated Prompt (`buildContinuationPrompt`):**
   * `max_turns` (turn count limit), `max_tokens` (approximate token budget), and `include_artifacts` (`true`/`false`) support irukku.
   * `max_tokens` set panna, active state + decisions + artifacts + latest turns priority-la vechittu, oldest turns mattum trim panni `[N earlier turn(s) omitted to fit token budget]` nu mark pannum.
   * Final prompt strict firewall header oda return aagum:
     * `[CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY]`
     * `STRICT ISOLATION RULE: Continue ONLY the conversation below. Do NOT import unrelated memory.`
     * Active Thread State → Key Decisions → Pinned Artifacts → Transcript → Tail Instruction (unanswered user turn / open question).
4. **Fast Wire Transfer:** Response `>= 1 KB` irundhu client `Accept-Encoding: gzip` anuppina, server automatic-a **gzip compress** panni anuppum (70–85% smaller over mobile/web networks!).

---

## 4. Performance & Token Optimizations Built In

| Optimization | Enga Irukku? | Enna Benefit? |
| :--- | :--- | :--- |
| **Lean Tool Schemas** | `server/mcp-tools.js` | `tools/list` ~1,090 tokens mattum — ovvoru turn-layum system prompt overhead kammi. |
| **Multi-Hop Turn Dedup** | `shared/handoff-core.js` | `mode: "append"`-la overlapping turns duplicate aagaadhu. |
| **Token Budget (`max_tokens`)** | `shared/handoff-core.js` | Oldest turns auto-trim panni exact context budget-kulla fit pannum + `estimatedTokens` telemetry. |
| **Deflate + AES-256-GCM** | `server/store.js` | Encrypted Redis payloads **~85% smaller** (faster network + lower Upstash bandwidth). |
| **HKDF Key Cache** | `server/store.js` | Per-user derived AES keys cached in bounded LRU Map (512 entries) — zero repeated HKDF CPU cost. |
| **Single-GET Consume** | `server/store.js` | `continue_conversation(consume: true)` 1 Redis `GET` mattum use pannum. |
| **Parallel Read-Only Batches** | `server/mcp-handler.js` | Read-only JSON-RPC batch arrays `Promise.all`-la parallel-a run aagum; static discovery payloads pre-frozen. |
| **Gzip + CORS Preflight Cache** | `server/mcp-handler.js`, `server/server.js` | Large MCP responses gzipped; `Access-Control-Max-Age: 86400` stops repeated browser `OPTIONS` round-trips. |
| **Cloud Run Keep-Alive & Shutdown** | `server/server.js` | `keepAliveTimeout: 65s`, `headersTimeout: 66s`, 8s Redis timeout, clean `SIGTERM` shutdown. |

---

## 5. Codebase Map — Endha File Enna Vela Paakudhu?

Zero external backend dependencies — pure Node.js (`>= 18`) built-in modules (`http`, `crypto`, `zlib`, `fs`, `fetch`, `node:test`):

| File | Responsibility |
| :--- | :--- |
| [server/server.js](../server/server.js) | Main HTTP router (`/mcp`, `/oauth/*`, `/.well-known/*`, `/api/health`, static Vite `dist/`), CORS preflight cache, fast-fail `Content-Length` check, keep-alive & graceful shutdown. |
| [server/auth.js](../server/auth.js) | OAuth 2.1 + PKCE (`S256`), stateless DCR, Google & GitHub SSO, 0-click browser SSO cookies, rotating refresh tokens, RFC 7009 revocation, PAT minting, rate limiting. |
| [server/mcp-handler.js](../server/mcp-handler.js) | Streamable HTTP MCP (`2025-06-18`) engine: `initialize`, `ping`, `tools/*`, `prompts/*`, `resources/*`, SSE `GET`, `DELETE`, parallel read-only batches, gzip, bounded LRU sessions. |
| [server/mcp-tools.js](../server/mcp-tools.js) | 5 MCP Tools (`grab_conversation`, `continue_conversation`, `search_conversations`, `list_grabbed_conversations`, `drop_conversation`) & 3 Prompts (`/grab`, `/continue`, `/search`). |
| [shared/handoff-core.js](../shared/handoff-core.js) | Core logic: platform metadata, role/text normalization, multi-hop merge + turn dedup, `max_turns` & `max_tokens` slicing, strict isolation continuation prompt, fast metadata-first search. |
| [server/store.js](../server/store.js) | Dual storage (`SlotStore` local JSON & `RedisSlotStore` Upstash/Vercel KV) with HKDF key caching, deflate + AES-256-GCM encryption at rest, single-GET consume, TTL & quota enforcement. |
| [api/index.js](../api/index.js) & [vercel.json](../vercel.json) | Vercel serverless adapter & rewrites for landing page + MCP API. |
| [Dockerfile](../Dockerfile) | Lightweight `node:20-alpine` container for Google Cloud Run. |
| `src/` | React + Tailwind + Framer Motion landing page & documentation showcase (`npm run build`). |
| `tests/` | 17 automated tests (`auth.test.js`, `handoff-core.test.js`, `mcp-protocol.test.js`). |

---

## 6. Daily Use Cheat Sheet

| Enna Pannanum? | AI Chat-la Enna Sollanum? |
| :--- | :--- |
| Current chat-a save panna | `"convo grab this"` |
| Custom peru vechu save panna | `"convo grab this as auth-bug"` |
| Vera AI-la resume panna | `"convo continue"` |
| Specific slot resume panna | `"convo continue auth-bug"` |
| Saved slots search panna | `"search_conversations"` / keyword or `#tag` |
| Ella saved slots paaka | `"list grabbed conversations"` |
| Oru slot / ella slots delete panna | `"drop conversation auth-bug"` / `"drop all"` |

---

## 7. Local Run, Test & Cloud Run Deploy

```powershell
# 1. Run all 17 tests
npm test

# 2. Run locally (dev / production)
npm run build
npm start        # http://localhost:3847/mcp

# 3. Deploy to Google Cloud Run
gcloud run deploy switchconvo `
  --source . `
  --region us-central1 `
  --project switchconvo-prod-2026 `
  --allow-unauthenticated
```

* **Live Endpoint:** `https://switchconvo-342930770242.us-central1.run.app/mcp`
* **Health Check:** `https://switchconvo-342930770242.us-central1.run.app/api/health`
* **Full Technical Docs:** [DOCUMENTATION.md](./DOCUMENTATION.md) · **Setup Guide:** [INSTALLATION.md](./INSTALLATION.md)

Happy switching, nanba! 🚀
