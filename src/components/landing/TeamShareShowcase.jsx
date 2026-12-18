import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Flame,
  KeyRound,
  Lock,
  ShieldCheck,
  Users,
  XCircle
} from 'lucide-react';
import GridContainer from '../GridContainer';
import CopyButton from '../CopyButton';

const EASE = [0.22, 1, 0.36, 1];
const VIEWPORT = { once: true, amount: 0.12 };

const TEAM_PROBLEMS = [
  {
    id: 'file-save-autosync',
    badge: 'Team Vault · Zero Manual Grab',
    title: 'Teammate continues your work automatically—without you ever typing grab or share',
    shortDesc: 'Save a file in your IDE and SwitchConvo auto-syncs your git diff to your Shared Team Vault.',
    before:
      'A teammate needs to take over your feature branch while you are away or in meetings. You forgot to run a manual grab/share command, so they have no idea what uncommitted changes you were editing.',
    after:
      'Run the zero-dependency file-save watcher (npm run sync -- --team backend). Every Ctrl+S debounces, scrubs secrets/.env, and syncs your git branch + diff to the encrypted Team Vault. Any team member runs "switchconvo continue team:backend" anytime—no grab or share code needed.',
    senderCmd: 'npm run sync -- --team backend --token $SWITCHCONVO_TOKEN',
    receiverCmd: 'switchconvo continue team:backend',
    lifecycle: [
      'Alice creates team "backend" (create_team) & Bob joins once with sct_... invite code (join_team)',
      'Alice edits & saves src/payments.js → switchconvo-sync.js debounces 1.5s & POSTs to /api/sync',
      'Secret Firewall strips .env/keys, redacts API keys, and encrypts into team:tm_... vault (AES-256-GCM)',
      'Bob runs "switchconvo continue team:backend" → gets Alice’s live diff + branch + Safe Resume Protocol (outsiders get 403)'
    ]
  },
  {
    id: 'shift-handoff',
    badge: 'On-Call · Shift Handoff',
    title: 'Handing off a P1 production bug at the end of your shift',
    shortDesc: 'Skip the 20-minute Slack summary—transfer the exact investigation + WIP hotfix in 1 code.',
    before:
      'At 6 PM you are still investigating a production outage. You spend 20 minutes pasting stack traces, logs, and half-written fixes into Slack while the next on-call engineer still has to re-prompt their AI from zero.',
    after:
      'Run "switchconvo share prod-p1". SwitchConvo bundles your scrubbed investigation thread, failing diagnostics, and encrypted Mode B hotfix diff into a single burn-after-read code. The incoming engineer pastes one command and their AI IDE picks up right where you stopped.',
    senderCmd: 'switchconvo share prod-p1',
    receiverCmd: 'switchconvo continue share:sc_9f4a82c1_7e3b10d4',
    lifecycle: [
      'Alice (On-Call) runs share_conversation → generates sc_9f4a82c1_7e3b10d4 (60m TTL, 1 use)',
      'Bob (Next Shift) runs continue_conversation(share:sc_...) in Antigravity → loads context + Safe Resume Protocol',
      'Bob downloads bundled patch via GET /api/shares/sc_.../patch?format=raw → git apply --check',
      'Share permanently burned after 1 context read + 1 patch read — zero lingering links'
    ]
  },
  {
    id: 'unblock-teammate',
    badge: 'Pair Debugging · Mentoring',
    title: 'Senior engineer unblocking a teammate on another laptop',
    shortDesc: 'Send architectural decisions, pinned files, and a working diff without sharing accounts or pushing WIP branches.',
    before:
      'A teammate is stuck on a tricky OAuth or SQL bug. You solve the core issue locally in Claude Code, but explaining every nuance over chat or forcing a throwaway WIP branch wastes everyone’s time.',
    after:
      'Grab the thread + diff and share a multi-read code (e.g. burn_after_read: false, max_reads: 5) for your squad. Each teammate loads the exact decisions, code files, and scrubbed diff directly into their own Cursor, Claude, or Gemini session.',
    senderCmd: 'switchconvo share oauth-fix',
    receiverCmd: 'switchconvo continue share:sc_3c19e0b2_4a8d91f0',
    lifecycle: [
      'Senior dev grabs solution + Mode B diff (secrets & .env automatically stripped)',
      'Creates share code with policy: up to 5 reads · expires in 120 minutes',
      'Teammate resumes in their own account vault — zero access to sender’s other slots',
      'Safe Resume Protocol dry-runs patch locally and asks confirmation before applying'
    ]
  },
  {
    id: 'contractor-revoke',
    badge: 'Security · Instant Revoke',
    title: 'Sharing sensitive context with a contractor—or killing a mis-sent link',
    shortDesc: 'Zero account coupling, automatic burn-after-read, and instant owner-only revocation.',
    before:
      'Pasting code into shared docs, Gists, or Slack channels leaves sensitive architecture details sitting around forever—and if you paste it in the wrong channel, anyone can still read it.',
    after:
      'Every share code is AES-256-GCM encrypted at rest, expires automatically, and burns after its first read by default. Sent it to the wrong channel? Run "switchconvo revoke sc_..." to permanently destroy it immediately. Only the creator can revoke it.',
    senderCmd: 'switchconvo revoke sc_9f4a82c1_7e3b10d4',
    receiverCmd: 'Shared handoff code is invalid, expired, or has already been consumed.',
    lifecycle: [
      'Sender realizes code was posted in the wrong Slack channel',
      'Sender runs revoke_share("sc_9f4a82c1_7e3b10d4") → ownerId verified → deleted from Redis',
      'Any other user attempting revoke_share gets revoked: false (owner-only guard)',
      'Any subsequent continue_conversation or /patch fetch returns 404 immediately'
    ]
  }
];

