const Core = require('../shared/handoff-core');
const { escapeHtml } = require('./auth');

const BASE_STYLES = `
  :root { --bg:#0b0f17; --card:#131a26; --border:#243147; --text:#eef2f8; --muted:#94a3b8; --accent:#4e8cff; --danger:#ef4444; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.55; padding:24px 16px 48px; }
  .wrap { max-width:720px; margin:0 auto; }
  nav { display:flex; align-items:center; justify-content:space-between; margin-bottom:24px; padding-bottom:14px; border-bottom:1px solid #1e293b; flex-wrap:wrap; gap:10px; }
  .brand { font-weight:700; font-size:18px; color:var(--text); text-decoration:none; letter-spacing:-0.01em; }
  .brand span { background:linear-gradient(135deg,#d97757,#4e8cff); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
  .nav-links { display:flex; gap:14px; font-size:13px; }
  .nav-links a { color:var(--muted); text-decoration:none; }
  .nav-links a:hover { color:var(--text); }
  .hero { margin-bottom:20px; }
  .hero h1 { margin:0 0 6px; font-size:26px; letter-spacing:-0.02em; }
  .hero p { margin:0; color:var(--muted); font-size:15px; }
  .card { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:18px 20px; margin-bottom:16px; }
  .card h2 { margin:0 0 10px; font-size:16px; }
  .card h3 { margin:14px 0 6px; font-size:14px; color:#cbd5e1; }
  code { background:#0a0f18; border:1px solid #26344b; padding:3px 7px; border-radius:6px; font-size:13px; color:#93c5fd; word-break:break-all; }
  .pill { display:inline-block; font-size:12px; padding:3px 10px; border-radius:999px; background:rgba(34,197,94,.16); color:#86efac; border:1px solid rgba(34,197,94,.35); margin-right:6px; }
  .pill-blue { background:rgba(78,140,255,.16); color:#93c5fd; border-color:rgba(78,140,255,.35); }
  .url-row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin:10px 0; }
  .btn { display:inline-block; border:0; border-radius:9px; padding:9px 14px; font-size:13px; font-weight:600; cursor:pointer; text-decoration:none; background:linear-gradient(135deg,#d97757,#4e8cff); color:#fff; }
  .btn-secondary { background:#1e293b; color:#e2e8f0; border:1px solid #334155; }
  .btn-google { background:#fff; color:#111827; }
  .btn-danger { background:rgba(239,68,68,.18); color:#fca5a5; border:1px solid rgba(239,68,68,.4); }
  .notice { background:rgba(34,197,94,.14); border:1px solid rgba(34,197,94,.35); color:#86efac; padding:10px 14px; border-radius:10px; font-size:13px; margin-bottom:14px; }
  .cmd-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:10px; margin-top:10px; }
  .cmd-box { background:#0a0f18; border:1px solid #1e293b; border-radius:10px; padding:12px; }
  .cmd-box strong { display:block; color:#93c5fd; font-size:14px; margin-bottom:4px; }
  .cmd-box span { font-size:12px; color:var(--muted); }
  ol, ul { margin:8px 0 0; padding-left:20px; color:#cbd5e1; font-size:14px; }
  li { margin-bottom:6px; }
  .slot-row { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 0; border-bottom:1px solid #1e293b; flex-wrap:wrap; }
  .slot-row:last-child { border-bottom:0; }
  .slot-meta { font-size:12px; color:var(--muted); }
  .actions { display:flex; gap:10px; flex-wrap:wrap; margin-top:12px; }
  footer { margin-top:28px; font-size:12px; color:#64748b; text-align:center; }
  footer a { color:#94a3b8; }
`;

