# Brainer AI Plugin — Installation & Deployment Guide

This guide covers how to install, run, and deploy **Brainer** (`brainer-ai-plugin`), and how to connect it to **Claude** and **Gemini** on Web and Mobile apps.

---

## Prerequisites

* **Node.js `>= 18.0.0`** (uses built-in `node:http`, `node:crypto`, `node:test`, and native `fetch` — zero npm dependencies to install)
* For **Claude / Gemini Web & Mobile connectors**: a public **HTTPS** URL (provided automatically by Vercel, Cloud Run, Render, Fly.io, or `cloudflared` tunnel)

Verify your Node.js version and run the test suite:

```powershell
node -v
npm test
```

---

## Option 1: Deploy to Vercel (Recommended for Always-On Cloud MCP)

Brainer includes a native Vercel serverless entrypoint ([api/index.js](../api/index.js)) and routing config ([vercel.json](../vercel.json)).

### 1.1 Set Up Persistent Storage (Upstash Redis / Vercel KV)

Because Vercel Serverless Functions are stateless across invocations and cold starts, configure an **Upstash Redis** (or **Vercel KV**) database so conversations grabbed in Claude are always readable from Gemini:

1. Create a free Redis database at [Upstash](https://upstash.com/) (or add **Upstash Redis** from the Vercel Marketplace).
2. Copy the **REST URL** and **REST Token**.
   *(If you skip this step, Brainer falls back to `/tmp/brainer-slots.json`, which only persists within a single warm serverless instance.)*

### 1.2 Deploy with Vercel CLI

1. Install/login with the Vercel CLI:
   ```powershell
   npx vercel login
   ```
2. Link and configure environment variables (replace values with your own):
   ```powershell
   npx vercel link
   npx vercel env add BRAINER_AUTH_SECRET production
   npx vercel env add BRAINER_PIN production
   npx vercel env add UPSTASH_REDIS_REST_URL production
   npx vercel env add UPSTASH_REDIS_REST_TOKEN production
   ```
   > **Important:** `BRAINER_AUTH_SECRET` **must** be set to a fixed long random string in Vercel. Without it, each serverless instance generates a random secret on boot and OAuth tokens/codes will fail across instances.
3. Deploy to production:
   ```powershell
   npx vercel --prod
   ```
4. Note your production URL (e.g. `https://brainer-mcp.vercel.app`). Your MCP endpoint is:
   ```text
   https://<your-vercel-domain>/mcp
   ```

### 1.3 Verify the Vercel Deployment

```powershell
curl https://<your-vercel-domain>/api/health
```

Expected response:
```json
{"ok":true,"service":"brainer-ai-plugin","protocol":"mcp-streamable-http","authRequired":true}
```

---

## Option 2: Run Locally + Cloudflare Tunnel (Instant Testing)

### 2.1 Start the Local Server

**Windows PowerShell:**
```powershell
$env:BRAINER_PIN="1234"
$env:BRAINER_AUTH_SECRET="replace-with-a-random-long-secret-at-least-32-chars"
npm start
```

**macOS / Linux:**
```bash
export BRAINER_PIN="1234"
export BRAINER_AUTH_SECRET="replace-with-a-random-long-secret-at-least-32-chars"
npm start
```

The server listens on `http://localhost:3847`:
* Dashboard: `http://localhost:3847/`
* MCP Endpoint: `http://localhost:3847/mcp`
* Health Check: `http://localhost:3847/api/health`

### 2.2 Expose Over HTTPS with Cloudflare Tunnel

Claude and Gemini cloud connectors require a public **HTTPS** URL:

```powershell
cloudflared tunnel --url http://localhost:3847
```

Copy the generated `https://*.trycloudflare.com` URL and append `/mcp` (e.g. `https://example.trycloudflare.com/mcp`).

---

## Option 3: Deploy with Docker (Cloud Run / Fly.io / Render)

Brainer includes a minimal `node:20-alpine` [Dockerfile](../Dockerfile):

```powershell
docker build -t brainer-mcp .
docker run -d -p 3847:3847 `
  -e BRAINER_PIN=1234 `
  -e BRAINER_AUTH_SECRET=replace-with-a-random-long-secret `
  --name brainer brainer-mcp
```

Set the same environment variables (`BRAINER_PIN`, `BRAINER_AUTH_SECRET`, and optionally `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` or a mounted volume at `/app/data`) on your container host.

---

## Connecting Claude & Gemini

Once your HTTPS `/mcp` URL is live, add it to both AI apps:

### Claude (Web, Desktop, iOS & Android)
1. Open **Settings → Connectors → Add custom connector**.
2. Paste your HTTPS URL: `https://<your-domain>/mcp`.
3. Complete the OAuth 2.1 consent screen and enter your `BRAINER_PIN` (if configured).

### Gemini (Web & Mobile)
1. Open **Customization → Connected Services → Add custom MCP connector**.
2. Paste the same HTTPS URL: `https://<your-domain>/mcp`.
3. Authorize with your `BRAINER_PIN`.

### Quick Smoke Test
1. In **Claude**: say `"Brainer grab this"`
2. In **Gemini**: say `"Brainer continue"`

---

## Environment Variables Reference

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3847` | HTTP listen port for local / Docker (`server/server.js`) |
| `BRAINER_AUTH_SECRET` | *(random per boot)* | **Required for Vercel/multi-instance.** HMAC-SHA256 signing secret for OAuth 2.1 authorization codes and Bearer tokens |
| `BRAINER_PIN` | *(empty = 1-click consent)* | Personal PIN prompted on `/oauth/authorize` |
| `BRAINER_ACCESS_TOKEN` | *(disabled)* | Optional static Bearer token; also enables `/mcp/<token>` URL shortcut |
| `BRAINER_NO_AUTH` | `0` | Set to `1` only for unauthenticated local dev testing |
| `KV_REST_API_URL` / `UPSTASH_REDIS_REST_URL` | *(disabled)* | Upstash Redis / Vercel KV REST endpoint for serverless persistence |
| `KV_REST_API_TOKEN` / `UPSTASH_REDIS_REST_TOKEN` | *(disabled)* | Upstash Redis / Vercel KV REST bearer token |