const SHARE_GUARANTEES = [
  {
    icon: Flame,
    title: 'Burn-After-Read Default',
    desc: 'Allows 1 context read (+ 1 optional patch download), then permanently destroys the share from storage.'
  },
  {
    icon: Lock,
    title: 'Strict Vault Isolation',
    desc: 'Teammates only see the single shared snapshot—never your private slots, history, or account credentials.'
  },
  {
    icon: Clock,
    title: 'Configurable TTL & Read Caps',
    desc: 'Set expiration from 1 minute up to 24 hours (1440m), and optionally allow multi-read (up to 50 reads).'
  },
  {
    icon: Ban,
    title: 'Owner-Only Instant Revoke',
    desc: 'Cancel any active share code in one command with revoke_share—other accounts cannot tamper with it.'
  }
];

export default function TeamShareShowcase({ onNavigate }) {
  const [activeId, setActiveId] = useState(TEAM_PROBLEMS[0].id);
  const problem = TEAM_PROBLEMS.find((p) => p.id === activeId) || TEAM_PROBLEMS[0];

  return (
    <section id="team-share" className="py-20 lg:py-24 bg-[#F8FAFC] border-b border-slate-200/90">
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
              <Users className="h-3.5 w-3.5" />
              <span>Team Vault Auto-Sync &amp; Burn-After-Read Share</span>
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
              Continue a teammate&apos;s work automatically on file save—or share a 1-time code.
            </h2>
            <p className="text-base text-[#475569] leading-relaxed">
              Use a{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm font-semibold text-[#0F172A]">
                Shared Team Vault
              </code>{' '}
              with file-save auto-sync so teammates can run{' '}
              <code className="font-mono text-sm text-[#0F172A]">switchconvo continue team:&lt;slug&gt;</code>{' '}
              without manual grab/share—or mint an expiring burn-after-read{' '}
              <code className="font-mono text-sm text-[#0F172A]">sc_...</code> code for one-off handoffs.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/docs', 'project-handoff')}
            className="inline-flex items-center gap-1.5 self-start lg:self-end rounded-xl border border-slate-200 bg-white hover:border-black/[0.22] px-4 py-2.5 text-xs font-semibold text-[#0F172A] transition-colors"
          >
            <span>Explore Share Security Specs</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        {/* 4 Security & Control Guarantee Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SHARE_GUARANTEES.map((g, idx) => {
            const Icon = g.icon;
            return (
              <motion.div
                key={g.title}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT}
                transition={{ duration: 0.4, delay: idx * 0.05, ease: EASE }}
                className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F8FAFC] border border-slate-200/90 text-[#0F172A]">
                  <Icon className="h-4 w-4 text-[#1D4ED8]" />
                </div>
                <h3 className="text-sm font-semibold text-[#0F172A]">{g.title}</h3>
                <p className="text-xs leading-relaxed text-[#475569]">{g.desc}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Real-Life Team Problems Interactive Explorer */}
        <div className="space-y-6">
          <div>
            <h3 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0F172A]">
              Real-life team problems solved by Team Share
            </h3>
            <p className="text-sm text-[#475569] mt-1">
              Click any team scenario below to see the exact sender → teammate flow and burn-after-read lifecycle.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Scenario Selector (4 cols) */}
            <div className="lg:col-span-4 space-y-2.5">
              {TEAM_PROBLEMS.map((item) => {
                const active = item.id === problem.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={`w-full rounded-xl border p-4 text-left transition-all ${
                      active
                        ? 'bg-white border-[#1D4ED8]/35 shadow-[0_8px_24px_rgba(234,88,12,0.08)]'
                        : 'bg-white/60 border-slate-200/90 hover:bg-white hover:border-black/[0.16]'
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

            {/* Right: Detailed Before/After + Live Lifecycle (8 cols) */}
            <div className="lg:col-span-8 rounded-xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-[0_12px_36px_rgba(15,23,42,0.04)]">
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
                    <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
                        <XCircle className="h-4 w-4 text-[#94A3B8]" />
                        <span>Without Team Share</span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#475569]">{problem.before}</p>
                    </div>
                    <div className="rounded-xl border border-[#1D4ED8]/20 bg-[#F8FAFC]/70 p-4 space-y-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
                        <CheckCircle2 className="h-4 w-4 text-[#1D4ED8]" />
                        <span>With SwitchConvo Team Share</span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#334155]">{problem.after}</p>
                    </div>
                  </div>

                  {/* Dark Lifecycle Terminal */}
                  <div className="rounded-xl bg-[#0B0F19] border border-white/[0.10] p-5 text-white space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#93C5FD]">
                            1. Sender Command
                          </span>
                          <CopyButton
                            text={problem.senderCmd}
                            label="Copy"
                            copiedLabel="Copied"
                            variant="dark"
                            className="py-0.5 px-2 text-[10px]"
                          />
                        </div>
                        <div className="rounded-lg bg-black/60 border border-white/[0.08] px-3 py-2 font-mono text-xs text-white truncate">
                          &gt; {problem.senderCmd}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#93C5FD]">
                            2. Teammate / Result
                          </span>
                          <CopyButton
                            text={problem.receiverCmd}
                            label="Copy"
                            copiedLabel="Copied"
                            variant="dark"
                            className="py-0.5 px-2 text-[10px]"
                          />
                        </div>
                        <div className="rounded-lg bg-black/60 border border-white/[0.08] px-3 py-2 font-mono text-xs text-[#93C5FD] truncate">
                          {problem.receiverCmd}
                        </div>
                      </div>
                    </div>

                    {/* Step-by-Step Audit Trail */}
                    <div className="border-t border-white/[0.08] pt-3.5 space-y-2">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                        <KeyRound className="h-3 w-3 text-[#93C5FD]" />
                        <span>Encrypted Share Lifecycle</span>
                      </div>
                      <div className="space-y-1.5 font-mono text-xs">
                        {problem.lifecycle.map((line, i) => (
                          <div key={i} className="flex items-start gap-2 text-[#E2E8F0]">
                            <span className="text-[#93C5FD] shrink-0">0{i + 1}.</span>
                            <span>{line}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-[#94A3B8] pt-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#93C5FD] shrink-0" />
                      <span>
                        AES-256-GCM encrypted at rest · Secret Firewall active · Zero cross-vault leakage
                      </span>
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
