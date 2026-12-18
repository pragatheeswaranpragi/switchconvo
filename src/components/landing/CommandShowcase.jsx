import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Bookmark,
  Check,
  Flame,
  FolderGit2,
  List,
  Play,
  Search,
  ShieldOff,
  Terminal,
  Trash2
} from 'lucide-react';
import GridContainer from '../GridContainer';
import CopyButton from '../CopyButton';

const EASE = [0.22, 1, 0.36, 1];
const VIEWPORT = { once: true, amount: 0.12 };

const COMMANDS = [
  {
    id: 'grab',
    phrase: 'switchconvo grab',
    alias: 'switchconvo grab auth-bug',
    badge: 'Save Chat',
    icon: Bookmark,
    tool: 'grab_conversation',
    summary: 'Snapshots ONLY the current chat—recent turns, verbatim code files, decisions, and your open question.',
    whenToUse: 'Use right before switching tools, hitting a rate limit, or moving from mobile to desktop.',
    outputLines: [
      '✓ Saved slot "latest" (v1 · 6 turns · 2 artifacts · ~1,420 tokens)',
      '✓ Secret Firewall: 1 API key redacted (<REDACTED_OPENAI_KEY_1>)',
      '✓ Encrypted with AES-256-GCM (expires in 24h)',
      '→ Open any target AI and say: "switchconvo continue"'
    ]
  },
  {
    id: 'grab-project',
    phrase: 'switchconvo grab project',
    alias: 'switchconvo grab project feat-auth',
    badge: 'IDE / CLI',
    icon: FolderGit2,
    tool: 'grab_conversation + workspace',
    summary: 'Captures git branch, base commit, touched files, task checklist, diagnostics, and optional encrypted Mode B diff.',
    whenToUse: 'Use when moving active coding work from Cursor to Antigravity, Claude Code to OpenCode, or laptop to desktop.',
    outputLines: [
      '✓ Uploaded Mode B patch: patch_7k2m (3 files · .env stripped)',
      '✓ Saved workspace: repo=switchconvo · branch=feat/auth · HEAD=deadbeef',
      '✓ Task plan: 2 done · 1 in_progress · 1 next',
      '→ Resume safely with Safe Resume Protocol on target IDE'
    ]
  },
  {
    id: 'continue',
    phrase: 'switchconvo continue',
    alias: 'switchconvo continue auth-bug',
    badge: 'Resume',
    icon: Play,
    tool: 'continue_conversation',
    summary: 'Loads your saved slot into a strictly isolated continuation prompt with zero unrelated memory bleed.',
    whenToUse: 'Use in your target AI chat, IDE, or CLI. Plain "continue" never triggers it—only "switchconvo continue".',
    outputLines: [
      '[CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY]',
      'Source: Claude Code → Target: Antigravity · Slot: auth-bug (v2)',
      '✓ 2 pinned code files + 3 decisions + latest unanswered turn loaded',
      '✓ Ready to continue immediately without re-explaining'
    ]
  },
  {
    id: 'share',
    phrase: 'switchconvo share',
    alias: 'switchconvo share feat-auth',
    badge: 'Teammates',
    icon: Flame,
    tool: 'share_conversation',
    summary: 'Creates an encrypted, expiring, burn-after-read share code (sc_...) bundling context + optional Mode B patch.',
    whenToUse: 'Use to hand off a bug or feature to a teammate on another account without exposing your private vault.',
    outputLines: [
      '✓ Created encrypted share code for slot "feat-auth" (+ Mode B patch)',
      '  Share Code: sc_9f4a82c1_7e3b10d4',
      '  Policy: burn-after-read (1 use) | Expires in 60 min',
      '→ Teammate runs: "switchconvo continue share:sc_9f4a82c1_7e3b10d4"'
    ]
  },
  {
    id: 'search',
    phrase: 'switchconvo search <query>',
    alias: 'switchconvo search oauth',
    badge: 'Find Fast',
    icon: Search,
    tool: 'search_conversations',
    summary: 'Searches saved slots by keyword or #tag using compact metadata—without loading heavy transcripts.',
    whenToUse: 'Use when you have multiple named slots saved and want to locate a specific thread fast.',
    outputLines: [
      'Found 2 matching slots for "oauth":',
      '1. auth-flow — Fix OAuth PKCE validation (v2 · 8 msgs · #security)',
      '2. cli-pat   — Personal Access Token flow (v1 · 4 msgs · #auth)'
    ]
  },
  {
    id: 'list',
    phrase: 'switchconvo list',
    alias: 'switchconvo list',
    badge: 'Overview',
    icon: List,
    tool: 'list_grabbed_conversations',
    summary: 'Lists every active slot in your private vault with source AI, message count, revision, and tags.',
    whenToUse: 'Use to check what conversations are currently saved and ready to continue.',
    outputLines: [
      'Active slots in your private vault (3 / 50):',
      '• latest      — Stripe Webhook Fix (Claude Code · 6 msgs · v1)',
      '• feat-auth   — OAuth 2.1 PKCE + Patch (Cursor · 9 msgs · v2)',
      '• api-schema  — Postgres Partitioning (Gemini · 5 msgs · v1)'
    ]
  },
  {
    id: 'manage',
    phrase: 'switchconvo drop / revoke',
    alias: 'switchconvo drop all',
    badge: 'Cleanup',
    icon: Trash2,
    tool: 'drop_conversation / revoke_share',
    summary: 'Permanently deletes one slot ("drop <slot>"), clears everything ("drop all"), or kills an active share code.',
    whenToUse: 'Use when a task is done or you want to immediately invalidate a teammate share link.',
    outputLines: [
      '✓ drop_conversation("auth-bug") → Deleted 1 slot permanently',
      '✓ revoke_share("sc_9f4a...")    → Share code permanently invalidated'
    ]
  }
];

