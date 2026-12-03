# SwitchConvo (Brainer v2.1) — Vercel & OAuth Setup Guide

This guide covers configuring your production **Vercel** deployment (`https://switchconvo.vercel.app/mcp`), setting up **OAuth 2.1 + Google/GitHub SSO**, and connecting **Claude**, **Gemini**, and IDE MCP clients.

---

## 1. Production Vercel Setup (`https://switchconvo.vercel.app`)

SwitchConvo includes a native Vercel serverless entrypoint ([api/index.js](../api/index.js)) and routing config ([vercel.json](../vercel.json)).

### 1.1 Required Vercel Environment Variables

In your **Vercel Dashboard → Project (`switchconvo`) → Settings → Environment Variables**, configure:

1. **`BRAINER_AUTH_SECRET`** *(Required)*:
   Generate a 64-character hex secret (PowerShell):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Paste this into `BRAINER_AUTH_SECRET`. It signs stateless OAuth 2.1 codes/tokens across cold starts **and** derives per-user **AES-256-GCM** encryption keys at rest.

2. **`BRAINER_PIN`** *(Recommended)*:
   Set a personal passcode (e.g. `4829`) to protect PIN authorization and `/oauth/personal-token`.

3. **Persistent Redis Storage** *(Required for Serverless)*:
   * Open **Vercel Dashboard → Storage → Create Database → Upstash Redis** (free tier) and connect it to `switchconvo`.
   * Vercel automatically populates `KV_REST_API_URL` / `UPSTASH_REDIS_REST_URL` and `KV_REST_API_TOKEN` / `UPSTASH_REDIS_REST_TOKEN`.

---

## 2. Optional: Enable Google & GitHub OAuth SSO

When configured, the `/oauth/authorize` consent screen displays **Continue with Google** and **Continue with GitHub** buttons. Users signing in with the same verified email on Claude and Gemini automatically share their own isolated, AES-256-GCM encrypted vault.

### 2.1 Google OAuth 2.0
1. Open **Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID** (Web application).
2. Add Authorized Redirect URI:
   ```text
   https://switchconvo.vercel.app/oauth/callback/google
   ```
3. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to Vercel Environment Variables.

### 2.2 GitHub OAuth 2.0
1. Open **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set Authorization callback URL:
   ```text
   https://switchconvo.vercel.app/oauth/callback/github
   ```
3. Add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` to Vercel Environment Variables.

### 2.3 Private Single-User Email Lock (Optional)
To restrict Google/GitHub SSO exclusively to your own email(s), set:
```text
BRAINER_ALLOWED_EMAILS=your-email@gmail.com
```

After adding variables in Vercel, trigger a **Redeploy** (or `git push` to `origin`) so the serverless functions pick them up.

---

## 3. Verify Deployment Health

Visit `https://switchconvo.vercel.app/api/health`:

```json
{
  "ok": true,
  "status": "healthy",
  "service": "brainer-ai-plugin",
  "version": "2.1.0",
  "protocol": "mcp-streamable-http",
  "authRequired": true
}
```

If `BRAINER_AUTH_SECRET` or Redis is missing on Vercel, `"warnings"` in `/api/health` and on `https://switchconvo.vercel.app/` will tell you exact next steps.

---

## 4. Connect Claude, Gemini & IDEs

### Claude (Web, Desktop, iOS & Android)
1. Go to **Settings → Connectors** (remove any old `*.trycloudflare.com` connector).
2. Click **Add custom connector** and paste:
   ```text
   https://switchconvo.vercel.app/mcp
   ```
3. Authorize with Google, GitHub, or your `BRAINER_PIN`.

### Gemini (Web & Mobile)
1. Go to **Customization → Connected Services**.
2. Click **Add custom MCP connector** and paste:
   ```text
   https://switchconvo.vercel.app/mcp
   ```
3. Sign in with the **same Google/GitHub email** (or same **Workspace** name + PIN) used in Claude.

### Antigravity / Cursor / CLI (`mcp_config.json`)
Either connect directly via Streamable HTTP OAuth:
```json
{
  "mcpServers": {
    "switchconvo": {
      "url": "https://switchconvo.vercel.app/mcp"
    }
  }
}
```
Or mint a 90-day Personal Bearer Token using your `BRAINER_PIN`:
```powershell
Invoke-RestMethod -Method Post -Uri "https://switchconvo.vercel.app/oauth/personal-token" `
  -ContentType "application/json" `
  -Body '{"pin":"YOUR_PIN","workspace":"default"}'
```
