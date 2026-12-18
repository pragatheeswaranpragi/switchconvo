# SwitchConvo v2.1 — Google Cloud Run & OAuth Setup Guide

This guide covers deploying **SwitchConvo MCP** on **Google Cloud Run** (`https://switchconvo.cloud.run/mcp`), configuring **OAuth 2.1 + Google/GitHub SSO**, connecting **Claude, Gemini, ChatGPT, Cursor, Antigravity & OpenCode**, and using **Project Grab (Mode A/B)** and **Team Share**.

---

## 1. Production Google Cloud Run Setup (`https://switchconvo.cloud.run`)

SwitchConvo ships with a zero-dependency [Dockerfile](../Dockerfile) for Google Cloud Run (`switchconvo` in `us-central1`, project `switchconvo-prod-2026`), plus a Vercel serverless adapter ([api/index.js](../api/index.js)).

### 1.1 Deploy or Update Cloud Run Service

```powershell
gcloud.cmd run deploy switchconvo `
  --source . `
  --region us-central1 `
  --project switchconvo-prod-2026 `
  --allow-unauthenticated
```

### 1.2 Required Environment Variables

Configure these on your Cloud Run service (or Vercel project):

1. **`SWITCHCONVO_AUTH_SECRET`** *(Required)*:
   Generate a 64-character hex secret (PowerShell):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Paste this into `SWITCHCONVO_AUTH_SECRET`. It signs stateless OAuth 2.1 codes/tokens across cold starts **and** derives per-user **AES-256-GCM** encryption keys at rest (or set a separate `SWITCHCONVO_ENCRYPTION_KEY`).

2. **`SWITCHCONVO_TTL_HOURS`** *(Optional, default `24`)*:
   Default expiration TTL for grabbed conversation slots in hours (up to `168` / 7 days).

3. **`SWITCHCONVO_PIN`** *(Optional)*:
   Set a personal passcode (e.g. `4829`) to protect PIN authorization and `/oauth/personal-token`.

4. **Persistent Redis Storage** *(Required for Serverless)*:
   * Connect an **Upstash Redis** database and configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` / `KV_REST_API_TOKEN` on Vercel).

---

## 2. Optional: Enable Google & GitHub OAuth SSO

When configured, the `/oauth/authorize` consent screen displays **Continue with Google** and **Continue with GitHub** buttons. Users signing in with the same verified email across Claude, Gemini, Cursor, and Antigravity automatically share their own isolated, AES-256-GCM encrypted vault.

### 2.1 Google OAuth 2.0
1. Open **Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID** (Web application).
2. Add Authorized Redirect URI:
   ```text
   https://switchconvo.cloud.run/oauth/callback/google
   ```
3. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to Cloud Run Environment Variables.

### 2.2 GitHub OAuth 2.0
1. Open **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set Authorization callback URL:
   ```text
   https://switchconvo.cloud.run/oauth/callback/github
   ```
3. Add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` to Cloud Run Environment Variables.

### 2.3 Private Single-User Email Lock (Optional)
To restrict Google/GitHub SSO exclusively to your own email(s), set:
```text
SWITCHCONVO_ALLOWED_EMAILS=your-email@gmail.com
```

After updating variables, deploy a new Cloud Run revision so instances pick them up.

---

## 3. Verify Deployment Health

Visit `https://switchconvo.cloud.run/api/health` (or your direct Cloud Run URL):

```json
{
  "ok": true,
  "status": "healthy",
  "service": "switchconvo-mcp",
  "version": "2.1.0",
  "protocol": "mcp-streamable-http",
  "authRequired": true,
  "storage": {
    "backend": "redis",
    "persistent": true,
    "encryptedAtRest": true,
    "reachable": true
  },
  "warnings": []
}
```

If `SWITCHCONVO_AUTH_SECRET` or Redis is missing, `"warnings"` in `/api/health` will tell you exact next steps.

---

## 4. Connect Claude, Gemini, IDEs & CLI

### Claude (Web, Desktop, iOS & Android)
1. Go to **Settings → Connectors** (remove any older connector).
2. Click **Add custom connector** and paste:
   ```text
   https://switchconvo.cloud.run/mcp
   ```
