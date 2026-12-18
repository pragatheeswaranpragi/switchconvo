export const ENDPOINT_URL = 'https://switchconvo.cloud.run/mcp';
export const BASE_URL = 'https://switchconvo.cloud.run';

export const SPRING_PHYSICS = {
  type: 'spring',
  stiffness: 300,
  damping: 30
};

export const VIEWPORT_CONFIG = {
  once: true,
  amount: 0.05
};

export const INSTALL_PLATFORMS = [
  {
    id: 'claude',
    label: 'Claude',
    badge: 'Web · Desktop · Mobile',
    summary:
      'Connect SwitchConvo directly inside Claude using Remote MCP connectors with OAuth 2.1 + PKCE.',
    steps: [
      {
        title: 'Open Connectors Settings',
        body: 'In Claude Web, Desktop, iOS, or Android, navigate to Settings → Connectors. Remove any older tunnel connector if present.'
      },
      {
        title: 'Add Custom MCP Connector',
        body: 'Click Add custom connector and paste the production SwitchConvo Streamable HTTP endpoint below.'
      },
      {
        title: 'Authorize Your Encrypted Vault',
        body: 'Sign in with Google, GitHub, or your personal SWITCHCONVO_PIN. Your email maps to an isolated AES-256-GCM slot bucket.'
      },
      {
        title: 'Grab or Continue Anywhere',
        body: 'Say "switchconvo grab" to snapshot only the current conversation, or "switchconvo continue" to resume a thread from Gemini or your IDE.'
      }
    ],
    snippetTitle: 'Claude Custom Connector URL',
    snippetLang: 'text',
    snippet: ENDPOINT_URL,
    tip: 'Use the exact same Google/GitHub account or workspace name across Claude and Gemini so both clients unlock the same encrypted slot vault.'
  },
  {
    id: 'gemini',
    label: 'Gemini',
    badge: 'Web · Mobile',
    summary:
      'Continue deep coding or research sessions seamlessly in Gemini without pasting screenshots or leaking unrelated global memory.',
    steps: [
      {
        title: 'Open Connected Services',
        body: 'In Gemini Web or Mobile, open Customization → Connected Services.'
      },
      {
        title: 'Register SwitchConvo MCP',
        body: 'Select Add custom MCP connector and paste the live SwitchConvo endpoint.'
      },
      {
        title: 'Match Your Identity',
        body: 'Complete OAuth 2.1 authorization with the same verified Google/GitHub email (or matching Workspace + PIN) used on Claude.'
      },
      {
        title: 'Resume With Strict Isolation',
        body: 'Type "switchconvo continue" (or "switchconvo continue auth-flow" for a named slot). Gemini receives verbatim code artifacts, decisions, and recent turns.'
      }
    ],
    snippetTitle: 'Gemini Custom MCP Connector URL',
    snippetLang: 'text',
    snippet: ENDPOINT_URL,
    tip: 'Need to bounce back to Claude later? Say "switchconvo grab" in Gemini with append mode to increment the revision lineage (v1 → v2 → v3).'
  },
  {
    id: 'ide',
    label: 'IDE & CLI',
    badge: 'Claude Code · Cursor · Antigravity · OpenCode',
    summary:
      'Connect Claude Code, Cursor, Antigravity, OpenCode, or any Streamable HTTP CLI via OAuth 2.1 or a 90-day Personal Access Token.',
    steps: [
      {
        title: 'Claude Code (One-Line CLI)',
        body: 'Run claude mcp add --transport http switchconvo https://switchconvo.cloud.run/mcp and run /mcp to authorize via OAuth 2.1.'
      },
      {
        title: 'Cursor, Antigravity & OpenCode',
        body: 'Add the Streamable HTTP URL to .cursor/mcp.json, mcp_config.json, or opencode.json ("type": "remote"). Standard Streamable HTTP MCP transport is negotiated automatically.'
      },
      {
        title: 'Headless CLI: 90-Day Personal Token',
        body: 'For non-interactive terminals, exchange your SWITCHCONVO_PIN at POST /oauth/personal-token for a scoped Bearer token, or bridge stdio-only clients with npx -y mcp-remote.'
      }
    ],
    snippetTitle: 'Claude Code / Cursor / Antigravity / OpenCode',
    snippetLang: 'bash',
    snippet: `# Claude Code CLI
claude mcp add --transport http switchconvo ${ENDPOINT_URL}

# Cursor (.cursor/mcp.json) & Antigravity (mcp_config.json)
{
  "mcpServers": {
    "switchconvo": { "url": "${ENDPOINT_URL}" }
  }
}

# OpenCode (opencode.json)
{
  "mcp": {
    "switchconvo": { "type": "remote", "url": "${ENDPOINT_URL}", "enabled": true }
  }
}`,
    secondarySnippetTitle: 'Mint 90-Day Personal Access Token (PowerShell)',
    secondarySnippetLang: 'powershell',
    secondarySnippet: `Invoke-RestMethod -Method Post -Uri "${BASE_URL}/oauth/personal-token" \`
  -ContentType "application/json" \`
  -Body '{"pin":"YOUR_PIN","workspace":"default"}'`,
    tip: 'Use the exact same Google/GitHub SSO email across Claude Web, Gemini Web, Claude Code, Cursor, and OpenCode so every client unlocks the same encrypted vault.'
  },
  {
    id: 'cloudrun',
    label: 'Self-Host Cloud Run',
    badge: 'Docker · Zero-Dep',
    summary:
      'Deploy your own private SwitchConvo MCP server on Google Cloud Run with Upstash Redis and Google/GitHub OAuth 2.0 SSO.',
    steps: [
      {
        title: 'Generate Master Secret (SWITCHCONVO_AUTH_SECRET)',
        body: 'Generate a 64-char hex secret and add it to your Cloud Run service environment variables. It signs stateless OAuth tokens and derives per-user AES-256-GCM encryption keys.'
      },
      {
        title: 'Attach Upstash Redis',
        body: 'Create an Upstash Redis database and set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN on Cloud Run for persistent encrypted slots.'
      },
      {
        title: 'Configure Google / GitHub SSO or PIN',
        body: 'Set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET (or GITHUB_CLIENT_ID / SWITCHCONVO_PIN) with callback URLs /oauth/callback/google and /oauth/callback/github.'
      },
      {
        title: 'Deploy & Verify Production Health',
        body: 'Deploy from source using the included Dockerfile and inspect /api/health to confirm status: "healthy", encryptedAtRest: true, and backend: "redis".'
      }
    ],
    snippetTitle: 'Deploy to Google Cloud Run & Verify Health',
    snippetLang: 'bash',
    snippet: `# 1. Deploy container directly to Google Cloud Run
gcloud run deploy switchconvo --source . --region us-central1 --allow-unauthenticated

# 2. Google & GitHub OAuth Callback URLs
https://switchconvo.cloud.run/oauth/callback/google
https://switchconvo.cloud.run/oauth/callback/github

# 3. Verify deployment readiness
curl https://switchconvo.cloud.run/api/health`,
    tip: 'Set SWITCHCONVO_ALLOWED_EMAILS=you@domain.com to lock Google/GitHub SSO exclusively to your own verified email address.'
  }
];

