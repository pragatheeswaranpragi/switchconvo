import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Flame,
  GitBranch,
  KeyRound,
  Layers,
  Lock,
  MessageSquare,
  ShieldCheck,
  Terminal
} from 'lucide-react';
import GridContainer from '../GridContainer';
import { BrandIcon } from '../BrandLogos';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.15 };

const SOURCES = ['Claude Code', 'Antigravity', 'OpenCode', 'Claude'];
const TARGETS = ['Antigravity', 'OpenCode', 'Cursor', 'Gemini'];

const WORKFLOW_MODES = [
  {
    id: 'chat',
    label: 'Chat Handoff',
    icon: MessageSquare,
    subtitle: 'Move an active AI conversation between any two tools',
    step1Tool: 'grab_conversation',
    step1Cmd: 'switchconvo grab auth-flow',
    step1Desc:
      'Captures recent turns, pinned code files, agreed decisions, and your open question from this chat only. Use append mode for multi-hop chains.',
    step2Badge: 'Secret Firewall + Redis KV',
    step2Title: 'Scrub & Encrypt Vault',
    step2Line1: 'HKDF-SHA256 → AES-256-GCM',
    step2Line2: 'API keys redacted · Deflate -85% · acct_<sha256>',
    step2Desc:
      'Automatically redacts API keys, JWTs, and private keys before compressing and encrypting at rest with per-email isolation and auto-TTL (5m–7d).',
    step3Tool: 'continue_conversation',
    step3Cmd: 'switchconvo continue auth-flow',
    step3Desc:
      'Loads a strictly isolated continuation prompt—or attaches via switchconvo://slots/auth-flow—so the target tool resumes immediately with zero memory bleed.'
  },
  {
    id: 'project',
    label: 'IDE Project (Mode A/B)',
    icon: GitBranch,
    subtitle: 'Transfer git branch, touched files, task plan & uncommitted diffs',
    step1Tool: 'grab_conversation + workspace',
    step1Cmd: 'switchconvo grab project auth-v2',
    step1Desc:
      'Snapshots your git branch, base commit, touched files, task checklist, and diagnostics. For large diffs (Mode B), pipes raw git diff directly to POST /api/patches.',
    step2Badge: 'Direct Encrypted Patch API',
    step2Title: 'Strip .env & Encrypt Diff',
    step2Line1: 'POST /api/patches → patch_7k2m',
    step2Line2: '.env / *.pem / *.key stripped · .env.example kept',
    step2Desc:
      'Bypasses LLM token limits completely for byte-accurate diffs. Sensitive files and secrets are stripped automatically before AES-256-GCM encryption.',
    step3Tool: 'Safe Resume Protocol',
    step3Cmd: 'switchconvo continue auth-v2',
    step3Desc:
      'Same machine (Mode A)? Skips patch automatically. Remote machine (Mode B)? Downloads encrypted diff, dry-runs git apply --check, and asks confirmation first.'
  },
  {
    id: 'share',
    label: 'Teammate Share',
    icon: Flame,
    subtitle: 'Send an expiring, burn-after-read handoff to another account',
    step1Tool: 'share_conversation',
    step1Cmd: 'switchconvo share auth-flow',
    step1Desc:
      'Generates an encrypted, expiring share code (sc_...) bundling the conversation and optional Mode B patch. Choose burn-after-read (1 use) or up to 50 reads.',
    step2Badge: 'Atomic Burn-After-Read',
    step2Title: 'Zero Account Coupling',
    step2Line1: 'sc_9f4a... · 60m TTL · 1 use',
    step2Line2: 'Owner-only revoke_share anytime',
    step2Desc:
      'Teammates never access your private vault. Once context and optional patch are read, the share is permanently burned—or revoke it instantly anytime.',
    step3Tool: 'continue_conversation (share)',
    step3Cmd: 'switchconvo continue share:sc_9f4a',
    step3Desc:
      'Your teammate pastes one command in their own Claude, Gemini, Cursor, or Antigravity session and picks up the exact context + patch safely.'
  }
];