3. Authorize with Google, GitHub, or your `SWITCHCONVO_PIN`.
4. Say **`"switchconvo grab"`** to snapshot the current chat, or **`"switchconvo continue"`** to resume.

### Gemini (Web & Mobile)
1. Go to **Customization → Connected Services**.
2. Click **Add custom MCP connector** and paste:
   ```text
   https://switchconvo.cloud.run/mcp
   ```
3. Sign in with the **same Google/GitHub email** (or same **Workspace** name + PIN) used in Claude.
4. Say **`"switchconvo continue"`** (or **`"switchconvo continue <slot>"`**) to resume.

### Antigravity / Cursor / Claude Code / OpenCode (`mcp_config.json`)
Either connect directly via Streamable HTTP OAuth:
```json
{
  "mcpServers": {
    "switchconvo": {
      "url": "https://switchconvo.cloud.run/mcp"
    }
  }
}
```
Or mint a 90-day Personal Bearer Token using your `SWITCHCONVO_PIN`:
```powershell
Invoke-RestMethod -Method Post -Uri "https://switchconvo.cloud.run/oauth/personal-token" `
  -ContentType "application/json" `
  -Body '{"pin":"YOUR_PIN","workspace":"default"}'
```

---

## 5. Using Project Grab (Mode A/B) & Team Share

### Project Grab (IDE / CLI)
* **Mode A (Same Machine):** Say **`"switchconvo grab project"`** in Cursor/Claude Code, then **`"switchconvo continue"`** in Antigravity/OpenCode. Local git state is detected automatically with zero disk overwrites.
* **Mode B (Cross-Machine Encrypted Patch):** Pipe uncommitted changes directly to `/api/patches` (bypasses LLM token limits, strips `.env`/`*.key`, redacts secrets, AES-256-GCM encrypted):
  ```bash
  git diff | curl -X POST \
    -H "Authorization: Bearer $SWITCHCONVO_TOKEN" \
    -H "Content-Type: text/x-diff" \
    "https://switchconvo.cloud.run/api/patches?branch=$(git rev-parse --abbrev-ref HEAD)&base_commit=$(git rev-parse HEAD)"
  ```
  Pass the returned `patch_id` in `switchconvo grab project`. On the second machine, the target AI dry-runs `git apply --check` and asks confirmation before applying.

### Team Share (Burn-After-Read)
1. Create a share code: **`"switchconvo share <slot>"`** → returns `sc_...` (default: 60m TTL, burn-after-read).
2. Teammate resumes on their own account: **`"switchconvo continue share:sc_..."`** (and optionally downloads the bundled patch via `GET /api/shares/<code>/patch?format=raw`).
3. Cancel anytime (owner-only): **`"switchconvo revoke sc_..."`**.

### Team Vault + File-Save Auto-Sync (Zero Manual `grab` / `share`)
1. Create a shared team vault in any AI/IDE (`create_team`, e.g. slug `backend`) → share the returned `sct_...` invite code with teammates (`join_team`).
2. Start the zero-dependency file-save watcher in your project folder:
   ```bash
   npm run sync -- --url https://switchconvo.cloud.run --token YOUR_TOKEN --team backend
   ```
   *(Use `--once` for one-shot sync in IDE "Run on Save" or Git hooks.)*
3. Every file save automatically debounces, redacts secrets, strips `.env`/keys, and syncs your git branch + diff to the encrypted team vault.
4. Any teammate can continue immediately without you running `grab` or `share`:
   * **`"switchconvo list team:backend"`**
   * **`"switchconvo continue team:backend"`** (or **`"switchconvo continue team:backend/<slot>"`**)

---

## 6. Local Development & Full Verification

```powershell
npm install
npm test         # Runs all 50 automated MCP, OAuth, team auto-sync, patch, share & firewall tests
npm run build    # Builds landing (/), Why SwitchConvo (/problems), and Docs (/docs)
npm start        # Serves MCP + built site on http://localhost:3847
```
