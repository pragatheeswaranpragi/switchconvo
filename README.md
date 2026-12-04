# switchconvo — Remote MCP Connector for Claude & Gemini

A **native AI Plugin** (Remote **Streamable HTTP MCP** server) — no browser extension — that works inside **Claude** and **Gemini** across **Web Apps and iOS/Android Mobile Apps**.

* **In Claude (Web or Mobile App)**: Say **`"convo grab this"`**
* **In Gemini (Web or Mobile App)**: Say **`"convo continue this"`**
* Transfers **only that specific conversation** (recent turns, code, decisions, and open task) with strict isolation directives so unrelated global memory is never imported.
* Works **bidirectionally** (**Claude ↔ Gemini**).

---

## Marketplace-Ready Architecture ($0/Month for up to 500 Users)

* **Zero external npm dependencies** — pure Node.js 18+ (`crypto`, `http`, native `fetch`).
* **Multi-User Google OAuth 2.0 + OAuth 2.1 PKCE**:
  * Users sign in once with Google inside Claude and Gemini; both apps share the same isolated anonymized `userId` (`g_<sha256>`).
  * Strict `redirect_uri` validation, rotating refresh tokens, distributed `jti` replay protection, and instant token revocation.
  * Configurable early-access seat cap (`SWITCHCONVO_MAX_USERS=500`).
* **Privacy & Encryption at Rest**:
  * Per-user **HKDF-SHA256 + AES-256-GCM** encryption before saving to Redis or disk.
  * Race-free **Upstash Redis Hash** storage (`HSET`/`HGET`/`HGETALL`/`HDEL`).
  * Auto-expires after **6 hours** by default (`SWITCHCONVO_TTL_HOURS`), max 10 slots/user, 256 KB/slot.
* **Built-in Web Portal & Legal Pages**:
  * `/` — Setup guide & command cheat sheet
  * `/account` — View/wipe saved slots, revoke all connected AIs, or delete account
  * `/privacy` & `/terms` — Marketplace-ready legal pages
* **Commands & MCP Tools**:
  * `grab_conversation` — `"convo grab this"` (or `"convo grab this as <slot>"`)
  * `continue_conversation` — `"convo continue this"` (or `"convo continue <slot>"`)
  * `list_grabbed_conversations` — `"convo list"`
  * `drop_conversation` — `"convo drop"` / `"convo drop all"`

---

## Quick Start (Local Dev)

```powershell
$env:SWITCHCONVO_PIN="1234"
$env:SWITCHCONVO_AUTH_SECRET="replace-with-a-random-long-secret"
npm start
```

Server listens at `http://localhost:3847` (`MCP` at `http://localhost:3847/mcp`).

---

## $0/Month Production Deploy (Google Cloud Run + Upstash Redis + Google OAuth)

1. **Upstash Redis (Free Tier — 500k cmds/mo, 256 MB)**:
   * Create a database at upstash.com and copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
2. **Google OAuth 2.0 ($0 forever)**:
   * In Google Cloud Console → **APIs & Services → Credentials → Create OAuth Client ID (Web application)**.
   * Add Authorized Redirect URI: `https://<your-domain>/oauth/callback/google`.
   * Copy `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. **Deploy to Google Cloud Run (Free Tier — 2M req/mo, commercial-friendly)**:
   ```powershell
   gcloud run deploy switchconvo `
     --source . `
     --region us-central1 `
     --allow-unauthenticated `
     --set-env-vars "SWITCHCONVO_AUTH_SECRET=<32-byte-random>,SWITCHCONVO_ENCRYPTION_KEY=<32-byte-random>,GOOGLE_CLIENT_ID=<id>,GOOGLE_CLIENT_SECRET=<secret>,UPSTASH_REDIS_REST_URL=<url>,UPSTASH_REDIS_REST_TOKEN=<token>,SWITCHCONVO_MAX_USERS=500,SWITCHCONVO_TTL_HOURS=6"
   ```

---

## Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `3847` | HTTP listen port |
| `SWITCHCONVO_AUTH_SECRET` | *(random per boot)* | HMAC-SHA256 signing secret for OAuth tokens & cookies (**set in production**) |
| `SWITCHCONVO_ENCRYPTION_KEY` | *(falls back to auth secret)* | Master key for per-user HKDF + AES-256-GCM encryption at rest |
| `GOOGLE_CLIENT_ID` | *(empty = PIN mode)* | Enables multi-user Sign in with Google |
| `GOOGLE_CLIENT_SECRET` | *(empty)* | Google OAuth client secret |
| `UPSTASH_REDIS_REST_URL` | *(empty = local JSON)* | Upstash Redis REST URL for persistent multi-instance storage |
| `UPSTASH_REDIS_REST_TOKEN` | *(empty)* | Upstash Redis REST Bearer token |
| `SWITCHCONVO_MAX_USERS` | `500` | Maximum unique users allowed (`0` = unlimited) |
| `SWITCHCONVO_TTL_HOURS` | `6` | Auto-expiry window for saved conversations (1–24 hours) |
| `SWITCHCONVO_MAX_SLOTS` | `10` | Max active slots per user (oldest auto-evicted) |
| `SWITCHCONVO_ALLOWED_REDIRECT_HOSTS` | *(claude/gemini/localhost)* | Extra comma-separated OAuth redirect hostnames |
| `SWITCHCONVO_PIN` | *(empty)* | Personal PIN for self-hosted / local dev mode (when Google OAuth is off) |
| `SWITCHCONVO_NO_AUTH` | `0` | Set to `1` only for unauthenticated local dev testing |

---

## Running Tests

```powershell
npm test
```