export default function HowItWorksVisual() {
  const [sourceAi, setSourceAi] = useState('Claude Code');
  const [targetAi, setTargetAi] = useState('Antigravity');
  const [modeId, setModeId] = useState('chat');

  const mode = WORKFLOW_MODES.find((m) => m.id === modeId) || WORKFLOW_MODES[0];

  return (
    <section id="how-it-works" className="py-20 lg:py-24 bg-white border-b border-slate-200/90">
      <GridContainer className="space-y-10">
        {/* Header + Interactive Mode & Tool Controls */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="space-y-6"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-3 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                How It Works
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
                Three steps. Three workflows. Zero friction.
              </h2>
              <p className="text-base text-[#475569]">
                Switch between <strong className="font-medium text-[#0F172A]">Chat Handoff</strong>,{' '}
                <strong className="font-medium text-[#0F172A]">IDE Project Patches</strong>, and{' '}
                <strong className="font-medium text-[#0F172A]">Teammate Shares</strong> below to see
                exactly what happens at every step.
              </p>
            </div>

            {/* Interactive From -> To Switcher */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-2 self-start">
              <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200/70">
                {SOURCES.map((ai) => {
                  const active = sourceAi === ai;
                  return (
                    <button
                      key={ai}
                      type="button"
                      onClick={() => setSourceAi(ai)}
                      className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="how-source-pill"
                          transition={SPRING}
                          className="absolute inset-0 rounded-lg bg-[#0F172A]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <BrandIcon name={ai} className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{ai}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <ArrowRight className="h-4 w-4 text-[#64748B] mx-0.5" />

              <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200/70">
                {TARGETS.map((ai) => {
                  const active = targetAi === ai;
                  return (
                    <button
                      key={ai}
                      type="button"
                      onClick={() => setTargetAi(ai)}
                      className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="how-target-pill"
                          transition={SPRING}
                          className="absolute inset-0 rounded-lg bg-[#1D4ED8]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <BrandIcon name={ai} className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{ai}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3-Workflow Mode Selector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {WORKFLOW_MODES.map((m) => {
                const Icon = m.icon;
                const active = m.id === modeId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeId(m.id)}
                    className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                      active ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="how-workflow-mode-pill"
                        transition={SPRING}
                        className="absolute inset-0 rounded-xl bg-[#0F172A] shadow-sm"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5" />
                      <span>{m.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 text-xs text-[#475569]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>{mode.subtitle}</span>
            </span>
          </div>
        </motion.div>

        {/* 3-Card Connected Pipeline */}
        <AnimatePresence mode="wait">
          <motion.div
            key={mode.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 relative"
          >
            {/* STEP 1 */}
            <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-6 flex flex-col justify-between gap-5 hover:border-black/[0.16] transition-colors">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F172A] font-mono text-xs font-semibold text-white">
                    01
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B]">{mode.step1Tool}</span>
                </div>

                <div className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
                  <BrandIcon name={sourceAi} className="h-5 w-5" />
                  <span>
                    {mode.id === 'share' ? `Share from ${sourceAi}` : `Save in ${sourceAi}`}
                  </span>
                </div>

                <div className="rounded-xl bg-[#0B0F19] px-4 py-3 font-mono text-xs text-[#F1F5F9] flex items-center gap-2 shadow-inner">
                  <Terminal className="h-3.5 w-3.5 text-[#60A5FA] shrink-0" />
                  <span className="truncate">{mode.step1Cmd}</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#475569]">{mode.step1Desc}</p>
            </div>

            {/* STEP 2 */}
            <div className="rounded-xl border border-[#1D4ED8]/20 bg-[#F8FAFC]/35 p-6 flex flex-col justify-between gap-5 hover:border-[#1D4ED8]/35 transition-colors">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] font-mono text-xs font-semibold text-white">
                    02
                  </span>
                  <span className="font-mono text-[11px] text-[#1D4ED8] font-medium">
                    {mode.step2Badge}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
                  <Lock className="h-5 w-5 text-[#1D4ED8]" />
                  <span>{mode.step2Title}</span>
                </div>

                <div className="rounded-xl bg-white border border-[#1D4ED8]/20 px-4 py-3 font-mono text-xs text-[#0F172A] space-y-1 shadow-[0_2px_8px_rgba(5,150,105,0.05)]">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <KeyRound className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                    <span className="truncate">{mode.step2Line1}</span>
                  </div>
                  <div className="text-[11px] text-[#475569] truncate">{mode.step2Line2}</div>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#475569]">{mode.step2Desc}</p>
            </div>

            {/* STEP 3 */}
            <div className="rounded-xl border border-[#1D4ED8]/25 bg-[#EFF6FF]/55 p-6 flex flex-col justify-between gap-5 hover:border-[#1D4ED8]/40 transition-colors">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] font-mono text-xs font-semibold text-white">
                    03
                  </span>
                  <span className="font-mono text-[11px] text-[#1D4ED8] font-medium">
                    {mode.step3Tool}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
                  <BrandIcon name={targetAi} className="h-5 w-5" />
                  <span>Continue in {targetAi}</span>
                </div>

                <div className="rounded-xl bg-white border border-[#1D4ED8]/25 px-4 py-3 font-mono text-xs text-[#0F172A] flex items-center gap-2 shadow-[0_2px_8px_rgba(37,99,235,0.06)]">
                  <Layers className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                  <span className="truncate font-medium text-[#1D4ED8]">{mode.step3Cmd}</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#475569]">{mode.step3Desc}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </GridContainer>
    </section>
  );
}
