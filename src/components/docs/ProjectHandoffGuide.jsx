import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Laptop,
  Lock,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UploadCloud,
  Users
} from 'lucide-react';
import GridContainer from '../GridContainer';
import CodeBlock from '../CodeBlock';
import CopyButton from '../CopyButton';
import { BASE_URL } from '../../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.08 };

const MODES = [
  {
    id: 'mode-a',
    label: 'Mode A · Same Machine',
    badge: 'IDE ↔ CLI',
    icon: Laptop,
    headline: 'Switch between Cursor, Claude Code, Antigravity & OpenCode on one laptop.',
    summary:
      'Both tools already see your local filesystem — zero file upload needed. SwitchConvo transfers the Workspace Context Envelope (git branch, HEAD commit, touched files, task checklist, failing test output, and chat decisions) so the target agent resumes immediately without re-scanning your repo.',
    steps: [
      {
        num: '01',
        title: 'Grab Project Context in Source IDE/CLI',
        desc: 'Say "switchconvo grab project auth-fix" (or invoke MCP prompt /grab-project). The agent captures git branch, HEAD SHA, modified files, task checklist, and last error.'
      },
      {
        num: '02',
        title: 'Open Target IDE or CLI',
        desc: 'Switch to Claude Code, Cursor, Antigravity, or OpenCode in the same repo folder — signed into the same SwitchConvo email.'
      },
      {
        num: '03',
        title: 'Auto-Detect & Resume Instantly',
        desc: 'Say "switchconvo continue project auth-fix". The Safe Resume Protocol detects your local working tree already has the edits, skips patching, and resumes coding immediately.'
      }
    ],
    promptCommand: 'switchconvo grab project auth-fix',
    resumeCommand: 'switchconvo continue project auth-fix',
    snippetTitle: 'What Travels in the Workspace Context Envelope',
    snippetLang: 'json',
    snippet: `{
  "workspace": {
    "repo": {
      "remote_url": "https://github.com/acme/app.git",
      "branch": "feat/auth-pkce",
      "base_commit": "deadbeef1234",
      "workspace_name": "app"
    },
    "touched_files": [
      { "path": "server/auth.js", "status": "modified", "summary": "Added S256 PKCE verify" }
    ],
    "task_plan": {
      "done": ["Add PKCE helper"],
      "in_progress": ["Fix refresh rotation test"],
      "next": ["Run full test suite"]
    },
    "diagnostics": {
      "last_command": "npm test",
      "exit_code": 1,
      "error_summary": "AssertionError in tests/auth.test.js:84"
    }
  }
}`
  },
  {
    id: 'mode-b',
    label: 'Mode B · Cross-Machine Patch',
    badge: 'Laptop A → Laptop B',
    icon: UploadCloud,
    headline: 'Continue uncommitted work on another machine without messy WIP git commits.',
    summary:
      'Large git diffs get truncated or corrupted if passed through LLM tool JSON. Mode B uses Two-Tier Transport: your diff pipes directly to POST /api/patches (gzipped + AES-256-GCM encrypted), returning a patch_id attached to your MCP slot for 100% byte-accurate git apply.',
    steps: [
      {
        num: '01',
        title: 'Pipe git diff to Encrypted Patch Vault',
        desc: 'Pipe your uncommitted diff straight to POST /api/patches (raw text/x-diff). Sensitive files (.env, *.pem, *.key) are stripped and API keys/JWTs are automatically redacted.'
      },
      {
        num: '02',
        title: 'Attach patch_id to Your Grabbed Slot',
        desc: 'Tell your IDE/CLI: "switchconvo grab project auth-fix with patch_id patch_xxx". SwitchConvo verifies ownership and binds the encrypted patch SHA-256 to the slot.'
      },
      {
        num: '03',
        title: 'Dry-Run & Apply Safely on Machine B',
        desc: 'On Laptop B, say "switchconvo continue project auth-fix". The agent checks git HEAD, downloads the raw diff via GET /api/patches/:id?format=raw, runs git apply --check, confirms with you, and applies.'
      }
    ],
    promptCommand: 'switchconvo grab project auth-fix',
    resumeCommand: 'switchconvo continue project auth-fix',
    snippetTitle: 'Direct Patch Upload & Safe Apply (Bypasses LLM Context)',
    snippetLang: 'bash',
    snippet: `# Machine A: Pipe uncommitted git diff directly to SwitchConvo encrypted patch vault
git diff | curl -X POST "${BASE_URL}/api/patches?branch=$(git rev-parse --abbrev-ref HEAD)&base_commit=$(git rev-parse HEAD)" \\
  -H "Authorization: Bearer $SWITCHCONVO_TOKEN" \\
  -H "Content-Type: text/x-diff" \\
  --data-binary @-
# -> Returns { "patch_id": "patch_...", "sha256": "...", "skipped_sensitive_files": [".env"] }

# Machine B: Dry-run check, then apply byte-accurate patch
curl -H "Authorization: Bearer $SWITCHCONVO_TOKEN" \\
  "${BASE_URL}/api/patches/patch_xxx?format=raw" | git apply --check`
  },
  {
    id: 'team-share',
    label: 'Team Share · Multiplayer',
    badge: 'Burn-After-Read',
    icon: Users,
    headline: 'Hand off both your uncommitted code diff and your AI reasoning to a teammate.',
    summary:
      'Generate a short-lived, burn-after-read share code (sc_...) encrypted with its own independent key — your master vault key is never exposed. Your teammate runs one command in their own IDE/CLI to inherit the full context and apply your patch cleanly.',
    steps: [
      {
        num: '01',
        title: 'Create a Burn-After-Read Share Code',
        desc: 'In your IDE or AI chat, say "switchconvo share auth-fix". SwitchConvo bundles the slot + attached encrypted patch into an expiring one-time code (default 60 min, 1 use).'
      },
      {
        num: '02',
        title: 'Send the Code to Your Teammate',
        desc: 'Paste the single command in Slack or Teams: switchconvo continue share:sc_9f3a12bc4d5e_...'
      },
      {
        num: '03',
        title: 'Teammate Resumes & Share Auto-Burns',
        desc: 'Your teammate’s IDE loads the context once and downloads the patch once via GET /api/shares/<code>/patch. Both reads complete → the share is permanently deleted from Redis. Need to cancel early? Run "switchconvo revoke <code>".'
      }
    ],
    promptCommand: 'switchconvo share auth-fix',
    resumeCommand: 'switchconvo continue share:sc_9f3a12bc4d5e_...',
    snippetTitle: 'Teammate Handoff Flow (Chat + Optional Patch Pipe)',
    snippetLang: 'bash',
    snippet: `# 1. Developer A (in Cursor / Claude Code / Antigravity):
"switchconvo share auth-fix"
# -> Share Code: sc_9f3a12bc4d5e_a1b2c3d4e5f6... (burn-after-read, 60m TTL)

# 2. Developer B (in their own IDE / CLI):
"switchconvo continue share:sc_9f3a12bc4d5e_a1b2c3d4e5f6..."

# 3. Optional direct patch fetch for Developer B:
curl -H "Authorization: Bearer $TEAMMATE_TOKEN" \\
  "${BASE_URL}/api/shares/sc_9f3a12bc4d5e_a1b2c3d4e5f6.../patch?format=raw" | git apply --check`
  },
  {
    id: 'team-autosync',
    label: 'Team Auto-Sync · On Save',
    badge: 'Zero Manual Grab',
    icon: Terminal,
    headline: 'Sync uncommitted changes on every file save so teammates continue without grab or share.',
    summary:
      'Create an encrypted Shared Team Vault once, then run the zero-dependency file-save watcher (npm run sync). Every Ctrl+S debounces, redacts secrets/.env, deduplicates via SHA-256, and checkpoints your git diff directly into the team vault—so any teammate can resume immediately.',
    steps: [
      {
        num: '01',
        title: 'Create & Join a Shared Team Vault (Once)',
        desc: 'Run create_team (e.g. slug "backend") to get an invite code (sct_...). Teammates run join_team once—strict 403 isolation blocks non-members.'
      },
      {
        num: '02',
        title: 'Start the File-Save Auto-Sync Watcher',
        desc: 'Run npm run sync -- --url ... --token ... --team backend in your project folder (or --once for IDE Run-on-Save / Git hooks). Every file save syncs your branch, touched files, and diff automatically.'
      },
      {
        num: '03',
        title: 'Teammate Continues Anytime (No Grab Needed)',
        desc: 'Any teammate runs "switchconvo list team:backend" or "switchconvo continue team:backend" in Claude, Gemini, Cursor, or Antigravity to pick up your exact latest saved state.'
      }
    ],
    promptCommand: 'npm run sync -- --team backend --token $SWITCHCONVO_TOKEN',
    resumeCommand: 'switchconvo continue team:backend',
    snippetTitle: 'Zero-Grab File-Save Auto-Sync (Watcher + One-Shot Mode)',
    snippetLang: 'bash',
    snippet: `# 1. Start background file-save watcher in your git repo (zero npm deps):
npm run sync -- \\
  --url ${BASE_URL} \\
  --token "$SWITCHCONVO_TOKEN" \\
  --team backend

# 2. Or run one-shot sync from an IDE "Run on Save" hook:
node scripts/switchconvo-sync.js --once --url ${BASE_URL} --token "$SWITCHCONVO_TOKEN" --team backend

# 3. Teammate resumes directly in any AI / IDE (no manual grab or share code):
"switchconvo list team:backend"
"switchconvo continue team:backend"`
  }
];

