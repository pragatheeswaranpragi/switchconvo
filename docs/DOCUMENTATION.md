# SwitchConvo v2.1 — Architecture & Engineering Documentation

**SwitchConvo (`switchconvo-mcp` v2.1.0)** is a zero-dependency, cloud-native **Remote Streamable HTTP MCP** server engineered for secure, conversation-only handoff across **Claude**, **Gemini**, **ChatGPT**, **Cursor**, and **Antigravity**.

---

## 1. System Architecture

```mermaid
flowchart LR
    subgraph Clients["MCP Clients (Web, Mobile & IDE)"]
        C["Claude Web / Mobile / Desktop"]
        G["Gemini Web / Mobile"]
        I["Antigravity / Cursor / ChatGPT"]
    end

    subgraph Edge["Cloud Run / HTTP Edge"]
        V["Google Cloud Run (Dockerfile) / Node HTTP (server/server.js)"]
        RL["SlidingWindowRateLimiter + Security Headers"]
    end

    subgraph Auth["OAuth 2.1 + Social SSO (server/auth.js)"]
        D["RFC 9728 + RFC 8414 + OIDC Discovery"]
        O["Stateless DCR + PKCE S256 + Refresh Rotation + Revoke"]
        SSO["Google OAuth 2.0 & GitHub OAuth 2.0"]
    end

    subgraph MCP["MCP 2025-06-18 Engine"]
        H["McpHandler (/mcp)"]
        T["5 Tools + 3 Prompts + switchconvo:// Resources"]
        Core["handoff-core.js (Isolation, Artifacts & Merge)"]
    end

    subgraph Storage["Encrypted Vault (server/store.js)"]
        ENC["AES-256-GCM (HKDF per-user key)"]
        KV["RedisSlotStore (Upstash / Vercel KV)"]
        FS["SlotStore (Local JSON / Ephemeral /tmp)"]
    end

    C <-->|"HTTPS + OAuth 2.1 Bearer"| V
    G <-->|"HTTPS + OAuth 2.1 Bearer"| V
    I <-->|"HTTPS + Bearer"| V
    V --> RL --> Auth
    RL --> H --> T --> Core
    T --> ENC --> KV
    ENC --> FS
```

---

## 2. Production Security & OAuth 2.1 Engineering (`server/auth.js`)

1. **RFC 9728, RFC 8414 & OpenID Discovery**:
   * Unauthenticated `/mcp` requests return `401` with `WWW-Authenticate: Bearer resource_metadata="https://<host>/.well-known/oauth-protected-resource", scope="..."`.
   * Exposes `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`, and `/.well-known/openid-configuration`.
2. **Stateless HMAC Dynamic Client Registration (`POST /oauth/register`, RFC 7591)**:
   * Validates every `redirect_uri` (`isSafeRedirectUri`) to block `javascript:`, `data:`, `file:`, and non-localhost plaintext `http:` open redirects.
   * Encodes allowed `redirect_uris` inside an HMAC-SHA256 signed `client_id` (`switchconvo_<jwt>`) so separate serverless instances enforce strict `redirect_uri` binding with zero shared memory.
3. **Authorization Code + PKCE (`S256`) + CSRF Defense**:
   * Consent forms embed an HMAC-signed `csrf_token` bound to `(client_id, redirect_uri, state)` and check `Sec-Fetch-Site`.
   * Authorization codes (`bcode_<jwt>`) have a 5-minute TTL and atomic replay protection (`consumeOnce` via Redis `SET ... NX EX`).
4. **Long-Lived Tokens, Refresh Rotation & RFC 7009 Revocation**:
   * Access tokens live for **30 days** (`SWITCHCONVO_ACCESS_TOKEN_TTL_SEC`) and refresh tokens for **180 days** (`SWITCHCONVO_REFRESH_TOKEN_TTL_SEC`), preventing frequent re-authentication prompts in Claude and Gemini.
   * `POST /oauth/token` supports both `grant_type=authorization_code` and `grant_type=refresh_token` with strict refresh-token rotation.
   * `POST /oauth/revoke` revokes access or refresh tokens across instances via Redis.
   * `GET /oauth/userinfo` returns the authenticated user's `{ sub, name, email, provider, scope }`.
