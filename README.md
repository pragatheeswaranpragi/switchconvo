# SwitchConvo — Production Remote MCP Connector

A **production-grade Remote Streamable HTTP MCP server** (`v2.1.0`, zero external dependencies) for **bidirectional, conversation-only handoff** across **Claude**, **Gemini**, **ChatGPT**, **Cursor**, and **Antigravity** on Web, Desktop, and Mobile apps.

* **Live Cloud MCP Endpoint**: `https://switchconvo.cloud.run/mcp`
* **In any AI (Claude, Gemini, ChatGPT, Cursor, Antigravity)**: Say **`"switchconvo grab"`** to snapshot the current chat
* **In any target AI**: Say **`"switchconvo continue"`** to resume right where you left off
* Transfers **only that specific conversation** — recent turns, verbatim code/file artifacts, architectural decisions, and open questions — with **AES-256-GCM encryption at rest** and strict isolation directives so unrelated global memory is never imported.

---

## Production Architecture & Features

* **Streamable HTTP MCP (`2025-06-18`)**: `/mcp` supporting JSON-RPC 2.0 `POST`, smart parallel/sequential batch requests, `Mcp-Session-Id`, `405` on `GET` (stateless POST spec), and `DELETE` session termination.
* **Full OAuth 2.1 + Social SSO**:
  * **Discovery**: `/.well-known/oauth-protected-resource` (RFC 9728), `/.well-known/oauth-authorization-server` (RFC 8414), and `/.well-known/openid-configuration`
  * **Stateless Dynamic Client Registration**: `/oauth/register` (RFC 7591) with HMAC-signed `client_id` and strict `redirect_uri` open-redirect protection
  * **PKCE (`S256`) + Rotating Refresh Tokens + Revocation**: `/oauth/authorize`, `/oauth/token` (`authorization_code` & `refresh_token`), `/oauth/revoke` (RFC 7009)
  * **Upstream Google & GitHub OAuth 2.0 SSO**: `/oauth/login/google`, `/oauth/login/github` — automatically isolates each authenticated user into an encrypted per-email vault (`acct_<sha256>`)
  * **Personal Access Tokens**: `POST /oauth/personal-token` for CLI / IDE MCP configs (`mcp_config.json`)
* **Encrypted Serverless Persistence**:
  * **Deflate + AES-256-GCM encryption at rest** with per-user HKDF-SHA256 derived keys (`server/store.js`)
  * Native **Upstash Redis / Vercel KV** REST backend (`RedisSlotStore`) with atomic replay/revocation guards + bounded in-memory fallback (`SlotStore`)
* **Secret Redaction Firewall**:
  * Automatically scrubs detected API keys, JWTs, Bearer tokens, and private keys (`redact_secrets: true` by default) and strips `.env*`/`*.pem`/`*.key` while preserving `.env.example`
* **Web Showcase & Interactive Guides**:
  * Landing overview (`/`), dedicated **With vs Without SwitchConvo** interactive comparison page (`/problems`), and full Docs Hub (`/docs`)
* **MCP Tools, Prompts & Resources**:
  * `grab_conversation` — captures messages, verbatim `artifacts`, `decisions`, `tags`, optional `workspace` context (git repo, touched files, task plan, diagnostics, Mode B patch), optional `team`, automatic secret redaction, and `mode: "append"` for multi-hop (`Claude → Gemini → Claude`) revision lineage
  * `continue_conversation` — retrieves a slot, shared team slot (`team:<slug>/<slot>`), or `share:<code>` and builds a strictly isolated continuation prompt + Safe Resume Protocol for IDEs/CLIs
  * `share_conversation` & `revoke_share` — creates/revokes encrypted, expiring, burn-after-read share codes (`sc_...`) bundling conversation + optional Mode B workspace patch for teammates
  * `create_team`, `join_team`, & `list_teams` — encrypted **Shared Team Vaults** (`team:<teamId>`) with strict membership isolation so teammates can list and continue each other's work directly without share codes
  * `search_conversations`, `list_grabbed_conversations`, & `drop_conversation` (all support optional `team`)
  * **File-Save Auto-Sync (`POST /api/sync` + `npm run sync`)**: Zero-dependency watcher (`scripts/switchconvo-sync.js`) automatically debounces and syncs git branch, touched files, and diffs to a shared team vault whenever a user saves a file—so teammates can run `"switchconvo continue team:<slug>"` without manual `grab` or `share`
  * **Direct Encrypted Patch & Team APIs (Mode B)**: `POST /api/patches`, `GET/DELETE /api/patches/:patchId` (`?format=raw` for `git apply` piping), `GET /api/shares/:code/patch`, `POST /api/sync`, `POST/GET /api/teams`, `POST /api/teams/join`, `GET /api/teams/:team/slots`, and `GET /api/teams/:team/patches/:patchId`
  * **MCP Prompts**: `/grab`, `/continue`, `/search`, `/grab-project`, `/continue-project`, `/share`
  * **MCP Resources**: `switchconvo://slots/{slot}` (`resources/list`, `resources/templates/list`, `resources/read`)