const RESUME_BRANCHES = [
  {
    title: 'Mode A · Same Machine',
    badge: 'Skip Patch',
    color: 'text-[#1D4ED8] bg-[#1D4ED8]/10 border-[#1D4ED8]/20',
    desc: 'Local working tree already contains the uncommitted changes. Agent skips git apply and resumes coding immediately.'
  },
  {
    title: 'Mode B · Clean Repo on Base Commit',
    badge: 'Dry-Run → Confirm → Apply',
    color: 'text-[#1D4ED8] bg-[#1D4ED8]/10 border-[#1D4ED8]/20',
    desc: 'Agent fetches the encrypted patch, runs git apply --check, shows you the file summary, and applies only after confirmation.'
  },
  {
    title: 'Drift Guard · Different Commit / Dirty Tree',
    badge: 'Never Overwrites',
    color: 'text-[#1D4ED8] bg-[#1D4ED8]/10 border-[#1D4ED8]/20',
    desc: 'HEAD differs or unrelated edits exist. Agent refuses to overwrite and suggests git checkout -b switchconvo/<slot> <baseCommit>.'
  }
];

const BLOCKED_PATHS = [
  '.env',
  '.env.*',
  '*.pem',
  '*.key',
  'id_rsa / id_ed25519',
  'credentials.json',
  '.npmrc / .netrc',
  'node_modules/'
];