5. **30-Day Browser SSO Session (`switchconvo_session`) & 0-Click Re-Auth**:
   * Signing in once (via Google, GitHub, or Email/Workspace + PIN) sets a signed `HttpOnly; SameSite=Lax; Secure` 30-day browser session cookie (`switchconvo_session`).
   * Connecting a second AI app (e.g., Gemini after Claude) automatically approves and redirects (`302`) with **0 clicks and no repeated login** (`GET /oauth/session` checks status; `POST /oauth/logout` signs out).
6. **Upstream Google & GitHub OAuth 2.0 SSO & Per-User Isolation**:
   * `/oauth/login/google` & `/oauth/callback/google` (OIDC `userinfo` verified email)
   * `/oauth/login/github` & `/oauth/callback/github` (`/user` + `/user/emails` primary verified email)
   * Derives `acct_<sha256(verified_email)>` so signing in with the same email across Claude and Gemini maps to the exact same encrypted user vault while isolating different users.
6. **Sliding-Window Rate Limiting & HTTP Hardening**:
   * Rate-limits `/oauth/register`, `/oauth/authorize`, `/oauth/callback/*`, `/oauth/token`, and `/oauth/personal-token` (`429 Too Many Requests` + `Retry-After`).
   * Sets `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.

---

## 3. Encrypted Storage & Quota Management (`server/store.js`)

* **AES-256-GCM Encryption at Rest**:
  * When `SWITCHCONVO_AUTH_SECRET` (or `SWITCHCONVO_ENCRYPTION_KEY`) is set, each user's slot bucket is encrypted with **AES-256-GCM** (96-bit random IV + 128-bit authentication tag) using a per-user key derived via `crypto.hkdfSync('sha256', secret, salt, 'switchconvo:slot:<userId>', 32)`.
  * Transparently reads legacy plaintext JSON records and upgrades them to encrypted format on write.
* **Per-User Quotas & Custom TTLs**:
  * Enforces a maximum of 50 active slots per user (evicting oldest slots first) and configurable per-grab TTL (`ttl_hours` from 5 minutes up to 7 days, default 24 hours).

---

## 4. Rich Handoff Capabilities (`shared/handoff-core.js` & `server/mcp-tools.js`)

* **Natural Commands**:
  * **`"switchconvo grab"`** (or `"switchconvo grab <slot>"`, alias `"convo grab this"`) — invokes `grab_conversation`
  * **`"switchconvo continue"`** (or `"switchconvo continue <slot>"`, alias `"convo continue"`) — invokes `continue_conversation`
* **5 MCP Tools**:
  1. `grab_conversation` — captures `messages`, verbatim `artifacts` (`name`, `language`, `description`, `content`), `decisions`, `tags`, `current_state`, `open_question`, `ttl_hours`, and `mode` (`overwrite` | `append`).
  2. `continue_conversation` — builds a strictly scoped continuation prompt with isolation rules, pinned code artifacts, decisions, and revision history.
  3. `search_conversations` — full-text and `#tag` search across active slots without loading full transcripts into context.
  4. `list_grabbed_conversations` — lists active slots with revision numbers, platform lineage, artifact counts, and tags.
  5. `drop_conversation` — deletes a specific slot or `"all"`.
* **Multi-Hop Lineage (`mode: "append"`)**:
  * Appending from Claude → Gemini → Claude increments `revision` (`v1`, `v2`, `v3`), deduplicates decisions/tags, updates artifacts by filename, and records `handoffChain`.
* **MCP Resources (`switchconvo://slots/{slot}`)**:
  * Exposes `resources/list`, `resources/templates/list`, and `resources/read` so IDE/desktop MCP clients can attach any grabbed conversation slot directly as a resource.
