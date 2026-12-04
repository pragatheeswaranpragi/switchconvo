# SwitchConvo v2.1 — Google Cloud Run & OAuth Setup Guide

This guide covers configuring your production **Google Cloud Run** deployment (`https://switchconvo-342930770242.us-central1.run.app/mcp`), setting up **OAuth 2.1 + Google/GitHub SSO**, and connecting **Claude**, **Gemini**, and IDE MCP clients.

---

## 1. Production Google Cloud Run Setup (`https://switchconvo-342930770242.us-central1.run.app`)

SwitchConvo ships with a zero-dependency [Dockerfile](../Dockerfile) for Google Cloud Run (`switchconvo` in `us-central1`, project `switchconvo-prod-2026`), as well as a Vercel serverless entrypoint ([api/index.js](../api/index.js)).

### 1.1 Deploy or Update Cloud Run Service

```powershell
gcloud run deploy switchconvo `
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

When configured, the `/oauth/authorize` consent screen displays **Continue with Google** and **Continue with GitHub** buttons. Users signing in with the same verified email on Claude and Gemini automatically share their own isolated, AES-256-GCM encrypted vault.

### 2.1 Google OAuth 2.0
1. Open **Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID** (Web application).
2. Add Authorized Redirect URI:
   ```text
   https://switchconvo-342930770242.us-central1.run.app/oauth/callback/google
   ```
3. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to Cloud Run Environment Variables.

### 2.2 GitHub OAuth 2.0
1. Open **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set Authorization callback URL:
   ```text
   https://switchconvo-342930770242.us-central1.run.app/oauth/callback/github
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

Visit `https://switchconvo-342930770242.us-central1.run.app/api/health`:

```json
{
  "ok": true,
  "status": "healthy",
  "service": "switchconvo-mcp",
  "version": "2.1.0",
  "protocol": "mcp-streamable-http",
  "authRequired": true
}
```

If `SWITCHCONVO_AUTH_SECRET` or Redis is missing, `"warnings"` in `/api/health` will tell you exact next steps.

---

## 4. Connect Claude, Gemini & IDEs

### Claude (Web, Desktop, iOS & Android)
1. Go to **Settings → Connectors** (remove any older connector).
2. Click **Add custom connector** and paste:
   ```text
   https://switchconvo-342930770242.us-central1.run.app/mcp
   ```
3. Authorize with Google, GitHub, or your `SWITCHCONVO_PIN`.
4. Say **`"convo grab this"`** to snapshot the current chat, or **`"convo continue"`** to resume.

### Gemini (Web & Mobile)
1. Go to **Customization → Connected Services**.
2. Click **Add custom MCP connector** and paste:
   ```text
   https://switchconvo-342930770242.us-central1.run.app/mcp
   ```
3. Sign in with the **same Google/GitHub email** (or same **Workspace** name + PIN) used in Claude.
4. Say **`"convo continue"`** (or **`"convo continue <slot>"`**) to resume.

### Antigravity / Cursor / CLI (`mcp_config.json`)
Either connect directly via Streamable HTTP OAuth:
```json
{
  "mcpServers": {
    "switchconvo": {
      "url": "https://switchconvo-342930770242.us-central1.run.app/mcp"
    }
  }
}
```
Or mint a 90-day Personal Bearer Token using your `SWITCHCONVO_PIN`:
```powershell
Invoke-RestMethod -Method Post -Uri "https://switchconvo-342930770242.us-central1.run.app/oauth/personal-token" `
  -ContentType "application/json" `
  -Body '{"pin":"YOUR_PIN","workspace":"default"}'
```