export const MCP_TOOLS = [
  {
    name: 'grab_conversation',
    command: '"switchconvo grab"',
    badge: 'Write · Idempotent',
    color: 'blue',
    description:
      'Captures ONLY the active conversation — ordered messages, verbatim code artifacts, architectural decisions, tags, and open questions — into an encrypted slot.',
    params: [
      { name: 'source_ai', type: 'string', required: true, desc: 'Origin platform (claude, gemini, chatgpt, cursor, antigravity).' },
      { name: 'messages', type: 'Array<{role, content}>', required: true, desc: 'Ordered turns from ONLY the current conversation.' },
      { name: 'artifacts', type: 'Array<{name, language, content}>', required: false, desc: 'Verbatim code files, SQL schemas, or diffs to pin.' },
      { name: 'decisions', type: 'string[]', required: false, desc: 'Concrete engineering or product decisions agreed in this chat.' },
      { name: 'slot', type: 'string', required: false, desc: 'Named slot (defaults to "latest", e.g. "auth-flow").' },
      { name: 'team', type: 'string', required: false, desc: 'Optional shared team slug or ID to save directly into a team vault.' },
      { name: 'mode', type: '"overwrite" | "append"', required: false, desc: 'Use "append" for multi-hop Claude → Gemini → Claude lineage.' },
      { name: 'ttl_hours', type: 'number', required: false, desc: 'Auto-expiration TTL from 0.08h (5 min) up to 168h (7 days). Default 24h.' },
      { name: 'redact_secrets', type: 'boolean', required: false, desc: 'Auto-redact API keys, JWTs, Bearer tokens, and private keys before storage (default true).' },
      { name: 'workspace', type: 'object', required: false, desc: 'Optional IDE/CLI project context: repo (remote_url, branch, base_commit), touched_files, task_plan, diagnostics, and patch (patch_id or inline_diff).' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "grab_conversation",
    "arguments": {
      "source_ai": "claude",
      "slot": "auth-flow",
      "mode": "append",
      "tags": ["security", "oauth2"],
      "decisions": ["Rotate refresh tokens on every exchange"],
      "artifacts": [{ "name": "token.js", "language": "js", "content": "export const ACCESS_TTL = 900;" }],
      "messages": [
        { "role": "user", "content": "How long should access tokens live?" },
        { "role": "assistant", "content": "15 minutes is standard." }
      ]
    }
  }
}`
  },
  {
    name: 'continue_conversation',
    command: '"switchconvo continue"',
    badge: 'Read-Only',
    color: 'teal',
    description:
      'Retrieves a grabbed conversation slot and constructs a strictly isolated continuation prompt with pinned artifacts, decisions, and lineage metadata.',
    params: [
      { name: 'target_ai', type: 'string', required: true, desc: 'Destination AI platform continuing the conversation.' },
      { name: 'slot', type: 'string', required: false, desc: 'Slot name to resume (defaults to "latest"), "team:<slug>/<slot>" for a team vault, or "share:<code>" for a teammate share.' },
      { name: 'team', type: 'string', required: false, desc: 'Optional shared team slug or ID to resume a teammate’s auto-synced or grabbed slot without a share code.' },
      { name: 'share_code', type: 'string', required: false, desc: 'Encrypted teammate share code (sc_...) to resume a shared chat or project.' },
      { name: 'max_turns', type: 'number', required: false, desc: 'Optional cap on recent messages returned (0 returns all).' },
      { name: 'max_tokens', type: 'number', required: false, desc: 'Optional approximate token budget; trims oldest turns first.' },
      { name: 'include_artifacts', type: 'boolean', required: false, desc: 'Include pinned artifacts (default true).' },
      { name: 'include_patch', type: 'boolean', required: false, desc: 'Include Mode B workspace patch metadata/diff & Safe Resume Protocol (default true).' },
      { name: 'consume', type: 'boolean', required: false, desc: 'Deletes the slot immediately after retrieval when true.' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tools/call",
  "params": {
    "name": "continue_conversation",
    "arguments": {
      "target_ai": "gemini",
      "slot": "auth-flow",
      "include_patch": true,
      "consume": false
    }
  }
}`
  },
  {
    name: 'share_conversation',
    command: '"switchconvo share <slot>"',
    badge: 'Encrypted · Share',
    color: 'blue',
    description:
      'Generates an encrypted, expiring, burn-after-read share code (sc_...) bundling the slot and any attached Mode B workspace patch for a teammate or another account.',
    params: [
      { name: 'slot', type: 'string', required: false, desc: 'Slot name to share (defaults to "latest").' },
      { name: 'ttl_minutes', type: 'number', required: false, desc: 'Expiration in minutes (default 60, max 1440).' },
      { name: 'burn_after_read', type: 'boolean', required: false, desc: 'Destroy share after first use (1 context read + 1 patch read). Default true.' },
      { name: 'max_reads', type: 'number', required: false, desc: 'Max reads when burn_after_read is false (default 5, max 50).' },
      { name: 'include_patch', type: 'boolean', required: false, desc: 'Bundle the attached encrypted workspace patch (default true).' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tools/call",
  "params": {
    "name": "share_conversation",
    "arguments": {
      "slot": "auth-flow",
      "ttl_minutes": 60,
      "burn_after_read": true
    }
  }
}`
  },
  {
    name: 'revoke_share',
    command: '"switchconvo revoke <code>"',
    badge: 'Destructive',
    color: 'orange',
    description:
      'Immediately revokes and permanently deletes an active share code you created.',
    params: [
      { name: 'share_code', type: 'string', required: true, desc: 'Share code (sc_...) or share ID to invalidate.' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 6,
  "method": "tools/call",
  "params": {
    "name": "revoke_share",
    "arguments": { "share_code": "sc_9f3a12bc4d5e_..." }
  }
}`
  },
  {
    name: 'search_conversations',
    command: '"switchconvo search <query>"',
    badge: 'Read-Only',
    color: 'indigo',
    description:
      'Full-text and #tag search across your encrypted slots — inspect summaries, tags, and open questions without loading full transcripts into context.',
    params: [
      { name: 'query', type: 'string', required: false, desc: 'Keyword matched across titles, messages, artifacts, and state.' },
      { name: 'tag', type: 'string', required: false, desc: 'Filter slots by exact tag (e.g. "security").' },
      { name: 'team', type: 'string', required: false, desc: 'Optional shared team slug or ID to search inside a team vault.' },
      { name: 'limit', type: 'number', required: false, desc: 'Max slots returned (default 10, max 50).' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tools/call",
  "params": {
    "name": "search_conversations",
    "arguments": { "query": "ACCESS_TTL", "tag": "security" }
  }
}`
  },
  {
    name: 'list_grabbed_conversations',
    command: '"switchconvo list"',
    badge: 'Read-Only',
    color: 'green',
    description:
      'Lists all active or auto-synced conversation slots in your personal vault or a shared team vault, including revision counters, lastSyncedBy, and source lineage.',
    params: [
      { name: 'team', type: 'string', required: false, desc: 'Optional shared team slug or ID (e.g. "backend") to list teammates’ synced slots.' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 6,
  "method": "tools/call",
  "params": {
    "name": "list_grabbed_conversations",
    "arguments": { "team": "backend" }
  }
}`
  },
  {
    name: 'drop_conversation',
    command: '"switchconvo drop <slot>"',
    badge: 'Destructive',
    color: 'orange',
    description:
      'Permanently deletes a specific grabbed conversation slot or wipes every active slot in your vault by passing "all".',
    params: [
      { name: 'slot', type: 'string', required: false, desc: 'Slot name to delete, or "all" to purge all slots. Defaults to "latest".' },
      { name: 'team', type: 'string', required: false, desc: 'Optional shared team slug or ID.' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/call",
  "params": {
    "name": "drop_conversation",
    "arguments": { "slot": "auth-flow" }
  }
}`
  },
  {
    name: 'create_team',
    command: 'create_team',
    badge: 'Team Vault',
    color: 'blue',
    description:
      'Creates an encrypted Shared Team Vault (team:<teamId>) and returns an invite code (sct_...) so teammates can auto-sync on file save and continue each other’s work without manual grab or share.',
    params: [
      { name: 'name', type: 'string', required: false, desc: 'Human-readable team name (e.g. "Backend Team").' },
      { name: 'slug', type: 'string', required: false, desc: 'Short URL-safe team slug (e.g. "backend").' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 8,
  "method": "tools/call",
  "params": {
    "name": "create_team",
    "arguments": { "name": "Backend Team", "slug": "backend" }
  }
}`
  },
  {
    name: 'join_team',
    command: 'join_team',
    badge: 'Team Vault',
    color: 'teal',
    description:
      'Joins a Shared Team Vault using an invite code (sct_...) so you can list and continue teammates’ auto-synced work directly.',
    params: [
      { name: 'invite_code', type: 'string', required: true, desc: 'Team invite code returned by create_team (sct_...).' }
    ],
    example: `{
  "jsonrpc": "2.0",
  "id": 9,
  "method": "tools/call",
  "params": {
    "name": "join_team",
    "arguments": { "invite_code": "sct_a1b2c3d4e5f6..." }
  }
}`
  },
  {
    name: 'list_teams',
    command: 'list_teams',
    badge: 'Read-Only',
    color: 'green',
    description:
      'Lists all Shared Team Vaults you belong to along with member counts, roles, and (for owners) invite codes.',
    params: [],
    example: `{
  "jsonrpc": "2.0",
  "id": 10,
  "method": "tools/call",
  "params": {
    "name": "list_teams",
    "arguments": {}
  }
}`
  }
];

export const OAUTH_ENDPOINTS = [
  { method: 'POST/GET/DEL', path: '/mcp', spec: 'Streamable HTTP', desc: 'Streamable HTTP JSON-RPC 2.0 endpoint, batching, Mcp-Session-Id, SSE stream & termination.' },
  { method: 'GET', path: '/.well-known/oauth-protected-resource', spec: 'RFC 9728', desc: 'Protected resource metadata advertised via 401 WWW-Authenticate header.' },
  { method: 'GET', path: '/.well-known/oauth-authorization-server', spec: 'RFC 8414', desc: 'OAuth 2.1 authorization server metadata (also aliased at openid-configuration).' },
  { method: 'POST', path: '/oauth/register', spec: 'RFC 7591', desc: 'Stateless HMAC-signed Dynamic Client Registration with strict redirect_uri validation.' },
  { method: 'GET/POST', path: '/oauth/authorize', spec: 'PKCE S256', desc: 'CSRF-hardened consent screen supporting Google SSO, GitHub SSO, and 30-day session reuse.' },
  { method: 'GET', path: '/oauth/login/{google|github}', spec: 'OAuth 2.0', desc: 'Upstream SSO login deriving per-email isolated vaults (acct_<sha256>).' },
  { method: 'POST', path: '/oauth/token', spec: 'OAuth 2.1', desc: 'Authorization code exchange (atomic replay guard) & rotating refresh tokens.' },
  { method: 'POST', path: '/oauth/revoke', spec: 'RFC 7009', desc: 'Cross-instance token revocation persisted in Redis.' },
  { method: 'POST', path: '/oauth/personal-token', spec: 'IDE / CLI', desc: 'Mints 90-day personal Bearer tokens for local IDE/CLI mcp_config.json.' },
  { method: 'POST', path: '/api/patches', spec: 'Mode B Patch', desc: 'Direct encrypted git diff upload (raw text/x-diff or JSON) bypassing LLM context limits.' },
  { method: 'GET/DEL', path: '/api/patches/{patchId}', spec: 'Mode B Patch', desc: 'Per-user isolated patch download (?format=raw for git apply piping) or deletion.' },
  { method: 'GET', path: '/api/shares/{code}/patch', spec: 'Team Share', desc: 'Authenticated download of a shared encrypted patch with burn-after-read tracking.' },
  { method: 'POST', path: '/api/sync', spec: 'File-Save Sync', desc: 'Auto-syncs debounced workspace diffs on file save into a personal or shared team vault with SHA-256 dedupe.' },
  { method: 'POST/GET', path: '/api/teams', spec: 'Team Vault', desc: 'Create an encrypted Shared Team Vault or list teams you belong to.' },
  { method: 'POST', path: '/api/teams/join', spec: 'Team Vault', desc: 'Join a Shared Team Vault using an invite_code (sct_...).' },
  { method: 'GET', path: '/api/teams/{team}/slots', spec: 'Team Vault', desc: 'List active & auto-synced slots in a team vault (member-only 403 guard).' },
  { method: 'GET', path: '/api/teams/{team}/patches/{patchId}', spec: 'Team Vault', desc: 'Download a Mode B encrypted patch from a team vault (?format=raw supported).' },
  { method: 'GET', path: '/api/health', spec: 'Diagnostics', desc: 'Live JSON health report covering auth mode, storage backend, encryption, and warnings.' }
];

export const ENV_VARS = [
  { name: 'SWITCHCONVO_AUTH_SECRET', defaultVal: 'random / boot', required: true, purpose: 'Master secret for HMAC-SHA256 stateless OAuth tokens & HKDF-SHA256 AES-256-GCM encryption at rest.' },
  { name: 'SWITCHCONVO_PIN', defaultVal: '(empty)', required: false, purpose: 'Personal passcode protecting /oauth/authorize PIN login and /oauth/personal-token.' },
  { name: 'UPSTASH_REDIS_REST_URL', defaultVal: 'KV_REST_API_URL', required: true, purpose: 'Upstash Redis / Vercel KV REST endpoint for cross-instance serverless persistence.' },
  { name: 'UPSTASH_REDIS_REST_TOKEN', defaultVal: 'KV_REST_API_TOKEN', required: true, purpose: 'Upstash Redis / Vercel KV REST bearer token.' },
  { name: 'GOOGLE_CLIENT_ID / SECRET', defaultVal: '(optional)', required: false, purpose: 'Enables Continue with Google OAuth 2.0 SSO on /oauth/authorize.' },
  { name: 'GITHUB_CLIENT_ID / SECRET', defaultVal: '(optional)', required: false, purpose: 'Enables Continue with GitHub OAuth 2.0 SSO on /oauth/authorize.' },
  { name: 'SWITCHCONVO_ALLOWED_EMAILS', defaultVal: '(optional)', required: false, purpose: 'Comma-separated verified email allowlist for private single-user or team vaults.' },
  { name: 'SWITCHCONVO_ACCESS_TOKEN', defaultVal: '(optional)', required: false, purpose: 'Static Bearer token; also activates /mcp/<token> shortcut URLs.' },
  { name: 'PORT', defaultVal: '3847', required: false, purpose: 'Local Node.js / Docker HTTP listening port.' }
];

export const ARCHITECTURE_LAYERS = [
  {
    id: 'clients',
    step: '01',
    title: 'Universal MCP Clients',
    subtitle: 'IDEs · CLI · Web Apps · AI Chats',
    badge: 'Streamable HTTP',
    accent: '#2563EB',
    summary:
      'Works across IDEs (Antigravity, Cursor), CLI tools (Claude Code, OpenCode), web apps, and AI chats (Claude, Gemini, ChatGPT) over standard Streamable HTTP.',
    specs: [
      { label: 'Transport', value: 'Streamable HTTP (JSON-RPC 2.0)' },
      { label: 'Streaming', value: 'POST · SSE GET · DELETE' },
      { label: 'Primitives', value: '10 Tools · 6 Prompts · switchconvo:// Resources' }
    ]
  },
  {
    id: 'edge',
    step: '02',
    title: 'Zero-Dep Cloud Run Edge',
    subtitle: 'Node 20 Alpine · server/server.js',
    badge: '0 npm Deps',
    accent: '#5856D6',
    summary:
      'Native Node.js HTTP server containerized on Google Cloud Run (with Vercel serverless fallback). Scales to zero when idle to stay within personal free-tier limits.',
    specs: [
      { label: 'Runtime', value: 'Native http · crypto · fs (0 backend deps)' },
      { label: 'Hardening', value: 'Sliding-Window Rate Limit · Strict CSP · 2 MB cap' },
      { label: 'Free Tier', value: '2M Cloud Run reqs/mo · Scales to zero' }
    ]
  },
  {
    id: 'auth',
    step: '03',
    title: 'Multi-User OAuth 2.1 + SSO',
    subtitle: 'RFC 9728 · 8414 · 7591 · 7009',
    badge: 'OAuth 2.1 SSO',
    accent: '#D97757',
    summary:
      'Stateless HMAC Dynamic Client Registration, PKCE S256, Google & GitHub OAuth 2.0 SSO, 30-day browser SSO cookie, rotating refresh tokens, and 90-day CLI tokens.',
    specs: [
      { label: 'Identity', value: 'Verified Email → acct_<sha256(email)>' },
      { label: 'Tokens', value: '30d Access · 180d Rotating Refresh · 90d CLI PAT' },
      { label: 'Protection', value: 'PKCE S256 · CSRF Token · Redirect URI Allowlist' }
    ]
  },
  {
    id: 'vault',
    step: '04',
    title: 'Encrypted Per-User & Team Vaults',
    subtitle: 'HKDF-SHA256 · AES-256-GCM · Upstash Redis',
    badge: 'Isolated at Rest',
    accent: '#1E7E34',
    summary:
      'Every user and shared team vault is encrypted at rest with a unique HKDF-derived 256-bit key, persisted in Upstash Redis with strict membership enforcement and atomic replay guards.',
    specs: [
      { label: 'Cipher', value: 'AES-256-GCM (96-bit IV + 128-bit Auth Tag)' },
      { label: 'Storage', value: 'Upstash Redis REST (500k cmds/mo free)' },
      { label: 'Quotas', value: '50 Slots / User · Auto-TTL 5m to 7d' }
    ]
  }
];

export const QUICK_CONNECT_CLIENTS = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    brand: 'Claude Code',
    badge: 'CLI · OAuth 2.1',
    snippet: `claude mcp add --transport http switchconvo ${ENDPOINT_URL}`
  },
  {
    id: 'antigravity',
    label: 'Antigravity',
    brand: 'Antigravity',
    badge: 'mcp_config.json',
    snippet: `{
  "mcpServers": {
    "switchconvo": { "url": "${ENDPOINT_URL}" }
  }
}`
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    brand: 'OpenCode',
    badge: 'opencode.json',
    snippet: `{
  "mcp": {
    "switchconvo": { "type": "remote", "url": "${ENDPOINT_URL}", "enabled": true }
  }
}`
  },
  {
    id: 'cursor-web',
    label: 'Cursor · Web',
    brand: 'Cursor',
    badge: 'IDE & Mobile Connector',
    snippet: ENDPOINT_URL
  }
];
