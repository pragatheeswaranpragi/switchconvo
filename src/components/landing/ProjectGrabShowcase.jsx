import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  FolderGit2,
  GitBranch,
  Laptop,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle
} from 'lucide-react';
import GridContainer from '../GridContainer';
import CopyButton from '../CopyButton';

const EASE = [0.22, 1, 0.36, 1];
const VIEWPORT = { once: true, amount: 0.12 };

const PROJECT_PROBLEMS = [
  {
    id: 'mid-refactor-limit',
    badge: 'Mode A · Same Machine',
    title: 'Hit an IDE / CLI rate limit with 7 uncommitted files',
    shortDesc: 'Switch from Cursor or Claude Code to Antigravity without losing your task plan or failing test state.',
    before:
      'You are halfway through a multi-file refactor, 2 tests are failing, and your AI tool hits its usage cap. Opening another IDE means re-explaining which files you edited, why you chose this approach, and what command just failed.',
    after:
      'Run "switchconvo grab project". SwitchConvo captures your git branch, HEAD commit, touched files, task checklist, and failing test diagnostics. On the same laptop, your target IDE detects the local repo (Mode A), skips re-applying patches, and continues immediately.',
    commands: [
      { step: 'Source IDE / CLI', cmd: 'switchconvo grab project oauth-refactor' },
      { step: 'Target IDE / CLI', cmd: 'switchconvo continue oauth-refactor' }
    ],
    snapshot: {
      repo: 'acme/payments-api (branch: feat/oauth-pkce · HEAD: deadbeef)',
      files: ['server/auth.js (modified)', 'server/mcp-handler.js (modified)', 'tests/auth.test.js (modified)'],
      diagnostics: 'npm test → exit 1 (AssertionError: refresh token rotation)',
      resumeMode: 'Mode A detected (same local workspace) → Zero patch conflict, instant resume'
    }
  },
  {
    id: 'cross-machine-wip',
    badge: 'Mode B · Cross-Machine',
    title: 'Move uncommitted work from office desktop to home laptop',
    shortDesc: 'Transfer byte-accurate git diffs without pushing messy "WIP" commits or blowing up LLM token limits.',
    before:
      'You have half-finished changes at the office and need to continue on your laptop or remote devbox. Pushing broken WIP commits pollutes git history, and pasting a 400-line diff into chat wastes thousands of tokens and breaks indentation.',
    after:
      'Mode B pipes raw git diff directly to POST /api/patches—completely bypassing the LLM context window. On your second machine, the target IDE downloads the encrypted diff, runs "git apply --check" first (Safe Resume Protocol), and asks your confirmation before touching disk.',
    commands: [
      { step: 'Upload Raw Diff (Mode B)', cmd: 'git diff | curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: text/x-diff" https://switchconvo.cloud.run/api/patches' },
      { step: 'Target Laptop IDE', cmd: 'switchconvo continue oauth-refactor' }
    ],
    snapshot: {
      repo: 'acme/payments-api (branch: feat/oauth-pkce · patch_7k2m)',
      files: ['5 modified files · 14.2 KB encrypted diff', 'SHA-256 verified · Deflate -85%'],
      diagnostics: 'Safe Resume Protocol: git apply --check passed cleanly',
      resumeMode: 'Mode B dry-run verified → User confirmed → Applied cleanly on laptop'
    }
  },
  {
    id: 'secret-leak-guard',
    badge: 'Security · Firewall',
    title: 'Prevent accidental .env & API key leaks during handoffs',
    shortDesc: 'Automatic secret scrubbing and sensitive file stripping before anything leaves your machine.',
    before:
      'Copying terminal logs or git diffs by hand often leaks live Stripe/OpenAI/Anthropic keys, JWTs, or .env credentials into chat history or cloud paste tools.',
    after:
      'SwitchConvo’s built-in Secret Redaction Firewall strips .env, .env.production, *.pem, *.key, and node_modules hunks automatically (while preserving safe templates like .env.example) and replaces detected tokens with <REDACTED_...> placeholders before AES-256-GCM encryption.',
    commands: [
      { step: 'Grab With Firewall On (Default)', cmd: 'switchconvo grab project billing-fix' },
      { step: 'Audit Result', cmd: 'skipped_sensitive_files: [".env", "certs/server.key"] · redacted_count: 3' }
    ],
    snapshot: {
      repo: 'Secret Firewall Active (redact_secrets: true by default)',
      files: ['.env → STRIPPED', 'certs/private.key → STRIPPED', '.env.example → KEPT'],
      diagnostics: 'sk-ant-*** → <REDACTED_ANTHROPIC_KEY_1> · ghp_*** → <REDACTED_GITHUB_TOKEN_1>',
      resumeMode: 'Zero raw secrets stored in Redis or sent to target AI'
    }
  }
];

