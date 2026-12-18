# SwitchConvo v2.1 — Eppadi Work Aagudhu? (Complete Tanglish Guide)

Hey nanba! 👋
Indha guide-la **SwitchConvo** end-to-end eppadi work aagudhu — login (OAuth 2.1 + Google/GitHub SSO) start panni, chat + IDE project state grab panni, secrets auto-redact + compress + encrypt panni Redis-la save panradhu, teammate-ku burn-after-read share panradhu, apram vera AI / IDE-la **zero noise, zero memory bleed** oda continue panradhu varaikkum full flow-a simple Tanglish-la paakalam.

---

## 1. Big Picture — SwitchConvo Enna Problem Solve Pannudhu?

Imagine panniko:
Nee **Claude** (Web / Desktop / Mobile) illa **Cursor / Antigravity / OpenCode**-la oru backend bug solve pannittu irukka. 30 turns poyiduchu, rate limit vanthuruchu, illa vera AI / vera laptop / unga teammate-ku handoff pannanum nu thonudhu.

Normal-a enna pannuva?
* Full chat-a copy-paste pannuva → 40,000+ wasted tokens, noisy logs, rate limit seekiram full aagidum.
* Global Memory / RAG MCP use panna → Old unrelated chats & profile facts mix aagi AI confuse aagum ("memory bleed").
* IDE uncommitted changes-a copy-paste panna → Diff break aagum, `.env` / API keys accidental-a leak aagum.

**SwitchConvo** idha simple universal commands-la clean-a solve pannudhu:
1. Source AI-la sollu: **`"switchconvo grab"`** (IDE project-na **`"switchconvo grab project"`**)
2. Target AI open panni sollu: **`"switchconvo continue"`**
3. Teammate-ku anuppanum-na: **`"switchconvo share"`** → avanga **`"switchconvo continue share:<code>"`**

Avlo dhaan! Browser extension thevai illa. **Web, Desktop, iOS, Android, IDE, CLI** ellathulayum work aagum, because idhu oru **Zero-Dependency Streamable HTTP MCP Server** (`v2.1.0`), live on Google Cloud Run:
> `https://switchconvo.cloud.run/mcp`

> **Core Rule (Conversation-Only + Secret Firewall):** Nee grab panna **andha oru current chat** (recent turns + verbatim code artifacts + key decisions + open question + optional IDE workspace/patch) mattum dhaan transfer aagum. Unrelated past chats-o global memory-o eppovume mix aagaadhu, and API keys / `.env` files automatic-a scrub aagidum.

---

## 2. Complete End-to-End Architecture Flow