const REDACTED_SECRETS = [
  'OpenAI (sk-proj-...)',
  'Anthropic (sk-ant-...)',
  'GitHub (ghp_ / github_pat_)',
  'Google (AIza...)',
  'AWS (AKIA...)',
  'Stripe (sk_live_...)',
  'JWTs (eyJ...)',
  'Bearer Tokens & PEM Blocks'
];

export default function ProjectHandoffGuide() {
  const [activeModeId, setActiveModeId] = useState(MODES[0].id);
  const current = MODES.find((m) => m.id === activeModeId) || MODES[0];

  return (
    <section
      id="project-handoff"
      className="scroll-mt-32 border-b border-slate-200/90 bg-[#F8FAFC] py-16 lg:py-20"
    >
      <GridContainer>
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.45, ease: EASE }}
          className="mb-8 space-y-2.5 max-w-3xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
            <GitBranch className="h-3.5 w-3.5" />
            <span>IDE &amp; CLI Project Handoff</span>
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
            Continue project work on another IDE, CLI, or teammate&apos;s machine.
          </h2>
          <p className="text-base text-[#475569] leading-relaxed">
            Move seamlessly between Cursor, Claude Code, Antigravity, and OpenCode — transferring
            not just chat history, but live git context, encrypted diffs, and burn-after-read
            teammate shares.
          </p>
        </motion.div>

        {/* Interactive 3-Mode Tabbed Flow */}
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          {/* Tab Bar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/90 bg-[#F8FAFC] p-3 sm:p-4">
            {MODES.map((mode) => {
              const Icon = mode.icon;
              const isActive = mode.id === activeModeId;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setActiveModeId(mode.id)}
                  className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-[#475569] hover:bg-slate-100/80 hover:text-[#0F172A]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="project-handoff-tab"
                      transition={SPRING}
                      className="absolute inset-0 rounded-xl bg-[#0F172A]"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-3.5 w-3.5 ${isActive ? 'text-[#60A5FA]' : 'text-[#64748B]'}`}
                  />
                  <span className="relative z-10">{mode.label}</span>
                  <span
                    className={`relative z-10 hidden sm:inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                      isActive ? 'bg-white/15 text-white/90' : 'bg-slate-100 text-[#64748B]'
                    }`}
                  >
                    {mode.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Mode Content */}
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="p-5 sm:p-7 space-y-6"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-2">
                <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                  {current.headline}
                </h3>
                <p className="text-sm leading-relaxed text-[#475569]">{current.summary}</p>
              </div>

              {/* Quick Copyable Commands */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-3.5 space-y-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Quick Chat Commands
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5">
                  <code className="truncate font-mono text-xs text-[#0F172A]">
                    {current.promptCommand}
                  </code>
                  <CopyButton
                    text={current.promptCommand}
                    label="Copy"
                    copiedLabel="Copied"
                    className="py-0.5 px-2 text-[10px] shrink-0"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5">
                  <code className="truncate font-mono text-xs text-[#1D4ED8]">
                    {current.resumeCommand}
                  </code>
                  <CopyButton
                    text={current.resumeCommand}
                    label="Copy"
                    copiedLabel="Copied"
                    className="py-0.5 px-2 text-[10px] shrink-0"
                  />
                </div>
              </div>
            </div>

            {/* 3-Step Visual Flow */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {current.steps.map((step, idx) => (
                <div
                  key={step.num}
                  className="relative rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0F172A] font-mono text-[11px] font-semibold text-white">
                      {step.num}
                    </span>
                    <h4 className="text-sm font-semibold text-[#0F172A]">{step.title}</h4>
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569]">{step.desc}</p>
                  {idx < current.steps.length - 1 && (
                    <ArrowRight className="hidden md:block absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 h-4 w-4 rounded-full bg-white text-[#94A3B8]" />
                  )}
                </div>
              ))}
            </div>

            {/* Code / Payload Example */}
            <CodeBlock
              title={current.snippetTitle}
              language={current.snippetLang}
              code={current.snippet}
            />
          </motion.div>
        </div>

        {/* Safe Resume Protocol + Secret Redaction Firewall */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Safe Resume Protocol */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[#1D4ED8]" />
                <h3 className="text-base font-semibold text-[#0F172A]">
                  Safe Resume Protocol (Auto-Detected on Continue)
                </h3>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#475569]">
                Zero blind overwrites
              </span>
            </div>

            <div className="space-y-3">
              {RESUME_BRANCHES.map((branch) => (
                <div
                  key={branch.title}
                  className="rounded-xl border border-black/[0.07] bg-[#F8FAFC] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">{branch.title}</span>
                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium ${branch.color}`}
                    >
                      {branch.badge}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569]">{branch.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Automatic Secret & Sensitive-File Firewall */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
              <h3 className="text-base font-semibold text-[#0F172A]">
                Zero-Leak Security Firewall
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-[#475569]">
              Runs automatically on every <code className="font-mono text-[#0F172A]">grab_conversation</code>{' '}
              and <code className="font-mono text-[#0F172A]">POST /api/patches</code> before
              AES-256-GCM encryption.
            </p>

            <div className="space-y-3">
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Stripped Sensitive Paths (.env.example allowed)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BLOCKED_PATHS.map((p) => (
                    <span
                      key={p}
                      className="rounded-md border border-[#1D4ED8]/20 bg-[#1D4ED8]/5 px-2 py-0.5 font-mono text-[10px] text-[#9A3412]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Auto-Redacted Secrets (&lt;REDACTED_*&gt;)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {REDACTED_SECRETS.map((s) => (
                    <span
                      key={s}
                      className="rounded-md border border-[#1D4ED8]/20 bg-[#1D4ED8]/5 px-2 py-0.5 font-mono text-[10px] text-[#0F172A]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-black/[0.07] bg-[#F8FAFC] p-3 text-[11px] text-[#475569]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                <span>
                  Team shares use independent per-share encryption keys and burn automatically after
                  1 context read + 1 patch download.
                </span>
              </div>
            </div>
          </div>
        </div>
      </GridContainer>
    </section>
  );
}
