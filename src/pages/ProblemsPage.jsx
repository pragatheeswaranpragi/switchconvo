import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileCode2,
  Flame,
  FolderGit2,
  Gauge,
  GitBranch,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
  XCircle
} from 'lucide-react';
import GridContainer from '../components/GridContainer';
import CopyButton from '../components/CopyButton';
import { BrandIcon } from '../components/BrandLogos';
import { ENDPOINT_URL } from '../data/switchconvoData';
import projectGrabImg from '../assets/problems-project-grab.jpg';
import teamShareImg from '../assets/problems-team-share.jpg';
import vaultIsolationImg from '../assets/vault-isolation.jpg';
import multiDeviceImg from '../assets/multi-device.jpg';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.12 };

const IMPACT_STATS = [
  { label: 'Handoff Time', before: '15–20 min', after: '~8 sec', accent: 'text-[#1D4ED8]' },
  { label: 'Prompt Tokens', before: '~42,000', after: '~2,850', accent: 'text-[#1D4ED8]' },
  { label: 'Leaked Secrets', before: 'High Risk', after: '0 Scrubbed', accent: 'text-[#1D4ED8]' },
  { label: 'Copy-Paste Effort', before: 'Manual Walls', after: '1 Phrase', accent: 'text-[#0F172A]' }
];

