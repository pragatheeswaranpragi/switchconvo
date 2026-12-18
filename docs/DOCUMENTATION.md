# SwitchConvo v2.1 — Architecture & Engineering Documentation

**SwitchConvo (`switchconvo-mcp` v2.1.0)** is a zero-dependency, cloud-native **Remote Streamable HTTP MCP** server engineered for secure, conversation-only handoffs, **Mode A/B IDE project transfers**, and **burn-after-read teammate shares** across **Claude**, **Claude Code**, **Gemini**, **ChatGPT**, **Cursor**, **Antigravity**, and **OpenCode**.

---

## 1. System Architecture

```mermaid
flowchart LR
    subgraph Clients["MCP Clients (Web, Mobile, IDE & CLI)"]
        C["Claude / Claude Code"]
        G["Gemini / ChatGPT"]
        I["Antigravity / Cursor / OpenCode"]
    end

    subgraph Edge["Cloud Run / HTTP Edge (server/server.js)"]
        V["Google Cloud Run (Dockerfile) / Vercel Adapter"]
        RL["SlidingWindowRateLimiter + Security Headers + 2 MB Guard"]
        P["Direct Patch & Share APIs (/api/patches, /api/shares/:code/patch)"]
    end

    subgraph Auth["OAuth 2.1 + Social SSO (server/auth.js)"]
        D["RFC 9728 + RFC 8414 + OIDC Discovery"]
        O["Stateless DCR + PKCE S256 + Refresh Rotation + Revoke + PAT"]
        SSO["Google OAuth 2.0 & GitHub OAuth 2.0"]
    end

    subgraph MCP["MCP 2025-06-18 Engine (mcp-handler.js + mcp-tools.js)"]
        H["McpHandler (/mcp: POST + DELETE, 405 on GET)"]
        T["7 Tools + 6 Prompts + switchconvo:// Resources"]
        Core["handoff-core.js (Secret Firewall, Workspace, Merge & Safe Resume)"]
    end

    subgraph Storage["Encrypted Vault (server/store.js)"]
        ENC["HKDF-SHA256 Key Cache + Deflate (-85%) + AES-256-GCM"]
        KV["RedisSlotStore (Upstash / Vercel KV)"]
        MEM["SlotStore (In-Memory Fallback)"]
    end

    C <-->|"HTTPS + OAuth 2.1 Bearer"| V
    G <-->|"HTTPS + OAuth 2.1 Bearer"| V
    I <-->|"HTTPS + Bearer / Raw Git Diff"| V
    V --> RL --> Auth
    RL --> P --> Core
    RL --> H --> T --> Core
    T --> ENC --> KV
    ENC --> MEM
```

---

## 2. Production Security & OAuth 2.1 Engineering (`server/auth.js`)

1. **RFC 9728, RFC 8414 & OpenID Discovery**:
   * Unauthenticated `/mcp`, `/api/patches`, `/api/shares/:code/patch`, and `/oauth/userinfo` requests return `401` with `WWW-Authenticate: Bearer resource_metadata="https://<host>/.well-known/oauth-protected-resource", scope="..."`.
   * Exposes `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`, and `/.well-known/openid-configuration`.
2. **Stateless HMAC Dynamic Client Registration (`POST /oauth/register`, RFC 7591)**:
   * Validates every `redirect_uri` (`isSafeRedirectUri`) to block `javascript:`, `data:`, `file:`, and non-localhost plaintext `http:` open redirects.
   * Encodes allowed `redirect_uris` inside an HMAC-SHA256 signed `client_id` (`switchconvo_<jwt>`) so separate serverless instances enforce strict `redirect_uri` binding with zero shared memory.
3. **Authorization Code + PKCE (`S256`) + CSRF Defense**:
   * Consent forms embed an HMAC-signed `csrf_token` bound to `(client_id, redirect_uri, state)` and check `Sec-Fetch-Site`.
   * Authorization codes (`bcode_<jwt>`) have a 5-minute TTL and atomic replay protection (`consumeOnce` via Redis `SET ... NX EX`). Invalid PKCE attempts do not burn the code prematurely.
4. **Long-Lived Tokens, Refresh Rotation & RFC 7009 Revocation**:
   * Access tokens live for **30 days** (`SWITCHCONVO_ACCESS_TOKEN_TTL_SEC`) and refresh tokens for **180 days** (`SWITCHCONVO_REFRESH_TOKEN_TTL_SEC`), preventing frequent re-authentication prompts.
   * `POST /oauth/token` supports `grant_type=authorization_code` and `grant_type=refresh_token` with strict atomic refresh-token rotation.
   * `POST /oauth/revoke` revokes access or refresh tokens across instances via Redis.
   * `POST /oauth/personal-token` mints 90-day Personal Access Tokens for CLI / IDE `mcp_config.json` setups.
   * `GET /oauth/userinfo` returns `{ sub, name, email, provider, scope }`.
