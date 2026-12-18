import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Command,
  GitBranch,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Wrench,
  Zap
} from 'lucide-react';
import GridContainer from '../GridContainer';
import CopyButton from '../CopyButton';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.1 };

const QUICK_COMMANDS = [
  {
    phrase: 'switchconvo grab',
    tool: 'grab_conversation',
    effect:
      'Snapshots ONLY this active conversation—recent turns, verbatim code files, decisions, and open question.'
  },
  {
    phrase: 'switchconvo grab auth-flow',
    tool: 'grab_conversation',
    effect:
      'Saves the thread into a named encrypted slot so you can juggle up to 50 parallel projects.'
  },
  {
    phrase: 'switchconvo continue',
    tool: 'continue_conversation',
    effect:
      'Resumes your most recently grabbed thread in the new AI with strict zero-memory-bleed isolation.'
  },
  {
    phrase: 'switchconvo continue auth-flow',
    tool: 'continue_conversation',
    effect:
      'Loads a specific named slot along with all pinned verbatim artifacts and revision history.'
  },
  {
    phrase: 'switchconvo search oauth',
    tool: 'search_conversations',
    effect:
      'Searches titles, tags, code snippets, and open questions across your vault without bloating context.'
  },
  {
    phrase: 'switchconvo list',
    tool: 'list_grabbed_conversations',
    effect:
      'Displays every active slot with revision count, platform lineage, artifact count, and expiration TTL.'
  },
  {
    phrase: 'switchconvo drop auth-flow',
    tool: 'drop_conversation',
    effect:
      'Permanently purges one slot from your encrypted vault (or say "switchconvo drop all" to wipe everything).'
  }
];

const USER_PLAYBOOKS = [
  {
    id: 'rate-limit',
    label: 'Rate-Limit Rescue',
    badge: 'Claude → Gemini',
    icon: Zap,
    scenario:
      'Hit a message cap mid-refactor in Claude and finish immediately in Gemini without copy-pasting 40 messages.',
    steps: [
      {
        actor: 'In Claude (Web / Desktop / iOS)',
        action: 'switchconvo grab checkout-fix',
        detail:
          'Packages your recent turns, verbatim code diffs, and decisions into AES-256-GCM encrypted slot checkout-fix (rev v1).'
      },
      {
        actor: 'Open Gemini (Web / Mobile)',
        action: 'switchconvo continue checkout-fix',
        detail:
          'Fetches only that encrypted thread. Unrelated chats and global profile memory are explicitly blocked.'
      },
      {
        actor: 'Keep Shipping Immediately',
        action: 'Ask your next question directly',
        detail:
          'Gemini already knows the exact variable names, decisions, and open bug—zero re-explaining required.'
      }
    ]
  },
  {
    id: 'multi-hop',
    label: 'Multi-Hop Coding Loop',
    badge: 'Claude → Gemini → IDE',
    icon: GitBranch,
    scenario:
      'Design in Claude, stress-test edge cases in Gemini, then pull the full conversation directly into Antigravity or Cursor.',
    steps: [
      {
        actor: 'Hop 1 · Claude',
        action: 'switchconvo grab oauth-v2',
        detail:
          'Creates revision v1 with handoffChain: ["claude"] and pins server/auth.js verbatim.'
      },
      {
        actor: 'Hop 2 · Gemini',
        action: 'switchconvo grab oauth-v2 in append mode',
        detail:
          'mode: "append" merges new turns, deduplicates decisions, updates modified files by name, and bumps to revision v2.'
      },
      {
        actor: 'Hop 3 · Antigravity / Cursor IDE',
        action: 'Attach switchconvo://slots/oauth-v2',
        detail:
          'Your IDE reads the clean revision lineage natively as an MCP resource so you can apply edits directly to your repo.'
      }
    ]
  },
  {
    id: 'mobile-sync',
    label: 'Desktop to Mobile Sync',
    badge: 'Zero-Copy Continuity',
    icon: Smartphone,
    scenario:
      'Step away from your desk mid-brainstorm and continue seamlessly on your phone using the exact same encrypted vault.',
    steps: [
      {
        actor: 'Same Identity = Same Vault',
        action: 'Sign in with Google or GitHub SSO',
        detail:
          'Your verified email hashes into an isolated bucket (acct_<sha256>) with a unique HKDF-SHA256 encryption key.'
      },
      {
        actor: 'Grab Before Locking Laptop',
        action: 'switchconvo grab',
        detail:
          'Stored encrypted in Upstash Redis with automatic TTL (default 24h, configurable up to 7 days).'
      },
      {
        actor: 'Resume on Phone',
        action: 'switchconvo continue',
        detail:
          'Works natively inside Claude iOS and Gemini Mobile over Streamable HTTP MCP—no browser extension needed.'
      }
    ]
  }
];