const COMPARISON_SCENARIOS = [
  {
    id: 'rate-limit',
    category: 'Chat & Rate Limits',
    icon: Gauge,
    title: 'Hitting a Claude / Cursor rate limit mid-debug',
    subtitle: 'Claude Code → Antigravity / OpenCode',
    from: 'Claude Code',
    to: 'Antigravity',
    withoutMetric: '18 min lost · ~38k tokens',
    withMetric: '6 sec · ~2.1k scoped tokens',
    withoutSteps: [
      'Hit usage cap right when you finally isolated the root cause.',
      'Open another AI tool and manually copy-paste 30 messages + stack traces.',
      'Forget to mention 2 architectural decisions agreed earlier.',
      'Spend 4 extra turns correcting the new AI before it gets back on track.'
    ],
    withSteps: [
      'Type "switchconvo grab stripe-fix" in Claude Code.',
      'SwitchConvo captures recent turns, pinned files, decisions & open question.',
      'Open Antigravity and type "switchconvo continue stripe-fix".',
      'Antigravity resumes the exact thread on turn 1 with zero noise.'
    ],
    command: 'switchconvo grab stripe-fix → switchconvo continue stripe-fix'
  },
  {
    id: 'project-mode-a',
    category: 'Project Grab · Mode A',
    icon: FolderGit2,
    title: 'Switching IDEs on the same laptop with 7 uncommitted files',
    subtitle: 'Cursor → Antigravity (Same Machine)',
    from: 'Cursor',
    to: 'Antigravity',
    withoutMetric: 'Context lost · Full repo re-scan',
    withMetric: 'Mode A auto-detected · 0 conflicts',
    withoutSteps: [
      'Close Cursor with 7 modified files and 2 failing unit tests.',
      'Open Antigravity — the new AI has no idea what branch or task plan you were on.',
      'The AI re-reads 20 files and suggests reverting changes you already tested.'
    ],
    withSteps: [
      'Run "switchconvo grab project oauth-v2" in Cursor.',
      'Snapshots git branch, HEAD commit, touched files, task plan & test exit code.',
      'Run "switchconvo continue oauth-v2" in Antigravity.',
      'Mode A detects the same local repo, skips patch apply, and resumes immediately.'
    ],
    command: 'switchconvo grab project oauth-v2 → switchconvo continue oauth-v2'
  },
  {
    id: 'project-mode-b',
    category: 'Project Grab · Mode B',
    icon: GitBranch,
    title: 'Moving uncommitted work from office desktop to home laptop',
    subtitle: 'Desktop CLI → Home Laptop IDE',
    from: 'Claude Code',
    to: 'Cursor',
    withoutMetric: 'Messy WIP commits · Broken pastes',
    withMetric: 'Encrypted patch · git apply --check',
    withoutSteps: [
      'Push ugly "WIP broken do not merge" commits just to move code across machines.',
      'Or paste a 400-line git diff into chat, wasting tokens and mangling whitespace.',
      'Risk overwriting local work blindly on the second machine.'
    ],
    withSteps: [
      'Pipe raw git diff to POST /api/patches (bypasses LLM context window completely).',
      'Secret Firewall strips .env / *.key hunks and encrypts with AES-256-GCM.',
      'On home laptop, run "switchconvo continue oauth-v2".',
      'Safe Resume Protocol dry-runs "git apply --check" and asks confirmation first.'
    ],
    command: 'git diff → POST /api/patches → Safe Resume (git apply --check)'
  },
  {
    id: 'team-share',
    category: 'Team Share · On-Call',
    icon: Users,
    title: '6 PM shift handoff for a P1 production bug',
    subtitle: 'Your Vault → Teammate’s Vault (Burn-After-Read)',
    from: 'Claude',
    to: 'Gemini',
    withoutMetric: '20-min Slack dump · Stale links',
    withMetric: '1 burn-after-read code · Auto-deleted',
    withoutSteps: [
      'Spend 20 minutes typing a Slack novel with pasted logs and half-tested hypotheses.',
      'Upload diffs to an unencrypted paste bin or push throwaway branches.',
      'Incoming on-call engineer still spends 15 minutes re-briefing their own AI.'
    ],
    withSteps: [
      'Run "switchconvo share prod-p1" to mint an encrypted sc_... code (60m TTL, 1 use).',
      'Send one line in Slack: "switchconvo continue share:sc_9f4a..."',
      'Teammate loads the exact scrubbed thread + Mode B hotfix diff in their own AI.',
      'Share permanently burns after read — zero access to your private vault.'
    ],
    command: 'switchconvo share prod-p1 → switchconvo continue share:sc_9f4a'
  },
  {
    id: 'secret-firewall',
    category: 'Secret Firewall',
    icon: ShieldCheck,
    title: 'Preventing accidental .env & API key leaks in AI handoffs',
    subtitle: 'Automatic Redaction Before Encryption',
    from: 'OpenCode',
    to: 'Claude',
    withoutMetric: 'Raw keys leaked in chat & logs',
    withMetric: '100% auto-redacted · .env stripped',
    withoutSteps: [
      'Copy terminal output or git diff containing sk-ant-..., ghp_..., or JWT tokens.',
      'Accidentally paste .env secrets into a web AI chat or shared doc.',
      'Forced to rotate production API keys after realizing the leak.'
    ],
    withSteps: [
      'SwitchConvo scans every message, artifact, and diff before saving (on by default).',
      'Replaces API keys, JWTs & private keys with <REDACTED_...> placeholders.',
      'Strips .env, .env.production, *.pem & *.key while preserving .env.example.',
      'Encrypts the scrubbed payload at rest with per-email HKDF + AES-256-GCM.'
    ],
    command: 'redact_secrets: true (default) · .env stripped · .env.example kept'
  },
  {
    id: 'multi-hop',
    category: 'Multi-Hop Continuity',
    icon: Sparkles,
    title: 'Bouncing across 4 AI tools on one complex feature',
    subtitle: 'Claude → Antigravity → OpenCode → Gemini',
    from: 'Claude',
    to: 'OpenCode',
    withoutMetric: 'Fragmented history · Repeated turns',
    withMetric: 'Ordered v1 → v4 lineage · Auto-deduped',
    withoutSteps: [
      'Plan architecture in Claude Web, implement in Antigravity, test in OpenCode, review in Gemini.',
      'Each jump drops earlier context or duplicates overlapping conversation turns.',
      'Global memory plugins pull in unrelated past projects and confuse the model.'
    ],
    withSteps: [
      'Use one named slot (e.g. "billing-v2") with mode: "append" across hops.',
      'SwitchConvo automatically deduplicates overlapping turns and increments revision (v1 → v4).',
      'Tracks handoffChain: ["claude", "antigravity", "opencode", "gemini"].',
      'Zero unrelated global memory ever leaks into the active thread.'
    ],
    command: 'slot: "billing-v2" · mode: "append" · v1 → v2 → v3 → v4'
  }
];