5. **30-Day Browser SSO Session (`switchconvo_session`) & 0-Click Re-Auth**:
   * Signing in once (via Google, GitHub, or Email/Workspace + PIN) sets a signed `HttpOnly; SameSite=Lax; Secure` 30-day browser session cookie (`switchconvo_session`).
   * Connecting a second AI app (e.g., Gemini after Claude) automatically approves and redirects (`302`) with **0 clicks** (`GET /oauth/session` checks status; `POST /oauth/logout` signs out).
6. **Upstream Google & GitHub OAuth 2.0 SSO & Per-User Isolation**:
   * `/oauth/login/google` & `/oauth/callback/google` (OIDC `userinfo` verified email).
   * `/oauth/login/github` & `/oauth/callback/github` (`/user` + `/user/emails` primary verified email).
   * Derives `acct_<sha256(verified_email)>` so signing in with the same email across Claude, Gemini, Cursor, and Antigravity maps to the same encrypted vault while isolating different accounts.
7. **Sliding-Window Rate Limiting & HTTP Hardening**:
   * Rate-limits `/oauth/register`, `/oauth/authorize`, `/oauth/callback/*`, `/oauth/token`, and `/oauth/personal-token` (`429 Too Many Requests` + `Retry-After`).
   * Enforces a 2 MB request body cap (`413`), 15-second body read timeout (`408`), and security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`).

---

## 3. Streamable HTTP MCP Protocol (`server/mcp-handler.js`)

* **Protocol Versions**: Negotiates `2025-06-18` (default), `2025-03-26`, and `2024-11-05`, returning `Mcp-Protocol-Version` and `Mcp-Session-Id` headers.
* **Stateless Transport Semantics**:
  * `POST /mcp`: Handles single JSON-RPC 2.0 messages, notifications (`202 Accepted`), and batch arrays (max 50 items).
  * `GET /mcp`: Enforces session ownership (`404` on wrong user or terminated session) and returns `405 Method Not Allowed` with `Allow: POST, DELETE, OPTIONS` per MCP 2025-06-18 for servers that do not push unsolicited SSE streams.
  * `DELETE /mcp`: Terminates an active session for its owning user (`200`), returning `400` if `Mcp-Session-Id` is missing and `404` if unknown/already terminated/other user.
* **Smart Batch Execution & Error Isolation**:
  * Pure read-only batches (`ping`, `tools/list`, `prompts/*`, `resources/*`, `list_grabbed_conversations`, `search_conversations`, non-mutating `continue_conversation`) execute in parallel via `Promise.all`.
  * Any batch containing mutating calls (`grab_conversation`, `drop_conversation`, `share_conversation`, `revoke_share`, `continue_conversation` with `consume: true`, `share_code`/`shareCode`, `share:*`, or bare `sc_*`) executes strictly sequentially.
  * Individual batch item failures are isolated into per-item `-32603` JSON-RPC errors without failing sibling requests.
* **Compression & Caching**: Automatically gzip-compresses JSON-RPC responses `>= 1024 bytes` when `Accept-Encoding: gzip` is sent; caches CORS preflight (`Access-Control-Max-Age: 86400`).

---

## 4. Encrypted Storage, Patches & Shares (`server/store.js`)

* **Deflate + AES-256-GCM Encryption at Rest**:
  * Payloads `>= 512 bytes` are compressed with `zlib.deflateRawSync` before encryption (~85% smaller in Redis).
  * Encrypted with **AES-256-GCM** (96-bit random IV + 128-bit auth tag) using per-user keys derived via `crypto.hkdfSync('sha256', secret, salt, 'switchconvo:slot:<userId>', 32)` and cached in a bounded LRU map (512 entries).
  * Corrupted ciphertext or JSON raises a typed `StorageError` instead of silently wiping user data.
* **Dual Backends**:
  * `RedisSlotStore`: Production serverless backend for Upstash Redis / Vercel KV with serialized writes, transient retries, single-GET `getAndConsumeSlot()`, and atomic `SET NX EX` replay guards.
  * `SlotStore`: Bounded in-memory fallback for local development and unit tests (enforces caps on users, slots, patches, shares, replay keys, and revoked JTIs).
* **Quotas & TTLs**: Up to 50 active slots per user (evicting oldest first) with configurable `ttl_hours` (5 minutes to 7 days, default 24 hours).

---

## 5. MCP Tools, Prompts, Resources & Secret Firewall (`server/mcp-tools.js`, `shared/handoff-core.js`)

### Secret Redaction Firewall (Enabled by Default)
* Automatically scrubs detected secrets (Anthropic `sk-ant-...`, OpenAI `sk-proj-...`/`sk-...`, GitHub `ghp_...`/`github_pat_...`, AWS keys, JWTs, Bearer tokens, PEM private keys) into `<REDACTED_...>` placeholders across messages, artifacts, and workspace patches (`redact_secrets: true` by default).
* Automatically strips sensitive file paths and diff hunks (`.env`, `.env.production`, `*.pem`, `*.key`, `node_modules/...`) while preserving safe templates like `.env.example`.

### 10 MCP Tools
1. **`grab_conversation`** — Saves `messages`, verbatim `artifacts`, `decisions`, `tags`, `current_state`, `open_question`, `ttl_hours`, `mode` (`overwrite` | `append`), `redact_secrets`, optional `team`, and optional `workspace` (`repo`, `touched_files`, `task_plan`, `diagnostics`, `patch`).
2. **`continue_conversation`** — Loads a personal slot, shared team slot (`team` / `slot: "team:<slug>/<slot>"`), or teammate share (`share_code` / `slot: "share:<code>"` / bare `sc_...`) and renders a strictly isolated continuation prompt with optional `max_turns`, `max_tokens`, `include_artifacts`, `include_patch`, `consume`, and the **Safe Resume Protocol** for workspace handoffs.
3. **`share_conversation`** — Creates an encrypted, expiring share code (`sc_...`) bundling a slot + optional Mode B patch (`burn_after_read: true` by default for 1 context read + 1 patch read, or `max_reads` up to 50, `ttl_minutes` up to 1440).
4. **`revoke_share`** — Immediately and permanently invalidates an active share code (enforces owner-only authorization).
5. **`search_conversations`** — Fast metadata-first keyword and `#tag` search (personal or `team` vault) without loading full transcripts.
6. **`list_grabbed_conversations`** — Lists active or auto-synced slots (personal or `team` vault) with revision, source platform, `lastSyncedBy`, message/artifact counts, and tags.
7. **`drop_conversation`** — Deletes a named slot or `"all"` (personal or `team` vault).
8. **`create_team`** — Creates an encrypted shared team vault (`team:<teamId>`) and returns a shareable invite code (`sct_...`).
9. **`join_team`** — Joins a shared team vault with an invite code so teammates can auto-sync and continue each other's work directly.
10. **`list_teams`** — Lists all shared team vaults the authenticated user belongs to.

### 6 MCP Prompts
* `/grab`, `/continue`, `/search`, `/grab-project`, `/continue-project`, `/share`

### MCP Resources
* `resources/list`, `resources/templates/list` (`switchconvo://slots/{slot}`), and `resources/read` (supports both `switchconvo://slots/<slot>` and legacy `brainer://slots/<slot>`).

---

## 6. Direct Encrypted Patch, Team Vault & File-Save Auto-Sync APIs

* **`POST /api/patches`** — Accepts raw `text/x-diff` (e.g. piped from `git diff`) or JSON (`diff`, `untracked_files`, `branch`, `base_commit`, `workspace_name`). Strips sensitive files, redacts secrets, encrypts with AES-256-GCM, and returns `{ patch_id, sha256, byte_size, file_count, skipped_sensitive_files, redacted_count, expires_at }`.
* **`GET /api/patches/:patchId`** — Downloads owner's patch as JSON or raw diff (`?format=raw` / `Accept: text/x-diff`) with `X-Patch-SHA256`.
* **`DELETE /api/patches/:patchId`** — Permanently deletes owner's patch.
* **`GET /api/shares/:code/patch`** — Authenticated teammate endpoint to download a bundled shared patch (`?format=raw` or JSON) with atomic burn-after-read enforcement.
* **`POST /api/sync`** — File-save auto-sync checkpoint endpoint (used by `scripts/switchconvo-sync.js` / `npm run sync`). Deduplicates unchanged saves via SHA-256 `content_hash`, runs the Secret Redaction Firewall, auto-offloads diffs >32 KB to encrypted Mode B patches, and merges into a personal or shared team slot while preserving existing chat turns.
* **`POST /api/teams` & `GET /api/teams`** — Create a shared team vault or list teams the user belongs to.
* **`POST /api/teams/join`** — Join a team via `invite_code` (`sct_...`).
* **`GET /api/teams/:team/slots` & `GET /api/teams/:team/patches/:patchId`** — Membership-verified (`403` for non-members) endpoints to list team slots and download team Mode B patches.

---

## 7. Web Interface & Automated Testing

* **Frontend Routes (`src/`)**:
  * `/` — Landing overview (Hero Simulator, 3-Workflow How It Works, Universal Commands Explorer, Project Grab Showcase, Team Share & Auto-Sync Showcase, Context Efficiency, Architecture).
  * `/problems` — Dedicated animated **With vs Without SwitchConvo** showcase with interactive Secret Firewall, Safe Resume Protocol, and Burn-After-Read simulators.
  * `/docs` — Interactive Installation, Auth Flow, Project Handoff, Command Manual, and Reference Hub.
* **Automated Test Suite (`npm test`)**: **50 tests** across 10 files (`auth.test.js`, `handoff-core.test.js`, `mcp-protocol.test.js`, `mcp-full-e2e.test.js`, `project-handoff.test.js`, `team-autosync.test.js`, `system-design.test.js`, and `priority1`–`priority4-errors.test.js`).