export default function CommandShowcase({ onNavigate }) {
  const [selectedId, setSelectedId] = useState(COMMANDS[0].id);
  const active = COMMANDS.find((c) => c.id === selectedId) || COMMANDS[0];
  const ActiveIcon = active.icon;

  return (
    <section id="commands" className="py-20 lg:py-24 bg-[#F8FAFC] border-b border-slate-200/90">
      <GridContainer className="space-y-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-white">
              Universal Commands
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
              Just type plain English. Works identically everywhere.
            </h2>
            <p className="text-base text-[#475569]">
              No syntax to memorize and no extensions to install. Click any command below to see
              what SwitchConvo executes behind the scenes.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/docs', 'workflow-guide')}
            className="inline-flex items-center gap-1.5 self-start md:self-end text-xs font-semibold text-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
          >
            <span>Open full command manual</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        {/* Interactive Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Scannable Command Selector (5 cols) */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {COMMANDS.map((cmd) => {
              const Icon = cmd.icon;
              const isSelected = cmd.id === active.id;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => setSelectedId(cmd.id)}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all border ${
                    isSelected
                      ? 'bg-white border-[#1D4ED8]/35 shadow-[0_6px_20px_rgba(37,99,235,0.08)]'
                      : 'bg-white/60 border-slate-200/70 hover:bg-white hover:border-black/[0.14]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        isSelected
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-[#F8FAFC] border border-slate-200/90 text-[#475569]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-[#0F172A] truncate">
                        {cmd.phrase}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                        {cmd.tool}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                      isSelected
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'bg-slate-100/80 text-[#64748B]'
                    }`}
                  >
                    {cmd.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Live Command Inspector (7 cols) */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-[#0B0F19] bg-dark-grid p-6 sm:p-8 text-white dark-card-glow">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="space-y-6"
              >
                {/* Top Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D4ED8]/20 border border-[#1D4ED8]/40 text-[#93C5FD]">
                      <ActiveIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-mono text-base sm:text-lg font-semibold text-white">
                          "{active.phrase}"
                        </h3>
                      </div>
                      <div className="font-mono text-xs text-[#94A3B8] mt-0.5">
                        MCP Tool: <span className="text-[#93C5FD]">{active.tool}</span>
                      </div>
                    </div>
                  </div>

                  <CopyButton
                    text={active.alias}
                    label="Copy Command"
                    copiedLabel="Copied"
                    variant="dark"
                    className="py-1.5 px-3 text-xs"
                  />
                </div>

                {/* Plain-English Explanation */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#93C5FD]">
                      What It Does
                    </div>
                    <p className="text-sm leading-relaxed text-[#E2E8F0]">{active.summary}</p>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#93C5FD]">
                      When To Use
                    </div>
                    <p className="text-sm leading-relaxed text-[#CBD5E1]">{active.whenToUse}</p>
                  </div>
                </div>

                {/* Live Terminal Output Preview */}
                <div className="rounded-xl bg-black/60 border border-white/[0.08] p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                    <span className="inline-flex items-center gap-2 font-mono text-xs text-white">
                      <Terminal className="h-3.5 w-3.5 text-[#60A5FA]" />
                      <span>{active.alias}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#93C5FD]">
                      <Check className="h-3 w-3" /> 200 OK
                    </span>
                  </div>
                  <div className="space-y-1.5 font-mono text-xs leading-relaxed">
                    {active.outputLines.map((line, idx) => (
                      <div
                        key={idx}
                        className={
                          line.startsWith('✓')
                            ? 'text-[#93C5FD]'
                            : line.startsWith('→')
                              ? 'text-[#93C5FD]'
                              : 'text-[#CBD5E1]'
                        }
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Safety Note */}
                <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                  <ShieldOff className="h-3.5 w-3.5 text-[#93C5FD] shrink-0" />
                  <span>
                    Every command runs inside your OAuth 2.1 per-email vault with automatic secret
                    redaction enabled by default.
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </GridContainer>
    </section>
  );
}
