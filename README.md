# Brainer AI Plugin — Remote MCP Connector for Claude \& Gemini

A **native AI Plugin** (Remote **Streamable HTTP MCP** server) — no browser extension — that works inside **Claude** and **Gemini** across **Web Apps and iOS/Android Mobile Apps**.

* **In Claude (Web or Mobile App)**: Say **"Brainer grab this"**
* **In Gemini (Web or Mobile App)**: Say **"Brainer continue"**
* Transfers **only that specific conversation** (recent turns, code, decisions, and open task) with strict isolation directives so unrelated global memory is never imported.
* Works **bidirectionally** (**Claude ↔ Gemini**).

\---

## Architecture \& Tools

* **MCP Endpoint**: `/mcp` (Streamable HTTP JSON-RPC 2.0 + `Mcp-Session-Id`)
* **OAuth 2.1 + PKCE + RFC 9728 Discovery**:

  * `/.well-known/oauth-protected-resource`
  * `/.well-known/oauth-authorization-server`
  * `/oauth/register`, `/oauth/authorize`, `/oauth/token`
* **MCP Tools**:

  * `grab\_conversation` — saves only the active conversation to `"latest"` (or a named slot)
  * `continue\_conversation` — retrieves only that conversation and returns a strict continuation prompt
  * `list\_grabbed\_conversations` — lists active slots
  * `drop\_conversation` — clears a slot (or `"all"`)
* **MCP Prompts**: `/grab`, `/continue`

\---

## Quick Start

### 1\. Run Locally

```powershell
$env:BRAINER\_PIN="1234"
$env:BRAINER\_AUTH\_SECRET="replace-with-a-random-long-secret"
npm start
```

Server listens at `http://localhost:3847` (`MCP` at `http://localhost:3847/mcp`).

### 2\. Expose Over HTTPS (Required for Claude \& Gemini Web/Mobile Apps)

Claude and Gemini cloud connectors require a public **HTTPS** URL. For instant testing, tunnel your local port with Cloudflare Tunnel:

```powershell
cloudflared tunnel --url http://localhost:3847
```

Or deploy with [Dockerfile](file:///D:/Projects/brainer/Dockerfile) to Google Cloud Run / Fly.io / Render, or deploy directly to **Vercel** via [api/index.js](file:///D:/Projects/brainer/api/index.js) and [vercel.json](file:///D:/Projects/brainer/vercel.json).

For full architecture, engineering details, and step-by-step setup:
* [Full Documentation (Architecture, Engineering & Usage)](file:///D:/Projects/brainer/docs/DOCUMENTATION.md)
* [Installation & Vercel Deployment Guide](file:///D:/Projects/brainer/docs/INSTALLATION.md)

### 3\. Connect in Claude \& Gemini

1. **Claude (Web / Desktop / iOS \& Android)**:

   * Open **Settings → Connectors → Add custom connector**
   * Paste `https://<your-https-domain>/mcp` and complete the PIN approval.
2. **Gemini (Web / Mobile)**:

   * Open **Customization → Connected Services → Add custom MCP connector**
   * Paste `https://<your-https-domain>/mcp` and authorize.

### 4\. Use It

* In **Claude**: `"Brainer grab this"` (or `"Brainer grab this as auth-bug"`)
* In **Gemini**: `"Brainer continue"` (or `"Brainer continue auth-bug"`)

\---

## Environment Variables

|Variable|Default|Purpose|
|-|-|-|
|`PORT`|`3847`|HTTP listen port|
|`BRAINER\_PIN`|*(empty = 1-click consent)*|Personal PIN shown on the OAuth 2.1 authorize screen|
|`BRAINER\_AUTH\_SECRET`|*(random per boot)*|HMAC-SHA256 signing secret for OAuth Bearer tokens|
|`BRAINER\_ACCESS\_TOKEN`|*(disabled)*|Optional static Bearer token (also enables `/mcp/<token>`)|
|`BRAINER\_NO\_AUTH`|`0`|Set to `1` only for unauthenticated local dev testing|

\---

## Running Tests

```powershell
npm test
```