```mermaid
flowchart TB
    subgraph Clients["1. AI Clients (Web / Desktop / Mobile / IDE / CLI)"]
        C1["Claude / Gemini / ChatGPT"]
        C2["Antigravity / Cursor / OpenCode"]
    end

    subgraph Edge["2. HTTP & Security Layer (server/server.js + server/auth.js)"]
        CORS["CORS Preflight Cache (24h) + Body Size Guard (2 MB)"]
        AUTH["OAuth 2.1 + PKCE (S256) + Google/GitHub SSO + PAT"]
        UID["Per-Email Vault ID: acct_sha256(email)"]
        PATCHAPI["Direct Patch API: /api/patches & /api/shares/:code/patch"]
    end

    subgraph MCP["3. Streamable HTTP MCP Engine (server/mcp-handler.js + mcp-tools.js)"]
        PROTO["JSON-RPC 2.0 (2025-06-18) · Parallel Read-Only Batches · Gzip"]
        TOOLS["7 Tools · 6 Prompts · Resources (switchconvo://slots/{slot})"]
    end

    subgraph Core["4. Handoff & Security Core (shared/handoff-core.js)"]
        FIREWALL["Secret Redaction Firewall + Sensitive Path Stripper (.env/.key/.pem)"]
        NORM["Clean & Normalize + Multi-Hop Turn Dedup + Workspace Envelope"]
        BUDGET["Token Budget Slicer (max_turns / max_tokens) + Safe Resume Protocol"]
    end

    subgraph Vault["5. Encrypted Vault Storage (server/store.js)"]
        CRYPTO["Cached HKDF-SHA256 Key + Deflate (~85% smaller) + AES-256-GCM"]
        REDIS["Upstash Redis / Vercel KV (Serverless) or In-Memory SlotStore"]
    end

    C1 & C2 -->|"POST /mcp (Bearer Token)"| CORS
    C2 -.->|"Mode B Raw Git Diff"| PATCHAPI
    CORS --> AUTH --> UID --> PROTO --> TOOLS
    PATCHAPI --> FIREWALL --> CRYPTO
    TOOLS --> FIREWALL --> NORM --> CRYPTO --> REDIS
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
4. **Personal Access Tokens (`/oauth/personal-token`):** CLI / IDE MCP configs (`mcp_config.json`) ku PIN + workspace vechu direct-a Bearer token mint pannikkalam.
5. **Per-Email Vault Isolation:** Un verified email-a `SHA-256` hash panni `acct_<24-hex>` nu `userId` create pannum. Claude-layum Gemini-layum same Google/GitHub email use panna **same private vault** share aagum; vera yaaralayum unga slots-a paaka mudiyaadhu.

---

### Phase 2: `"switchconvo grab"` — Grabbing Chat & Secret Firewall

1. **Trigger:** Nee Claude-la **`"switchconvo grab"`** (illa **`"switchconvo grab auth-bug"`**) nu solluva.
2. **Tool Call:** AI `grab_conversation` tool-a call panni **indha chat mattum** anuppum:
   * `source_ai` (e.g. `"claude"`, `"gemini"`, `"cursor"`, `"antigravity"`), `title`, `messages` (recent turns verbatim)
   * `artifacts` (code files, SQL schemas, diffs verbatim)
   * `decisions` (agreed architectural decisions), `tags`, `current_state`, `open_question`
   * `mode`: `"overwrite"` (default) or `"append"` (multi-hop handoffs like Claude → Gemini → Claude)
   * `redact_secrets`: `true` (default) — auto-scrubs detected secrets before saving
3. **Secret Redaction Firewall (`shared/handoff-core.js`):**
   * Messages, artifacts, workspace diffs ellathulayum API keys (`sk-ant-...`, `sk-proj-...`, `ghp_...`, AWS keys, JWTs, Bearer tokens, private keys) detect panni `<REDACTED_...>` nu automatic-a replace pannidum.
   * Sensitive file paths (`.env`, `.env.production`, `*.pem`, `*.key`, `node_modules/...`) automatic-a strip aagum — aana `.env.example` maadhiri safe templates keep pannum!
4. **Validation & Multi-Hop Deduplication (`mcp-tools.js` + `handoff-core.js`):**
   * Fast-path empty check (`hasAnyHandoffContent`) avoids double-normalizing huge payloads.
   * `mode: "append"` use panna, `deduplicateOverlappingMessages()` overlapping turns-a automatic-a detect panni remove pannum — so duplicate tokens waste aagaadhu, `revision` (`v1 → v2 → v3`) and `handoffChain` (`["claude", "gemini"]`) auto-update aagum!
5. **Compress + Encrypt + Save (`server/store.js`):**
   * **HKDF Key Cache:** `SWITCHCONVO_ENCRYPTION_KEY` + `userId` vechu per-user 32-byte AES key derive panni memory-la cache pannikkum (ovvoru request-kum CPU waste illa).
   * **Deflate Compression:** Payload `>= 512 bytes` irundha encryption-ku munnadi `zlib.deflateRawSync` panni compress pannum (`z: 1` flag) — Redis size **~85% kammi** aagum!
   * **AES-256-GCM Encryption:** Random 12-byte IV + Auth Tag oda encrypt panni Upstash Redis-la (`switchconvo:user:<userId>`) TTL (default 24h, max 7 days) & quota (max 50 slots/user) oda save pannum.
6. **Telemetry Response:** Server confirmation message + `structuredContent` (including `estimatedTokens`, `revision`, `artifactCount`, `handoffChain`, `security` redaction stats) return pannum.

---

### Phase 3: Mode A & Mode B — IDE / CLI Project Handoff (`"switchconvo grab project"`)

Chat mattum illa, **full coding workspace state**-um clean-a handoff pannalam!
`grab_conversation`-la optional `workspace` object pass pannalam:
* `repo`: `remote_url`, `branch`, `base_commit`, `workspace_name`, `root_path`
* `touched_files`: modified / added / deleted / read files + summary
* `task_plan`: `done`, `in_progress`, `next`, `blockers`
* `diagnostics`: `last_command`, `exit_code`, `error_summary`
* `patch`: uncommitted git changes (`patch_id` or small `inline_diff` + `untracked_files`)

Idhula 2 smart modes irukku:
* **Mode A (Same-Machine Switch — e.g. Cursor → Antigravity same laptop-la):** Target IDE local git state & `root_path` check pannum. Same files already disk-la irundha patch apply pannaama direct-a continue pannum!
* **Mode B (Cross-Machine / Teammate Handoff — Direct Encrypted Patch API):**
  * Large `git diff`-a LLM context window vazhiya anuppi tokens waste panna thevai illa!
  * Direct-a `POST /api/patches` (`Content-Type: text/x-diff` or JSON)-ku pipe panna, server sensitive hunks (`.env`, `*.key`) strip panni, secrets redact panni, AES-256-GCM encrypt panni `patch_...` ID tharum.
  * Target machine-la `GET /api/patches/:patchId?format=raw` download panni, **Safe Resume Protocol** follow pannum: first `git apply --check` dry-run panni, user confirm panna apram dhaan apply pannum!

---

### Phase 4: Teammate Burn-After-Read Sharing (`"switchconvo share"`)

Unga teammate (vera account / vera laptop) ku unga conversation + Mode B patch share pannanum-na:
1. Nee sollu: **`"switchconvo share auth-fix"`** → `share_conversation` tool call aagum.
2. Server oru encrypted, expiring share code (`sc_...`) generate pannum:
   * Default policy: **`burn_after_read: true`** (1 context read + 1 patch download panna udane permanently delete aagidum!).
   * Multi-read venum-na `burn_after_read: false, max_reads: 5` (max 50) + `ttl_minutes` (default 60, max 1440) set pannalam.
3. Teammate avanga AI / IDE-la solluvaanga: **`"switchconvo continue share:sc_..."`**
   * Avanga context read pannikkalam + bundled patch irundha `GET /api/shares/<code>/patch?format=raw` download pannikkalam.
   * Read count mudinja udane share auto-burn aagidum!
4. Anytime cancel pannanum-na owner mattum **`"switchconvo revoke sc_..."`** (`revoke_share` tool) call panni immediately delete pannalam (vera user-ala revoke panna mudiyaadhu).

---

### Phase 5: `"switchconvo continue"` — Resuming with Zero Noise

1. **Trigger:** Nee Gemini / Antigravity / Cursor open panni **`"switchconvo continue"`** (illa **`"switchconvo continue auth-bug"`** / **`"switchconvo continue share:<code>"`**) nu solluva.
   * *Note:* Plain `"continue"` sonna trigger aagaadhu — `"switchconvo continue"` sonna mattum dhaan trigger aagum!
2. **Fetch & Decrypt:**
   * `continue_conversation` tool `store.getSlot(userId, slot)` (illa share-na `store.consumeShare()`) call pannum.
   * `consume: true` pass panna, **`getAndConsumeSlot()`** single Redis `GET` round-trip-laye read + delete pannidum (extra round-trip save!).
   * Server cached HKDF key vechu AES-256-GCM decrypt + inflate pannum.
3. **Token-Budgeted Isolated Prompt (`buildContinuationPrompt`):**
   * `max_turns` (turn count limit), `max_tokens` (approximate token budget), `include_artifacts` (`true`/`false`), and `include_patch` (`true`/`false`) support irukku.
   * `max_tokens` set panna, active state + decisions + artifacts + latest turns priority-la vechittu, oldest turns mattum trim panni `[N earlier turn(s) omitted to fit token budget]` nu mark pannum.
   * Final prompt strict firewall header oda return aagum:
     * `[CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY]`
     * `STRICT ISOLATION RULE: Continue ONLY the conversation below. Do NOT import unrelated memory.`
     * Project Workspace Context + Safe Resume Protocol (workspace irundha) → Active Thread State → Key Decisions → Pinned Artifacts → Transcript → Tail Instruction.
4. **Fast Wire Transfer:** Response `>= 1 KB` irundhu client `Accept-Encoding: gzip` anuppina, server automatic-a **gzip compress** panni anuppum (70–85% smaller over mobile/web networks!).

---

## 4. Performance, Reliability & Security Optimizations Built In

| Optimization | Enga Irukku? | Enna Benefit? |
| :--- | :--- | :--- |
| **Secret Redaction Firewall** | `shared/handoff-core.js`, `server/store.js` | API keys, JWTs, private keys auto-redacted; `.env`/`*.pem`/`*.key` stripped while keeping `.env.example`. |
| **Mode B Direct Patch API** | `server/server.js`, `server/store.js` | Large `git diff` bypasses LLM context window completely — zero token waste & byte-accurate diffs. |
| **Multi-Hop Turn Dedup** | `shared/handoff-core.js` | `mode: "append"`-la overlapping turns duplicate aagaadhu. |
| **Token Budget (`max_tokens`)** | `shared/handoff-core.js` | Oldest turns auto-trim panni exact context budget-kulla fit pannum + `estimatedTokens` telemetry. |
| **Deflate + AES-256-GCM** | `server/store.js` | Encrypted Redis payloads **~85% smaller** (faster network + lower Upstash bandwidth). |
| **HKDF Key Cache** | `server/store.js` | Per-user derived AES keys cached in bounded LRU Map (512 entries) — zero repeated HKDF CPU cost. |
| **Single-GET Consume** | `server/store.js` | `continue_conversation(consume: true)` 1 Redis `GET` mattum use pannum. |
| **Smart Batch Execution** | `server/mcp-handler.js` | Read-only JSON-RPC batches `Promise.all`-la parallel-a run aagum; mutating calls (`grab`, `consume`, `share` reads) strictly sequential-a run aagum + batch item error isolation. |
| **Gzip + CORS Preflight Cache** | `server/mcp-handler.js`, `server/server.js` | Large MCP responses gzipped; `Access-Control-Max-Age: 86400` stops repeated browser `OPTIONS` round-trips. |
| **Cloud Run Keep-Alive & Shutdown** | `server/server.js` | `keepAliveTimeout: 65s`, `headersTimeout: 66s`, Redis retry/timeout guards, clean `SIGTERM` shutdown, `GET /mcp` returns `405` per MCP 2025-06-18 stateless spec. |

---

## 5. Codebase Map — Endha File Enna Vela Paakudhu?

Zero external backend dependencies — pure Node.js (`>= 18`) built-in modules (`http`, `crypto`, `zlib`, `fs`, `fetch`, `node:test`):

| File | Responsibility |
| :--- | :--- |
| [server/server.js](../server/server.js) | Main HTTP router (`/mcp`, `/oauth/*`, `/.well-known/*`, `/api/patches/*`, `/api/shares/:code/patch`, `/api/health`, static Vite `dist/`), CORS preflight cache, 2 MB body guard, keep-alive & graceful shutdown. |
| [server/auth.js](../server/auth.js) | OAuth 2.1 + PKCE (`S256`), stateless DCR, Google & GitHub SSO, 0-click browser SSO cookies, rotating refresh tokens, RFC 7009 revocation, PAT minting, rate limiting. |
| [server/mcp-handler.js](../server/mcp-handler.js) | Streamable HTTP MCP (`2025-06-18`) engine: `initialize`, `ping`, `tools/*`, `prompts/*`, `resources/*`, `DELETE` session termination, smart parallel/sequential batches, gzip, bounded LRU sessions. |
| [server/mcp-tools.js](../server/mcp-tools.js) | 7 MCP Tools (`grab_conversation`, `continue_conversation`, `share_conversation`, `revoke_share`, `search_conversations`, `list_grabbed_conversations`, `drop_conversation`) & 6 Prompts (`/grab`, `/continue`, `/search`, `/grab-project`, `/continue-project`, `/share`). |
| [shared/handoff-core.js](../shared/handoff-core.js) | Core logic: Secret Redaction Firewall, sensitive path filter, workspace normalization, multi-hop merge + turn dedup, `max_turns` & `max_tokens` slicing, strict isolation prompt + Safe Resume Protocol. |
| [server/store.js](../server/store.js) | Dual storage (`SlotStore` in-memory & `RedisSlotStore` Upstash/Vercel KV) with HKDF key caching, deflate + AES-256-GCM encryption at rest for slots, patches & burn-after-read shares, single-GET consume, TTL & quota caps. |
| [api/index.js](../api/index.js) & [vercel.json](../vercel.json) | Vercel serverless adapter & rewrites for landing page + MCP API. |
| [Dockerfile](../Dockerfile) | Lightweight `node:20-alpine` container for Google Cloud Run. |
| `src/` | React + Tailwind + Framer Motion web app: Landing (`/`), dedicated **With vs Without SwitchConvo** interactive page (`/problems`), and Docs Hub (`/docs`) (`npm run build`). |
| `tests/` | 39 automated tests (`auth.test.js`, `handoff-core.test.js`, `mcp-protocol.test.js`, `mcp-full-e2e.test.js`, `project-handoff.test.js`, `priority1`–`priority4-errors.test.js`). |

---

## 6. Daily Use Cheat Sheet

| Enna Pannanum? | AI Chat / IDE-la Enna Sollanum? |
| :--- | :--- |
| Current chat-a save panna | `"switchconvo grab"` |
| Custom slot peru vechu save panna | `"switchconvo grab auth-bug"` |
| Full IDE/CLI project + git diff save panna | `"switchconvo grab project"` |
| Vera AI / IDE-la resume panna | `"switchconvo continue"` |
| Specific slot resume panna | `"switchconvo continue auth-bug"` |
| Teammate-ku encrypted share code create panna | `"switchconvo share auth-bug"` |
| Teammate share code resume panna | `"switchconvo continue share:<code>"` |
| Team Vault-la auto-synced work paaka / continue panna | `"switchconvo list team:<slug>"` / `"switchconvo continue team:<slug>"` |
| File save pannaale auto-sync start panna (Zero `grab`!) | `npm run sync -- --url <server> --token <tok> --team <slug>` |
| Active share code cancel/revoke panna | `"switchconvo revoke <code>"` |
| Saved slots search panna | `"switchconvo search <keyword>"` |
| Ella saved slots paaka | `"switchconvo list"` |
| Oru slot / ella slots delete panna | `"switchconvo drop auth-bug"` / `"switchconvo drop all"` |

---

## 7. Local Run, Test & Cloud Run Deploy

```powershell
# 1. Run all 50 automated tests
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

* **Live Endpoint:** `https://switchconvo.cloud.run/mcp`
* **Health Check:** `https://switchconvo.cloud.run/api/health`
* **Full Technical Docs:** [DOCUMENTATION.md](./DOCUMENTATION.md) · **Setup Guide:** [INSTALLATION.md](./INSTALLATION.md) · **Team Auto-Sync (Tanglish):** [TEAM_AUTOSYNC_TANGLISH.md](./TEAM_AUTOSYNC_TANGLISH.md)

Happy switching, nanba! 🚀