---

## Connect `https://switchconvo.cloud.run/mcp`

1. **Claude (Web / Desktop / iOS & Android)**:
   * Open **Settings → Connectors → Add custom connector**
   * Paste `https://switchconvo.cloud.run/mcp` and sign in via Google/GitHub OAuth or PIN.
2. **Gemini (Web / Mobile)**:
   * Open **Customization → Connected Services → Add custom MCP connector**
   * Paste `https://switchconvo.cloud.run/mcp` and authorize with the same account/workspace.
3. **Antigravity / Cursor / Claude Desktop (`mcp_config.json`)**:
   ```json
   {
     "mcpServers": {
       "switchconvo": {
         "url": "https://switchconvo.cloud.run/mcp"
       }
     }
   }
   ```

---

## Environment Variables (Google Cloud Run / Docker / Local)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `SWITCHCONVO_AUTH_SECRET` | *(random per boot)* | **Required in production.** Master secret for HMAC-SHA256 OAuth tokens & AES-256-GCM encryption at rest |
| `SWITCHCONVO_ENCRYPTION_KEY` | *(falls back to auth secret)* | Optional dedicated key for HKDF-SHA256 AES-256-GCM slot encryption |
| `SWITCHCONVO_TTL_HOURS` | `24` | Default slot auto-expiration TTL in hours (max `168`) |
| `SWITCHCONVO_PIN` | *(empty)* | Personal PIN for `/oauth/authorize` & `/oauth/personal-token` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | *(optional)* | Enables **Continue with Google** OAuth 2.0 SSO on `/oauth/authorize` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | *(optional)* | Enables **Continue with GitHub** OAuth 2.0 SSO on `/oauth/authorize` |
| `SWITCHCONVO_ALLOWED_EMAILS` | *(optional)* | Comma-separated allowlist of verified emails permitted via Google/GitHub SSO |
| `UPSTASH_REDIS_REST_URL` / `KV_REST_API_URL` | *(optional)* | Upstash Redis / Vercel KV REST URL for persistent serverless storage |
| `UPSTASH_REDIS_REST_TOKEN` / `KV_REST_API_TOKEN` | *(optional)* | Upstash Redis / Vercel KV REST bearer token |
| `SWITCHCONVO_ACCESS_TOKEN` | *(optional)* | Static Bearer token (also enables `/mcp/<token>`) |
| `PORT` | `3847` | Local/Docker HTTP port |

For complete architecture and deployment details:
* [Full Engineering Documentation](docs/DOCUMENTATION.md)
* [Cloud Run & OAuth Setup Guide](docs/INSTALLATION.md)
* [Tanglish Architecture Walkthrough](docs/HOW_IT_WORKS_TANGLISH.md)
* [Team Vault & File-Save Auto-Sync (Tanglish Guide)](docs/TEAM_AUTOSYNC_TANGLISH.md)
* [Client Q&A Playbook (Tanglish)](docs/CLIENT_QA_TANGLISH.md)

---

## Running Locally & Tests

```powershell
npm install
npm test         # Runs all 50 automated MCP, OAuth, team auto-sync, patch, share & firewall tests
npm run build    # Builds Landing (/), Why SwitchConvo (/problems), and Docs (/docs)
npm start        # Serves MCP server + built web app on http://localhost:3847
npm run sync     # Starts file-save auto-sync watcher (pass --url, --token, --team)
npm run dev      # Vite HMR frontend dev server on http://localhost:5173 (proxies /mcp, /oauth, /api)
```