const TROUBLESHOOTING_ITEMS = [
  {
    issue: 'My second tool cannot see my grabbed slot',
    cause: 'Different Google or GitHub email used during OAuth sign-in.',
    fix: 'Sign out / reconnect the MCP server in the second tool and sign in with the exact same Google or GitHub email. Each email maps to its own isolated vault.'
  },
  {
    issue: 'My IDE only supports stdio MCP servers',
    cause: 'Older or local-only MCP clients do not support Streamable HTTP URLs natively.',
    fix: 'Bridge it using mcp-remote: set command to "npx" and args to ["-y", "mcp-remote", "https://switchconvo.cloud.run/mcp"].'
  },
  {
    issue: 'No browser opens in SSH or headless terminal',
    cause: 'OAuth 2.1 browser redirects require a local browser window.',
    fix: 'Mint a 90-day Personal Access Token via POST /oauth/personal-token and pass it as an Authorization: Bearer <token> header.'
  },
  {
    issue: '401 Unauthorized or expired session error',
    cause: 'Access token was revoked or connector cached an old server URL.',
    fix: 'Remove and re-add the SwitchConvo connector (or run /mcp in Claude Code) to trigger a fresh OAuth 2.1 handshake.'
  }
];

const FAQS = [
  {
    q: 'Does SwitchConvo transfer my global AI memory or other chats?',
    a: 'Never. grab_conversation instructs the source model to capture ONLY the active thread, and continue_conversation injects strict isolation directives so unrelated personal memory, bio facts, or previous chats are never mixed in.'
  },
  {
    q: 'How are my grabbed conversations encrypted and isolated?',
    a: 'Every user vault is encrypted at rest using AES-256-GCM (96-bit IV + 128-bit auth tag) with a unique per-account 256-bit key derived via HKDF-SHA256 from SWITCHCONVO_AUTH_SECRET. Raw Redis storage only holds ciphertext.'
  },
  {
    q: 'How long do saved conversation slots stay stored?',
    a: 'By default, slots expire automatically after 24 hours. You can customize ttl_hours per grab from 5 minutes (0.08h) up to 7 days (168h), or delete any slot immediately via drop_conversation or consume: true.'
  },
  {
    q: 'Do I need any Chrome extension or background desktop app?',
    a: 'No. SwitchConvo uses the native Remote Streamable HTTP MCP standard. Once you add the endpoint URL in your tool settings, it works across IDEs, CLI, web apps, and AI chats.'
  }
];