function layout(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>${BASE_STYLES}</style>
</head>
<body>
  <main class="wrap">
    <nav>
      <a class="brand" href="/"><span>switchconvo</span></a>
      <div class="nav-links">
        <a href="/">Setup</a>
        <a href="/account">Account &amp; Data</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>switchconvo · Conversation-only handoff · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></footer>
  </main>
</body>
</html>`;
}

function renderLandingPage({ baseUrl, authMode, maxUsers, ttlHours }) {
  const mcpUrl = `${baseUrl}/mcp`;
  const capBadge = maxUsers > 0 ? `<span class="pill pill-blue">Early Access · ${maxUsers} seats</span>` : '';

  return layout(
    'switchconvo — Instant Conversation Handoff for Gemini, Antigravity & Claude',
    `
    <div class="hero">
      <h1>Move any chat between Gemini, Antigravity &amp; Claude in 2 seconds</h1>
      <p>Works natively across Gemini (Web, Mobile &amp; CLI), Antigravity, and Claude — no browser extension, no unrelated memory.</p>
    </div>

    <section class="card">
      <h2>1. Connect switchconvo</h2>
      <p><span class="pill">Online · ${escapeHtml(authMode)}</span>${capBadge}</p>
      <div class="url-row">
        <code id="mcp-url">${escapeHtml(mcpUrl)}</code>
      </div>
      <ol>
        <li><strong>Gemini (Web / Mobile):</strong> Open <em>Customization → Connected Services → Add custom MCP connector</em>, paste the URL above, and sign in with Google.</li>
        <li><strong>Antigravity &amp; Gemini CLI:</strong> Add <code>${escapeHtml(mcpUrl)}</code> to <code>mcp_config.json</code> or install via <code>agy plugin install</code> / <code>gemini extensions install</code>.</li>
        <li><strong>Claude (Web / Desktop / Mobile):</strong> Open <em>Settings → Connectors → Add custom connector</em>, paste the same URL, and sign in with the same Google account.</li>
      </ol>
    </section>

    <section class="card">
      <h2>2. Short Commands</h2>
      <div class="cmd-grid">
        <div class="cmd-box">
          <strong>convo grab this</strong>
          <span>Saves only the current chat (encrypted, auto-deletes in ${escapeHtml(String(ttlHours))}h).</span>
        </div>
        <div class="cmd-box">
          <strong>convo continue this</strong>
          <span>Picks up that exact chat in the other AI with zero unrelated memory.</span>
        </div>
        <div class="cmd-box">
          <strong>convo list</strong>
          <span>Shows your active saved slots and remaining time.</span>
        </div>
        <div class="cmd-box">
          <strong>convo drop</strong>
          <span>Deletes a saved slot (or say <code>convo drop all</code>).</span>
        </div>
      </div>
    </section>

    <section class="card">
      <h2>Privacy by Design</h2>
      <ul>
        <li><strong>Encrypted at rest:</strong> Every saved conversation is encrypted with a per-user AES-256-GCM key.</li>
        <li><strong>Short-lived:</strong> Conversations automatically expire after ${escapeHtml(String(ttlHours))} hours.</li>
        <li><strong>Full control:</strong> Manage slots, revoke AI connectors, or delete your account anytime in <a href="/account" style="color:#93c5fd;">Account &amp; Data</a>.</li>
      </ul>
    </section>
    `
  );
}

function renderAccountPage({ userId, slots, googleSignInUrl, isGoogleAuth, notice }) {
  if (!userId) {
    return layout(
      'Account & Data — switchconvo',
      `
      <div class="hero">
        <h1>Account &amp; Data Control</h1>
        <p>View your active handoff slots, wipe saved chats, or revoke connected AI apps.</p>
      </div>
      ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ''}
      <section class="card">
        <h2>Sign in to manage your account</h2>
        ${
          isGoogleAuth
            ? `<p style="color:#94a3b8;font-size:14px;">Sign in with the same Google account you used to connect Claude and Gemini.</p>
               <a class="btn btn-google" href="${escapeHtml(googleSignInUrl)}">Continue with Google</a>`
            : `<p style="color:#94a3b8;font-size:14px;">This instance is running in local/self-hosted mode without Google OAuth configured. Configure <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to enable multi-user web login.</p>`
        }
      </section>
      `
    );
  }

  const now = Date.now();
  const slotRows =
    slots.length === 0
      ? '<p style="color:#94a3b8;font-size:14px;margin:0;">No active conversation slots saved right now.</p>'
      : slots
          .map((s) => {
            const label = Core.getPlatformMeta(s.sourcePlatform).label;
            const age = s.updatedAtMs ? Core.formatRelativeAge(s.updatedAtMs, now) : '';
            const ttl = s.expiresAtMs && s.expiresAtMs > now ? Core.formatDuration(s.expiresAtMs - now) : 'soon';
            return `<div class="slot-row">
              <div>
                <div><strong>${escapeHtml(s.slot)}</strong>${s.title ? ` — ${escapeHtml(s.title)}` : ''}</div>
                <div class="slot-meta">${escapeHtml(label)} · ${s.messageCount} msgs · ${escapeHtml(age)} · expires in ${escapeHtml(ttl)}</div>
              </div>
              <form method="POST" action="/account/drop" style="margin:0;">
                <input type="hidden" name="slot" value="${escapeHtml(s.slot)}" />
                <button class="btn btn-secondary" type="submit">Delete</button>
              </form>
            </div>`;
          })
          .join('');

  return layout(
    'Account & Data — switchconvo',
    `
    <div class="hero">
      <h1>Account &amp; Data Control</h1>
      <p>Signed in as anonymized ID <code>${escapeHtml(userId)}</code></p>
    </div>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ''}

    <section class="card">
      <h2>Active Saved Conversations (${slots.length})</h2>
      ${slotRows}
      ${
        slots.length > 0
          ? `<form method="POST" action="/account/drop" class="actions">
               <input type="hidden" name="slot" value="all" />
               <button class="btn btn-danger" type="submit">Wipe All Saved Chats</button>
             </form>`
          : ''
      }
    </section>

    <section class="card">
      <h2>Security &amp; Connected AI Apps</h2>
      <p style="color:#94a3b8;font-size:14px;margin-top:0;">Revoking tokens immediately disconnects Claude and Gemini until you sign in again.</p>
      <div class="actions">
        <form method="POST" action="/account/revoke" style="margin:0;">
          <button class="btn btn-secondary" type="submit">Revoke All AI Connectors</button>
        </form>
        <form method="POST" action="/account/delete" style="margin:0;">
          <button class="btn btn-danger" type="submit">Delete My Account &amp; Data</button>
        </form>
        <form method="POST" action="/account/logout" style="margin:0;">
          <button class="btn btn-secondary" type="submit">Sign Out</button>
        </form>
      </div>
    </section>
    `
  );
}

function renderPrivacyPage({ ttlHours }) {
  return layout(
    'Privacy Policy — switchconvo',
    `
    <div class="hero">
      <h1>Privacy Policy</h1>
      <p>Simple, transparent rules for how switchconvo handles your conversations.</p>
    </div>
    <section class="card">
      <h2>What we store</h2>
      <ul>
        <li><strong>Conversation handoff slots:</strong> Only the specific thread you explicitly save with <code>convo grab this</code>.</li>
        <li><strong>Anonymized user ID:</strong> We derive a one-way SHA-256 hash of your Google subject ID to isolate your slots. We do not store your email address or profile details in our database.</li>
      </ul>
      <h3>Encryption &amp; Retention</h3>
      <ul>
        <li>Every conversation slot is encrypted at rest using <strong>AES-256-GCM</strong> with a per-user derived key.</li>
        <li>Slots automatically expire and are permanently deleted after <strong>${escapeHtml(String(ttlHours))} hours</strong>.</li>
        <li>We <strong>never</strong> sell your data, share it with third parties, or use it to train AI models.</li>
      </ul>
      <h3>Your Controls</h3>
      <ul>
        <li>Say <code>convo drop all</code> inside Claude or Gemini to wipe all saved slots immediately.</li>
        <li>Visit <a href="/account" style="color:#93c5fd;">/account</a> anytime to delete saved slots, revoke all OAuth tokens, or delete your account completely.</li>
      </ul>
    </section>
    `
  );
}

function renderTermsPage({ maxUsers }) {
  return layout(
    'Terms of Service — switchconvo',
    `
    <div class="hero">
      <h1>Terms of Service</h1>
      <p>Early Access terms for switchconvo.</p>
    </div>
    <section class="card">
      <ul>
        <li><strong>Service scope:</strong> switchconvo provides temporary, encrypted conversation handoff between AI assistants via the Model Context Protocol (MCP).</li>
        <li><strong>Early Access limits:</strong> Capacity is currently capped at ${escapeHtml(String(maxUsers || 500))} users, up to 10 active slots per user (256 KB max per slot), with automatic expiry.</li>
        <li><strong>Acceptable use:</strong> Do not abuse rate limits, attempt unauthorized access, or use the service for illegal activity.</li>
        <li><strong>Disclaimer:</strong> The service is provided "as is" without warranty. switchconvo is an independent tool and is not affiliated with Anthropic or Google.</li>
      </ul>
    </section>
    `
  );
}

function renderBetaFullPage({ maxUsers }) {
  return layout(
    'Early Access Full — switchconvo',
    `
    <section class="card">
      <h2>Early Access is Currently Full (${escapeHtml(String(maxUsers))}/${escapeHtml(String(maxUsers))})</h2>
      <p style="color:#94a3b8;font-size:14px;">Thanks for your interest in <strong>switchconvo</strong>! All ${escapeHtml(String(maxUsers))} early-access seats are currently taken so we can keep the service fast and reliable.</p>
      <p style="color:#94a3b8;font-size:14px;margin-bottom:0;">Existing users can continue using Claude &amp; Gemini normally. Please check back soon as new seats open up.</p>
    </section>
    `
  );
}

module.exports = {
  renderLandingPage,
  renderAccountPage,
  renderPrivacyPage,
  renderTermsPage,
  renderBetaFullPage
};