export default function ProblemsPage({ onNavigate }) {
  const [heroMode, setHeroMode] = useState('with'); // 'without' | 'with'
  const [activeScenarioId, setActiveScenarioId] = useState(COMPARISON_SCENARIOS[0].id);
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'without' | 'with'
  const [firewallOn, setFirewallOn] = useState(true);
  const [resumeStep, setResumeStep] = useState(0); // 0=idle, 1=branch, 2=dry-run, 3=applied
  const [shareState, setShareState] = useState('active'); // 'active' | 'read' | 'burned'

  const scenario =
    COMPARISON_SCENARIOS.find((s) => s.id === activeScenarioId) || COMPARISON_SCENARIOS[0];
  const ScenarioIcon = scenario.icon;

  const advanceResumeDemo = () => {
    setResumeStep((prev) => (prev >= 3 ? 0 : prev + 1));
  };

  const handleSimulateRead = () => {
    if (shareState === 'active') setShareState('read');
    else if (shareState === 'read') setShareState('burned');
    else setShareState('active');
  };

  return (
    <div className="bg-[#F8FAFC] text-[#0F172A]">
      {/* =====================================================================
          1. ASYMMETRIC EDITORIAL HERO WITH LIVE BEFORE / AFTER FLIP STAGE
         ===================================================================== */}
      <section
        id="problems-hero"
        className="relative overflow-hidden border-b border-slate-200/90 bg-arch-grid pt-10 pb-16 sm:pt-16 sm:pb-22"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hero-ambient" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F8FAFC]/35 via-[#F8FAFC]/80 to-[#F8FAFC]"
        />

        <GridContainer className="relative z-10 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:items-center">
            {/* LEFT (6 cols): Clear Problem Statement */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="lg:col-span-6 space-y-6"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8] shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>With vs Without SwitchConvo</span>
              </span>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-[-0.04em] leading-[1.05] text-[#0F172A]">
                AI tools are brilliant.{' '}
                <span className="bg-gradient-to-r from-[#1D4ED8] via-[#1D4ED8] to-[#1D4ED8] bg-clip-text text-transparent">
                  Switching between them is broken.
                </span>
              </h1>

              <p className="text-base sm:text-[17px] leading-relaxed text-[#475569]">
                Hitting a rate limit, jumping from web chat to IDE, moving uncommitted code across
                laptops, or handing off a P1 bug at 6 PM shouldn’t cost 20 minutes of copy-pasting
                and 40,000 wasted tokens. Toggle the live stage to see the difference.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#before-after"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] px-5 py-3 text-sm font-semibold text-white transition-colors shadow-[0_8px_20px_rgba(17,17,17,0.16)]"
                >
                  <span>Compare 6 Real Scenarios</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs', 'install')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:border-black/[0.22] px-5 py-3 text-sm font-medium text-[#0F172A] transition-colors"
                >
                  <span>Connect in 30s</span>
                </button>
              </div>
            </motion.div>

            {/* RIGHT (6 cols): Interactive Before / After Live Stage */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
              className="lg:col-span-6"
            >
              <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-[0_24px_60px_rgba(15,23,42,0.09)] space-y-4">
                {/* Interactive Pill Switch */}
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-xl bg-[#F1F5F9] p-1 border border-slate-200/70">
                    {[
                      { id: 'without', label: 'Without SwitchConvo' },
                      { id: 'with', label: 'With SwitchConvo' }
                    ].map((tab) => {
                      const active = heroMode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setHeroMode(tab.id)}
                          className={`relative rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                            active ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="hero-compare-toggle"
                              transition={SPRING}
                              className={`absolute inset-0 rounded-lg ${
                                tab.id === 'without' ? 'bg-[#475569]' : 'bg-[#0F172A]'
                              }`}
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden sm:inline-block font-mono text-[11px] text-[#64748B]">
                    Click to compare
                  </span>
                </div>

                {/* Animated Stage Content */}
                <AnimatePresence mode="wait">
                  {heroMode === 'without' ? (
                    <motion.div
                      key="hero-without"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: EASE }}
                      className="rounded-xl border border-[#64748B]/25 bg-[#F8FAFC]/60 p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#334155]">
                          <AlertTriangle className="h-4 w-4 text-[#475569]" />
                          Manual Copy-Paste Chaos
                        </span>
                        <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#334155]">
                          18 min · 42,000 tokens
                        </span>
                      </div>

                      <div className="space-y-2.5 font-mono text-xs">
                        <div className="rounded-xl bg-white border border-[#64748B]/20 p-3 flex items-center justify-between text-[#334155]">
                          <span>1. Claude Code: 429 Usage Limit Reached</span>
                          <XCircle className="h-4 w-4 shrink-0" />
                        </div>
                        <div className="rounded-xl bg-white border border-[#64748B]/20 p-3 flex items-center justify-between text-[#475569]">
                          <span>2. Copy-paste 35 turns + broken git diff</span>
                          <span className="text-[#475569]">38k tokens</span>
                        </div>
                        <div className="rounded-xl bg-white border border-[#64748B]/20 p-3 flex items-center justify-between text-[#475569]">
                          <span>3. Unrelated global memory + raw .env pasted</span>
                          <span className="text-[#475569]">Leak risk</span>
                        </div>
                      </div>

                      {/* Token Waste Bar */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex justify-between text-[11px] font-medium text-[#334155]">
                          <span>Prompt Noise &amp; Token Bloat</span>
                          <span className="font-mono">93% wasted</span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: '96%' }}
                            transition={{ duration: 0.55, ease: EASE }}
                            className="h-full rounded-full bg-[#475569]"
                          />
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="hero-with"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: EASE }}
                      className="rounded-xl border border-white/[0.12] bg-[#0B0F19] bg-dark-grid p-5 text-white space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#93C5FD]">
                          <CheckCircle2 className="h-4 w-4 text-[#93C5FD]" />
                          SwitchConvo Encrypted Bridge
                        </span>
                        <span className="rounded-full bg-[#1D4ED8]/20 border border-[#1D4ED8]/35 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#93C5FD]">
                          8 sec · 2,850 tokens
                        </span>
                      </div>

                      <div className="space-y-2.5 font-mono text-xs">
                        <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] p-3 flex items-center justify-between">
                          <span className="text-[#E2E8F0]">1. &gt; switchconvo grab project</span>
                          <span className="text-[#93C5FD]">AES-256-GCM</span>
                        </div>
                        <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] p-3 flex items-center justify-between">
                          <span className="text-[#E2E8F0]">2. Secret Firewall + Mode B Patch</span>
                          <span className="text-[#93C5FD]">.env stripped</span>
                        </div>
                        <div className="rounded-xl bg-[#141A29] border border-[#1D4ED8]/40 p-3 flex items-center justify-between">
                          <span className="text-white">3. &gt; switchconvo continue</span>
                          <span className="text-[#93C5FD]">Loaded ✓</span>
                        </div>
                      </div>

                      {/* Scoped Token Efficiency Bar */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex justify-between text-[11px] font-medium text-[#94A3B8]">
                          <span>Scoped Active Thread Footprint</span>
                          <span className="font-mono text-[#93C5FD]">7% of baseline (-93%)</span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: '9%' }}
                            transition={{ duration: 0.55, ease: EASE }}
                            className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#1D4ED8]"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </div>

          {/* Animated Before -> After Impact Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {IMPACT_STATS.map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.15 + idx * 0.06, ease: EASE }}
                className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-2 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
              >
                <div className="text-xs font-medium text-[#64748B]">{stat.label}</div>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-mono text-xs line-through text-[#94A3B8]">
                    {stat.before}
                  </span>
                  <ArrowRight className="h-3 w-3 text-[#64748B]" />
                  <span className={`font-mono text-lg sm:text-xl font-semibold ${stat.accent}`}>
                    {stat.after}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </GridContainer>
      </section>

      {/* =====================================================================
          2. INTERACTIVE "WITHOUT VS WITH SWITCHCONVO" ARENA (6 SCENARIOS)
         ===================================================================== */}
      <section id="before-after" className="py-20 lg:py-24 bg-white border-b border-slate-200/90">
        <GridContainer className="space-y-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-3 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-white">
                With vs Without SwitchConvo
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
                Compare 6 real-world scenarios side by side.
              </h2>
              <p className="text-base text-[#475569]">
                Select any real engineering bottleneck to inspect the exact step-by-step difference
                between manual workflows and SwitchConvo.
              </p>
            </div>

            {/* View Mode Toggle */}
            <div className="inline-flex self-start rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-1">
              {[
                { id: 'split', label: 'Side-by-Side' },
                { id: 'without', label: 'Without' },
                { id: 'with', label: 'With SwitchConvo' }
              ].map((m) => {
                const active = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`relative rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      active ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="problems-view-mode"
                        transition={SPRING}
                        className="absolute inset-0 rounded-lg bg-[#0F172A]"
                      />
                    )}
                    <span className="relative z-10">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6 Scenario Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {COMPARISON_SCENARIOS.map((item) => {
              const Icon = item.icon;
              const active = item.id === scenario.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveScenarioId(item.id)}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                    active
                      ? 'bg-[#F8FAFC] border-[#1D4ED8]/40 shadow-[0_8px_24px_rgba(37,99,235,0.08)]'
                      : 'bg-white border-slate-200/90 hover:border-black/[0.16]'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      active
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-[#F8FAFC] border border-slate-200/90 text-[#475569]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                      {item.category}
                    </div>
                    <div className="text-sm font-semibold text-[#0F172A] leading-snug mt-0.5">
                      {item.title}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Animated Comparison Stage */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${scenario.id}-${viewMode}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="space-y-5"
            >
              {/* Route Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-slate-200/90 text-[#1D4ED8]">
                    <ScenarioIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A]">{scenario.title}</div>
                    <div className="text-xs text-[#64748B]">{scenario.subtitle}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200/90 px-2.5 py-1 text-xs font-medium text-[#0F172A]">
                    <BrandIcon name={scenario.from} className="h-3.5 w-3.5" />
                    <span>{scenario.from}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#1D4ED8]/25 px-2.5 py-1 text-xs font-medium text-[#0F172A]">
                    <BrandIcon name={scenario.to} className="h-3.5 w-3.5" />
                    <span>{scenario.to}</span>
                  </span>
                </div>
              </div>

              {/* Cards Grid */}
              <div
                className={`grid grid-cols-1 gap-6 ${
                  viewMode === 'split' ? 'lg:grid-cols-2' : 'lg:grid-cols-1 max-w-3xl mx-auto'
                }`}
              >
                {viewMode !== 'with' && (
                  <div className="rounded-xl border border-[#64748B]/20 bg-[#F8FAFC]/40 p-6 sm:p-7 flex flex-col justify-between gap-6">
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-3 border-b border-[#64748B]/15 pb-4">
                        <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#334155]">
                          <XCircle className="h-4 w-4 text-[#475569]" />
                          <span>Without SwitchConvo</span>
                        </div>
                        <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#334155]">
                          {scenario.withoutMetric}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {scenario.withoutSteps.map((step, i) => (
                          <motion.div
                            key={step}
                            initial={{ opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.24, delay: i * 0.05, ease: EASE }}
                            className="flex items-start gap-3 rounded-xl bg-white/95 border border-[#64748B]/15 p-3.5 text-sm text-[#475569]"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] font-mono text-[10px] font-semibold text-[#475569]">
                              {i + 1}
                            </span>
                            <span className="leading-relaxed">{step}</span>
                          </motion.div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F1F5F9]/60 px-4 py-2.5 text-xs font-medium text-[#334155] flex items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Result: Momentum broken, context degraded, time &amp; tokens wasted.</span>
                    </div>
                  </div>
                )}

                {viewMode !== 'without' && (
                  <div className="rounded-xl border-2 border-[#1D4ED8]/30 bg-[#0B0F19] bg-dark-grid p-6 sm:p-7 text-white dark-card-glow flex flex-col justify-between gap-6">
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-3 border-b border-white/[0.10] pb-4">
                        <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                          <CheckCircle2 className="h-4 w-4 text-[#93C5FD]" />
                          <span>With SwitchConvo</span>
                        </div>
                        <span className="rounded-full bg-[#1D4ED8]/20 border border-[#1D4ED8]/35 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#93C5FD]">
                          {scenario.withMetric}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {scenario.withSteps.map((step, i) => (
                          <motion.div
                            key={step}
                            initial={{ opacity: 0, x: 6 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.24, delay: i * 0.05, ease: EASE }}
                            className="flex items-start gap-3 rounded-xl bg-white/[0.05] border border-white/[0.09] p-3.5 text-sm text-[#E2E8F0]"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8]/25 font-mono text-[10px] font-semibold text-[#93C5FD]">
                              <Check className="h-3 w-3" />
                            </span>
                            <span className="leading-relaxed">{step}</span>
                          </motion.div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-black/60 border border-white/[0.10] px-4 py-3 font-mono text-xs text-[#93C5FD] flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="text-[#64748B]">&gt; </span>
                        {scenario.command}
                      </span>
                      <CopyButton
                        text={scenario.command}
                        label="Copy"
                        copiedLabel="Copied"
                        variant="dark"
                        className="py-0.5 px-2 text-[10px] shrink-0"
                      />
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </GridContainer>
      </section>

      {/* =====================================================================
          3. CHAPTER 01: CONTEXT SILOS + INTERACTIVE SECRET FIREWALL DEMO
         ===================================================================== */}
      <section id="story-silos" className="py-20 lg:py-24 bg-[#F8FAFC] border-b border-slate-200/90">
        <GridContainer>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:items-center">
            {/* Useful Framed Illustration */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.55, ease: EASE }}
              className="lg:col-span-5"
            >
              <div className="rounded-3xl border border-slate-200 bg-white p-2.5 shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
                <div className="relative overflow-hidden rounded-xl aspect-[4/3]">
                  <img
                    src={vaultIsolationImg}
                    alt="Isolated per-email AES-256-GCM encrypted vault"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-xs text-white flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Lock className="h-3.5 w-3.5 text-[#93C5FD]" />
                      Per-Email Vault Isolation
                    </span>
                    <span className="font-mono text-[11px] text-[#93C5FD]">AES-256-GCM</span>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Interactive Secret Firewall Demo */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  Chapter 01 · Isolation &amp; Secret Firewall
                </span>
                <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
                  Zero memory bleed. Zero accidental secret leaks.
                </h2>
                <p className="text-base leading-relaxed text-[#475569]">
                  Every handoff is strictly scoped to the active thread—and automatically passes
                  through SwitchConvo’s Secret Redaction Firewall before encryption. Toggle the
                  firewall below to see what gets scrubbed:
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#0B0F19] p-5 text-white space-y-4 dark-card-glow">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold">
                    {firewallOn ? (
                      <ShieldCheck className="h-4 w-4 text-[#93C5FD]" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-[#F87171]" />
                    )}
                    <span>
                      {firewallOn
                        ? 'SwitchConvo Firewall: ACTIVE (Default)'
                        : 'Without Firewall: Raw Unscrubbed Paste'}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setFirewallOn((v) => !v)}
                    className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                      firewallOn
                        ? 'bg-[#1D4ED8] text-white hover:bg-[#047857]'
                        : 'bg-[#475569] text-white hover:bg-[#B91C1C]'
                    }`}
                  >
                    {firewallOn ? 'View Raw Input' : 'Enable Secret Firewall'}
                  </button>
                </div>

                <div className="space-y-2 font-mono text-xs">
                  <div className="rounded-lg bg-black/60 border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8] shrink-0">.env</span>
                    <span className={firewallOn ? 'text-[#93C5FD]' : 'text-[#FCA5A5] truncate'}>
                      {firewallOn
                        ? '✓ Hunk stripped automatically (never uploaded)'
                        : 'DB_PASSWORD=prod_super_secret_9912'}
                    </span>
                  </div>
                  <div className="rounded-lg bg-black/60 border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8] shrink-0">src/auth.js</span>
                    <span className={firewallOn ? 'text-[#93C5FD]' : 'text-[#FCA5A5] truncate'}>
                      {firewallOn
                        ? 'const key = "<REDACTED_ANTHROPIC_KEY_1>";'
                        : 'const key = "sk-ant-api03-98xA7kL2mNpQrStUvWxYz";'}
                    </span>
                  </div>
                  <div className="rounded-lg bg-black/60 border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8] shrink-0">.env.example</span>
                    <span className="text-[#93C5FD]">✓ Preserved (safe template file)</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </GridContainer>
      </section>

      {/* =====================================================================
          4. CHAPTER 02: PROJECT GRAB + INTERACTIVE SAFE RESUME SIMULATOR
         ===================================================================== */}
      <section
        id="story-project"
        className="py-20 lg:py-24 bg-[#0B0F19] bg-dark-grid text-white border-b border-white/[0.08]"
      >
        <GridContainer>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:items-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.55, ease: EASE }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/20 border border-[#1D4ED8]/40 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                  Chapter 02 · Project Grab (Mode A &amp; B)
                </span>
                <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-white">
                  Safe Resume Protocol: never blindly overwrite local code.
                </h2>
                <p className="text-base leading-relaxed text-[#94A3B8]">
                  Same machine (Mode A)? Skips patch automatically. New laptop (Mode B)? Downloads
                  the encrypted patch via <code className="text-[#93C5FD]">/api/patches</code> and
                  runs a 3-step safety check. Click below to step through it:
                </p>
              </div>

              {/* Interactive Safe Resume Step-Through */}
              <div className="rounded-xl border border-white/[0.10] bg-white/[0.04] p-5 space-y-4">
                <div className="space-y-2.5 font-mono text-xs">
                  {[
                    {
                      step: 1,
                      label: 'Inspect local git branch & base commit (feat/oauth · deadbeef)',
                      done: resumeStep >= 1
                    },
                    {
                      step: 2,
                      label: 'Dry-run `git apply --check patch_7k2m.diff` → 0 conflicts found',
                      done: resumeStep >= 2
                    },
                    {
                      step: 3,
                      label: 'User confirmed → Applied 3 files cleanly & resumed failing test',
                      done: resumeStep >= 3
                    }
                  ].map((item) => (
                    <div
                      key={item.step}
                      className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-all ${
                        item.done
                          ? 'bg-[#1D4ED8]/15 border-[#1D4ED8]/40 text-[#93C5FD]'
                          : 'bg-black/40 border-white/[0.07] text-[#94A3B8]'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                          item.done ? 'bg-[#1D4ED8] text-white' : 'bg-white/10 text-[#94A3B8]'
                        }`}
                      >
                        {item.done ? <Check className="h-3 w-3" /> : item.step}
                      </span>
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={advanceResumeDemo}
                    className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors"
                  >
                    {resumeStep < 3 ? (
                      <>
                        <Play className="h-3.5 w-3.5 text-[#1D4ED8]" />
                        <span>
                          {resumeStep === 0
                            ? 'Run Step 1: Check Git State'
                            : resumeStep === 1
                              ? 'Run Step 2: git apply --check'
                              : 'Run Step 3: Confirm & Apply'}
                        </span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3.5 w-3.5 text-[#1D4ED8]" />
                        <span>Replay Safe Resume</span>
                      </>
                    )}
                  </button>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    Step {resumeStep} / 3
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Framed Project Grab Visual */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.55, delay: 0.1, ease: EASE }}
              className="lg:col-span-5"
            >
              <div className="rounded-3xl border border-white/[0.12] bg-white/[0.04] p-2.5 dark-card-glow">
                <div className="relative overflow-hidden rounded-xl aspect-[4/3]">
                  <img
                    src={projectGrabImg}
                    alt="Encrypted git patch and IDE project handoff"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-xs text-white flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <FileCode2 className="h-3.5 w-3.5 text-[#60A5FA]" />
                      Mode B Encrypted Patch
                    </span>
                    <span className="font-mono text-[11px] text-[#93C5FD]">Up to 512 KB</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </GridContainer>
      </section>

      {/* =====================================================================
          5. CHAPTER 03: TEAM SHARE + INTERACTIVE BURN-AFTER-READ SIMULATOR
         ===================================================================== */}
      <section id="story-team" className="py-20 lg:py-24 bg-white border-b border-slate-200/90">
        <GridContainer>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:items-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.55, ease: EASE }}
              className="lg:col-span-5"
            >
              <div className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-2.5 shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
                <div className="relative overflow-hidden rounded-xl aspect-[4/3]">
                  <img
                    src={teamShareImg}
                    alt="Encrypted burn-after-read team share between two vaults"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-xs text-white flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <Flame className="h-3.5 w-3.5 text-[#93C5FD]" />
                      share:sc_9f4a82c1
                    </span>
                    <span className="font-mono text-[11px] text-[#93C5FD]">Burn-After-Read</span>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  Chapter 03 · Team Share
                </span>
                <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
                  Hand off a live debugging session to any teammate in 1 code.
                </h2>
                <p className="text-base leading-relaxed text-[#475569]">
                  No shared accounts, no stale Gists, and zero access to your private vault. Mint a
                  burn-after-read share code with{' '}
                  <code className="font-mono text-sm text-[#0F172A]">switchconvo share</code> — try
                  the interactive lifecycle below:
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#0B0F19] p-5 text-white space-y-4 dark-card-glow">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 font-mono text-xs">
                    <KeyRound className="h-4 w-4 text-[#93C5FD]" />
                    <span>sc_9f4a82c1_7e3b10d4</span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      shareState === 'active'
                        ? 'bg-[#1D4ED8]/20 text-[#93C5FD]'
                        : shareState === 'read'
                          ? 'bg-[#1D4ED8]/25 text-[#93C5FD]'
                          : 'bg-[#64748B]/20 text-[#FCA5A5]'
                    }`}
                  >
                    {shareState === 'active'
                      ? 'ACTIVE · 1 READ LEFT'
                      : shareState === 'read'
                        ? 'CONSUMED BY TEAMMATE'
                        : 'BURNED · 404 GONE'}
                  </span>
                </div>

                <div className="rounded-xl bg-black/60 border border-white/[0.08] p-3.5 font-mono text-xs space-y-1.5">
                  {shareState === 'active' && (
                    <>
                      <div className="text-[#93C5FD]">
                        ✓ Encrypted share ready (60m TTL · burn-after-read)
                      </div>
                      <div className="text-[#94A3B8]">
                        Teammate runs: "switchconvo continue share:sc_9f4a82c1_7e3b10d4"
                      </div>
                    </>
                  )}
                  {shareState === 'read' && (
                    <>
                      <div className="text-[#93C5FD]">
                        ✓ Teammate loaded context + Mode B hotfix patch!
                      </div>
                      <div className="text-[#93C5FD]">
                        → Remaining reads: 0 · Burning share record atomically...
                      </div>
                    </>
                  )}
                  {shareState === 'burned' && (
                    <>
                      <div className="text-[#FCA5A5]">
                        ✕ 404 — Share permanently burned and deleted.
                      </div>
                      <div className="text-[#94A3B8]">
                        Any second read attempt is rejected automatically. Zero lingering data.
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSimulateRead}
                  className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors"
                >
                  {shareState === 'active' ? (
                    <>
                      <Flame className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      <span>Simulate Teammate Read</span>
                    </>
                  ) : shareState === 'read' ? (
                    <>
                      <Clock className="h-3.5 w-3.5 text-[#475569]" />
                      <span>Try Second Read (Verify Burn)</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      <span>Reset Demo</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        </GridContainer>
      </section>

      {/* =====================================================================
          6. MULTI-DEVICE CONTINUITY + CLOSING CTA
         ===================================================================== */}
      <section className="py-20 lg:py-24 bg-[#F8FAFC]">
        <GridContainer>
          <div className="rounded-3xl border border-black/[0.12] bg-[#0B0F19] bg-dark-grid text-white overflow-hidden dark-card-glow grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center gap-6">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                  Web · Mobile · Desktop · IDE · CLI
                </span>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
                  Ready to stop copy-pasting between AI tools?
                </h2>
                <p className="text-sm sm:text-base text-[#94A3B8]">
                  Connect one Streamable HTTP MCP URL across Claude, Gemini, ChatGPT, Cursor,
                  Antigravity, and OpenCode in under 30 seconds.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <motion.a
                  href="/docs#install"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onNavigate('/docs', 'install');
                  }}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.985 }}
                  transition={SPRING}
                  className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#F1F5F9] px-5 py-3 text-sm font-semibold text-[#0F172A] transition-colors"
                >
                  <span>Open Setup Guide</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.a>

                <CopyButton
                  text={ENDPOINT_URL}
                  label="Copy MCP URL"
                  copiedLabel="Copied"
                  variant="dark"
                  className="rounded-xl px-5 py-3 text-sm"
                />
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full">
              <img
                src={multiDeviceImg}
                alt="SwitchConvo continuity across mobile, desktop, and IDE"
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F19] via-[#0B0F19]/20 to-transparent hidden lg:block" />
            </div>
          </div>
        </GridContainer>
      </section>
    </div>
  );
}