export default function UserWorkflowGuide() {
  const [activePlaybook, setActivePlaybook] = useState('rate-limit');
  const [openFaq, setOpenFaq] = useState(0);

  const currentPlaybook =
    USER_PLAYBOOKS.find((p) => p.id === activePlaybook) || USER_PLAYBOOKS[0];

  return (
    <>
      {/* Daily Commands & Playbooks */}
      <section
        id="workflow-guide"
        className="scroll-mt-32 py-16 lg:py-20 bg-white border-b border-slate-200/90"
      >
        <GridContainer className="space-y-12">
          {/* Section Heading */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.45, ease: EASE }}
            className="space-y-2.5 max-w-2xl"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
              <Command className="h-3.5 w-3.5" />
              <span>Daily Commands &amp; Workflows</span>
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
              Natural commands. Zero friction.
            </h2>
            <p className="text-base text-[#475569]">
              Once connected, you never touch JSON or settings again—just speak naturally inside
              Claude, Gemini, ChatGPT, your IDE, or CLI.
            </p>
          </motion.div>

          {/* 1. Interactive Daily Workflow Playbooks */}
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-1.5">
              {USER_PLAYBOOKS.map((pb) => {
                const Icon = pb.icon;
                const isSelected = activePlaybook === pb.id;
                return (
                  <button
                    key={pb.id}
                    type="button"
                    onClick={() => setActivePlaybook(pb.id)}
                    className={`relative flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                      isSelected ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="playbook-pill"
                        transition={SPRING}
                        className="absolute inset-0 rounded-xl bg-[#0F172A]"
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4" />
                    <span className="relative z-10">{pb.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-6 sm:p-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentPlaybook.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="space-y-6"
                >
                  <div className="border-b border-slate-200/90 pb-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-lg font-semibold text-[#0F172A]">
                        {currentPlaybook.label}
                      </h3>
                      <span className="rounded-full bg-[#1D4ED8]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#1D4ED8]">
                        {currentPlaybook.badge}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#475569]">{currentPlaybook.scenario}</p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {currentPlaybook.steps.map((step, i) => (
                      <div
                        key={step.actor}
                        className="relative rounded-xl border border-slate-200/90 bg-white p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#0F172A] font-mono text-xs font-semibold text-white">
                              {i + 1}
                            </span>
                            <span className="text-[11px] font-medium text-[#64748B]">
                              {step.actor}
                            </span>
                          </div>
                          <div className="mt-3 rounded-lg bg-[#EFF6FF] border border-[#1D4ED8]/20 px-3 py-2 font-mono text-xs font-semibold text-[#1D4ED8]">
                            {step.action}
                          </div>
                          <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
                            {step.detail}
                          </p>
                        </div>
                        {i < currentPlaybook.steps.length - 1 && (
                          <div className="hidden md:flex justify-end text-[#94A3B8]">
                            <ArrowRight className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* 2. Copyable Command Cheat Sheet */}
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/90 bg-[#F8FAFC] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#1D4ED8]" />
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Everyday Command Cheat Sheet
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Click any phrase to copy
              </span>
            </div>

            <div className="divide-y divide-black/[0.06]">
              {QUICK_COMMANDS.map((cmd) => (
                <div
                  key={cmd.phrase}
                  className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded-lg bg-[#EFF6FF] border border-[#1D4ED8]/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1D4ED8]">
                        {cmd.phrase}
                      </code>
                      <span className="inline-flex items-center gap-1 rounded-md bg-black/[0.045] px-2 py-0.5 font-mono text-[10px] text-[#475569]">
                        <Terminal className="h-2.5 w-2.5" />
                        {cmd.tool}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">{cmd.effect}</p>
                  </div>
                  <CopyButton
                    text={cmd.phrase}
                    label="Copy"
                    copiedLabel="Copied"
                    className="self-start sm:self-center shrink-0"
                  />
                </div>
              ))}
            </div>
          </div>
        </GridContainer>
      </section>

      {/* Troubleshooting & FAQ */}
      <section
        id="troubleshooting"
        className="scroll-mt-32 py-16 lg:py-20 bg-[#F8FAFC] border-b border-slate-200/90"
      >
        <GridContainer className="space-y-10">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0F172A]">
              <Wrench className="h-3.5 w-3.5" />
              <span>Troubleshooting &amp; FAQ</span>
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
              Common setup fixes &amp; answers.
            </h2>
            <p className="text-base text-[#475569]">
              Quick solutions if a client isn&apos;t connecting or a slot isn&apos;t showing up.
            </p>
          </div>

          {/* 4 Common Setup Fix Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {TROUBLESHOOTING_ITEMS.map((item) => (
              <div
                key={item.issue}
                className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-[#475569] shrink-0 mt-0.5" />
                  <h3 className="text-sm font-semibold text-[#0F172A]">{item.issue}</h3>
                </div>
                <p className="text-xs text-[#64748B]">
                  <span className="font-medium text-[#475569]">Cause: </span>
                  {item.cause}
                </p>
                <div className="rounded-xl border border-[#1D4ED8]/20 bg-[#F8FAFC]/60 px-3.5 py-2.5 text-xs leading-relaxed text-[#0F172A]">
                  <strong className="font-semibold">Fix: </strong>
                  {item.fix}
                </div>
              </div>
            ))}
          </div>

          {/* FAQ Accordion */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-[#1D4ED8]" />
              <h3 className="text-base font-semibold tracking-[-0.015em] text-[#0F172A]">
                Frequently Asked Questions
              </h3>
            </div>

            <div className="space-y-2">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="overflow-hidden rounded-xl border border-slate-200/90 bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition-colors"
                    >
                      <span className="text-sm font-semibold text-[#0F172A]">{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#1D4ED8]' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={SPRING}
                          className="overflow-hidden"
                        >
                          <div className="border-t border-slate-200/70 px-5 py-3.5 text-xs sm:text-sm leading-relaxed text-[#475569]">
                            {item.a}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[#1D4ED8]/25 bg-[#F8FAFC]/60 px-4 py-3 text-xs text-[#0F172A]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <span>
                Want to inspect live server status or OAuth discovery metadata? Explore the API
                Reference below or visit <code className="font-mono font-semibold">/api/health</code>.
              </span>
            </div>
          </div>
        </GridContainer>
      </section>
    </>
  );
}
