# switchconvo — Gemini & Antigravity Marketplace Submission Kit

Everything needed to publish **switchconvo** across **Antigravity**, **Gemini CLI**, and **Gemini Web/Mobile** at **$0/month** for up to 500 early-access users.

---

## 1. Pre-Publish Checklist (Replace Placeholder URLs)

Before tagging `v2.0.0` and submitting, deploy your server to Google Cloud Run (with custom domain or `*.run.app` URL), then replace `https://switchconvo.example.com` and `YOUR_ORG` in these 3 files:

1. [plugin.json](../plugin.json) — `homepage` and `repository.url`
2. [mcp_config.json](../mcp_config.json) — `mcpServers.switchconvo.url` (`https://<your-domain>/mcp`)
3. [gemini-extension.json](../gemini-extension.json) — `mcpServers.switchconvo.httpUrl` & `url` (`https://<your-domain>/mcp`)

Verify these live HTTPS endpoints return `200 OK`:
* `https://<your-domain>/api/health`
* `https://<your-domain>/icon.svg`
* `https://<your-domain>/privacy`
* `https://<your-domain>/terms`
* `https://<your-domain>/account`
* `https://<your-domain>/.well-known/oauth-protected-resource`
* `https://<your-domain>/.well-known/oauth-authorization-server`

---

## 2. Distribution Channels & Install Commands

### A. Antigravity (`agy plugin install`)
Your repo root is a native Antigravity plugin containing `plugin.json`, `mcp_config.json`, `rules/AGENTS.md`, and `skills/convo-handoff/SKILL.md`.

Users install in one command:
```powershell
agy plugin install https://github.com/pragatheeswaranpragi/switchconvo
```

### B. Gemini CLI Extensions (`gemini extensions install`)
Your repo root includes `gemini-extension.json` and `GEMINI.md`.

Users install in one command:
```powershell
gemini extensions install https://github.com/pragatheeswaranpragi/switchconvo
```

### C. Gemini Web / Mobile & Claude Web / Mobile (Remote MCP Connector)
* **MCP Server URL**: `https://<your-domain>/mcp`
* **Auth**: OAuth 2.1 + PKCE + RFC 9728 automatic discovery (Sign in with Google)

---

## 3. Ready-to-Paste Marketplace Listing Copy

* **Name**: `switchconvo`
* **Tagline (≤ 80 chars)**: `Move any single chat between Gemini, Antigravity & Claude in 2 seconds.`
* **Category**: `Productivity` / `Developer Tools`
* **Tags**: `mcp`, `handoff`, `gemini`, `antigravity`, `claude`, `conversation`, `workflow`
* **Icon URL**: `https://<your-domain>/icon.svg`
* **Homepage**: `https://<your-domain>/`
* **Privacy Policy URL**: `https://<your-domain>/privacy`
* **Terms of Service URL**: `https://<your-domain>/terms`
* **Account / Data Deletion URL**: `https://<your-domain>/account`

### Long Description
> **switchconvo** lets you move a single active conversation between **Gemini**, **Antigravity**, and **Claude** (Web, CLI, IDE, and Mobile) with two short commands — without browser extensions and without bleeding unrelated global memory.
>
> **How it works:**
> 1. In Gemini, Antigravity, or Claude, say **`convo grab this`** (or `convo grab this as auth-bug`).
> 2. Open your other AI app and say **`convo continue this`** (or `convo continue auth-bug`).
> 3. Manage slots anytime with **`convo list`** and **`convo drop`**.
>
> **Privacy & Security by Design:**
> * **Per-user AES-256-GCM encryption at rest** (HKDF-SHA256 derived keys).
> * **6-hour automatic expiry** — conversations never sit around forever.
> * **Anonymized Google Sign-In** — we hash your subject ID and never store your email address.
> * **1-click data wipe & instant token revocation** at `/account`.

---

## 4. Google OAuth Consent Screen Settings

In Google Cloud Console → **Google Auth Platform → Branding / Data Access**:
* **Application Home Page**: `https://<your-domain>/`
* **Privacy Policy Link**: `https://<your-domain>/privacy`
* **Terms of Service Link**: `https://<your-domain>/terms`
* **Scopes**: `openid`, `email` (non-sensitive scopes — **no paid security audit required**!)
* **Authorized Redirect URI**: `https://<your-domain>/oauth/callback/google`