const WORKSPACE_FIELDS = [
  { label: 'Git Repo & Branch', desc: 'remote_url, branch, base_commit, root_path' },
  { label: 'Touched Files', desc: 'Modified, added, deleted & read file summaries' },
  { label: 'Task Plan Checklist', desc: 'done, in_progress, next steps & blockers' },
  { label: 'Terminal Diagnostics', desc: 'last_command, exit_code & failing error output' }
];

export default function ProjectGrabShowcase({ onNavigate }) {
  const [activeId, setActiveId] = useState(PROJECT_PROBLEMS[0].id);
  const problem = PROJECT_PROBLEMS.find((p) => p.id === activeId) || PROJECT_PROBLEMS[0];

  return (
    <section id="project-grab" className="py-20 lg:py-24 bg-white border-b border-slate-200/90">
      <GridContainer className="space-y-14">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
              <FolderGit2 className="h-3.5 w-3.5" />
              <span>Project Grab · IDE &amp; CLI</span>
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
              Hand off your entire coding workspace—not just the chat.
            </h2>
            <p className="text-base text-[#475569] leading-relaxed">
              Say{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm font-semibold text-[#0F172A]">
                switchconvo grab project
              </code>{' '}
              to snapshot your git state, touched files, task checklist, failing test diagnostics,
              and optional uncommitted patch—with built-in secret redaction and Safe Resume checks.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/docs', 'project-handoff')}
            className="inline-flex items-center gap-1.5 self-start lg:self-end rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-black/[0.22] px-4 py-2.5 text-xs font-semibold text-[#0F172A] transition-colors"
          >
            <span>Read Project Handoff Docs</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        {/* Mode A vs Mode B Architectural Comparison */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Mode A Card */}
          <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-6 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  <Laptop className="h-3.5 w-3.5" />
                  <span>Mode A · Same Machine</span>
                </span>
                <h3 className="text-xl font-semibold text-[#0F172A]">
                  Instant IDE-to-IDE &amp; CLI Switching
                </h3>
              </div>
              <span className="rounded-full bg-[#EFF6FF] border border-[#1D4ED8]/20 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#1D4ED8] shrink-0">
                Zero Disk Changes
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#475569]">
              Switching from <strong>Cursor → Antigravity</strong> or{' '}
              <strong>Claude Code → OpenCode</strong> on the same laptop? Your files are already on
              disk. SwitchConvo transfers the git context, touched file summaries, task plan, and
              diagnostics—and automatically skips patch application so nothing gets overwritten.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {WORKSPACE_FIELDS.map((f) => (
                <div
                  key={f.label}
                  className="rounded-xl border border-black/[0.07] bg-white px-3.5 py-2.5"
                >
                  <div className="text-xs font-semibold text-[#0F172A]">{f.label}</div>
                  <div className="font-mono text-[11px] text-[#64748B] mt-0.5">{f.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Mode B Card */}
          <div className="rounded-xl border border-black/[0.12] bg-[#0B0F19] bg-dark-grid p-6 sm:p-7 text-white dark-card-glow space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>Mode B · Cross-Machine Patch</span>
                </span>
                <h3 className="text-xl font-semibold text-white">
                  Direct Encrypted Patch API + Safe Resume
                </h3>
              </div>
              <span className="rounded-full bg-[#1D4ED8]/20 border border-[#1D4ED8]/35 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#93C5FD] shrink-0">
                Bypasses LLM Tokens
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              Moving to another laptop, remote VM, or teammate? Pipe{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-white">
                git diff
              </code>{' '}
              directly to <code className="font-mono text-xs text-[#93C5FD]">POST /api/patches</code>{' '}
              (up to 512 KB, AES-256-GCM encrypted). On resume, the target AI follows the{' '}
              <strong className="text-white">Safe Resume Protocol</strong>:
            </p>

            <div className="space-y-2 font-mono text-xs">
              <div className="flex items-center gap-2.5 rounded-lg bg-white/[0.05] border border-white/[0.08] px-3.5 py-2">
                <span className="text-[#93C5FD] font-semibold">1.</span>
                <span className="text-[#E2E8F0]">Verify local branch &amp; base commit match</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg bg-white/[0.05] border border-white/[0.08] px-3.5 py-2">
                <span className="text-[#93C5FD] font-semibold">2.</span>
                <span className="text-[#E2E8F0]">
                  Dry-run <code className="text-[#93C5FD]">git apply --check</code> (never blind-overwrites)
                </span>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg bg-white/[0.05] border border-white/[0.08] px-3.5 py-2">
                <span className="text-[#93C5FD] font-semibold">3.</span>
                <span className="text-[#E2E8F0]">Ask user confirmation before applying patch to disk</span>
              </div>
            </div>
          </div>
        </div>

        {/* Real-Life Problems Solved by Project Grab */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                Real-life engineering problems solved by Project Grab
              </h3>
              <p className="text-sm text-[#475569] mt-1">
                Select a real scenario to inspect the before/after workflow and exact workspace snapshot.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Scenario Tabs (4 cols) */}
            <div className="lg:col-span-4 space-y-2.5">
              {PROJECT_PROBLEMS.map((item) => {
                const active = item.id === problem.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={`w-full rounded-xl border p-4 text-left transition-all ${
                      active
                        ? 'bg-[#F8FAFC] border-[#1D4ED8]/35 shadow-[0_8px_24px_rgba(37,99,235,0.07)]'
                        : 'bg-white border-slate-200/90 hover:border-black/[0.16]'
                    }`}
                  >
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        active
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-slate-100 text-[#475569]'
                      }`}
                    >
                      {item.badge}
                    </span>
                    <div className="mt-2 text-sm font-semibold text-[#0F172A] leading-snug">
                      {item.title}
                    </div>
                    <div className="mt-1 text-xs text-[#64748B] leading-relaxed">
                      {item.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Scenario Detail Panel (8 cols) */}
            <div className="lg:col-span-8 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-6 sm:p-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={problem.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASE }}
                  className="space-y-6"
                >
                  {/* Before vs After */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
                        <XCircle className="h-4 w-4 text-[#94A3B8]" />
                        <span>The Real-Life Problem</span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#475569]">{problem.before}</p>
                    </div>
                    <div className="rounded-xl border border-[#1D4ED8]/25 bg-[#EFF6FF]/70 p-4 space-y-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
                        <CheckCircle2 className="h-4 w-4 text-[#1D4ED8]" />
                        <span>How Project Grab Solves It</span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#1E3A8A]">{problem.after}</p>
                    </div>
                  </div>

                  {/* Commands + Live Snapshot Preview */}
                  <div className="rounded-xl bg-[#0B0F19] border border-white/[0.10] p-5 text-white space-y-4">
                    <div className="space-y-2.5">
                      {problem.commands.map((c) => (
                        <div key={c.step} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#93C5FD]">
                              {c.step}
                            </span>
                            <CopyButton
                              text={c.cmd}
                              label="Copy"
                              copiedLabel="Copied"
                              variant="dark"
                              className="py-0.5 px-2 text-[10px]"
                            />
                          </div>
                          <div className="rounded-lg bg-black/60 border border-white/[0.08] px-3 py-2 font-mono text-xs text-[#F1F5F9] overflow-x-auto whitespace-nowrap">
                            <span className="text-[#64748B]">$ </span>
                            {c.cmd}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-white/[0.08] pt-3.5 space-y-2 font-mono text-xs">
                      <div className="flex items-center gap-2 text-[#E2E8F0]">
                        <FileCode2 className="h-3.5 w-3.5 text-[#60A5FA] shrink-0" />
                        <span>{problem.snapshot.repo}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {problem.snapshot.files.map((f) => (
                          <span
                            key={f}
                            className="rounded bg-white/[0.07] border border-white/[0.08] px-2 py-0.5 text-[11px] text-[#CBD5E1]"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 text-[#FCD34D] text-[11px]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{problem.snapshot.diagnostics}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[#93C5FD] text-[11px] font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>{problem.snapshot.resumeMode}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </GridContainer>
    </section>
  );
}
