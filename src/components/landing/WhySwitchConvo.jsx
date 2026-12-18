import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardX,
  Gauge,
  GitBranch,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  XCircle
} from 'lucide-react';
import GridContainer from '../GridContainer';
import CopyButton from '../CopyButton';
import { BrandIcon } from '../BrandLogos';
import { ENDPOINT_URL } from '../../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.12 };

const PROBLEMS_SOLVED = [
  {
    id: 'rate-limits',
    icon: Gauge,
    shortTitle: 'Hit a rate limit mid-task',
    shortSub: 'Switch tools without starting over',
    beforeTitle: 'Without SwitchConvo',
    beforeText:
      'You hit a message or token cap halfway through debugging and have to start a brand-new chat in another tool from scratch.',
    afterTitle: 'With SwitchConvo',
    afterText:
      'Save your current chat with one phrase and pick up right where you stopped in another connected IDE, CLI, web app, or AI chat.',
    visual: {
      type: 'flow',
      from: 'Claude Code',
      to: 'OpenCode',
      command: 'switchconvo grab → switchconvo continue',
      note: 'Recent turns, files & decisions carried over'
    }
  },
  {
    id: 'cross-tool',
    icon: Layers,
    shortTitle: 'Work split across IDE, CLI & chat',
    shortSub: 'One shared MCP across all four surfaces',
    beforeTitle: 'Without SwitchConvo',
    beforeText:
      'You brainstorm in Claude or Gemini web, edit code in Antigravity or Cursor, and run tasks in a CLI—each tool is stuck in its own silo.',
    afterTitle: 'With SwitchConvo',
    afterText:
      'Connect one Streamable HTTP MCP URL across your IDEs, CLI, web apps, and AI chats under the same account so conversations move with you.',
    visual: {
      type: 'surfaces',
      items: [
        { label: 'IDEs', tools: 'Antigravity · Cursor' },
        { label: 'CLI', tools: 'Claude Code · OpenCode' },
        { label: 'Web Apps', tools: 'Claude Web · Gemini Web' },
        { label: 'AI Chats', tools: 'Claude · Gemini · ChatGPT' }
      ]
    }
  },
  {
    id: 'copy-paste',
    icon: ClipboardX,
    shortTitle: 'Tired of manual copy-pasting',
    shortSub: 'No more pasting walls of old messages',
    beforeTitle: 'Without SwitchConvo',
    beforeText:
      'Copying chunks of old chats and files by hand takes minutes, misses earlier decisions, and still makes you re-explain what you want next.',
    afterTitle: 'With SwitchConvo',
    afterText:
      'Automatically packages recent turns, pinned code files, agreed decisions, and your current open question into one clean handoff.',
    visual: {
      type: 'chips',
      label: 'Included in every handoff slot',
      included: ['Recent turns', 'Pinned code files', 'Agreed decisions', 'Open question']
    }
  },
  {
    id: 'context-noise',
    icon: Sparkles,
    shortTitle: 'Old chats polluting your prompt',
    shortSub: 'Only this conversation—nothing else',
    beforeTitle: 'Without SwitchConvo',
    beforeText:
      'Always-on global memory plugins often pull in unrelated past projects or personal notes, adding noise and extra input tokens.',
    afterTitle: 'With SwitchConvo',
    afterText:
      'Every slot is strictly isolated. Only the conversation you explicitly grab is loaded into the next tool—never unrelated history.',
    visual: {
      type: 'isolation',
      allowed: ['Current active thread', 'Pinned files for this task'],
      blocked: ['Unrelated past chats', 'Other workspaces & global bio']
    }
  },
  {
    id: 'multi-hop',
    icon: GitBranch,
    shortTitle: 'Bouncing back and forth',
    shortSub: 'Keep continuity across multiple hops',
    beforeTitle: 'Without SwitchConvo',
    beforeText:
      'Complex tasks rarely move in one direction. Jumping from web chat to IDE to CLI and back quickly breaks your thread of decisions.',
    afterTitle: 'With SwitchConvo',
    afterText:
      'Use named slots (like "auth-flow") and append mode to build an ordered revision trail as you move back and forth between tools.',
    visual: {
      type: 'hops',
      steps: ['Claude (Plan)', 'Antigravity (Build)', 'OpenCode (Test)', 'Claude (Review)']
    }
  },
  {
    id: 'privacy',
    icon: ShieldCheck,
    shortTitle: 'Keeping code & chats private',
    shortSub: 'Encrypted storage with auto-expiry',
    beforeTitle: 'Without SwitchConvo',
    beforeText:
      'Moving context through temporary notes, paste bins, or browser extensions can leave sensitive code snippets sitting around unencrypted.',
    afterTitle: 'With SwitchConvo',
    afterText:
      'Your slots live in a per-email vault encrypted at rest with AES-256-GCM, protected by OAuth 2.1, and automatically expire after your chosen TTL.',
    visual: {
      type: 'security',
      badges: ['OAuth 2.1 SSO', 'Per-Email Vault', 'AES-256-GCM', 'Auto-TTL (5m–7d)']
    }
  }
];

function SolutionVisual({ visual }) {
  if (visual.type === 'flow') {
    return (
      <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-200/90 px-3 py-1.5 text-xs font-semibold text-[#0F172A]">
            <BrandIcon name={visual.from} className="h-4 w-4" />
            <span>{visual.from}</span>
          </span>
          <ArrowRight className="h-4 w-4 text-[#1D4ED8]" />
          <span className="inline-flex items-center gap-2 rounded-lg bg-white border border-[#1D4ED8]/25 px-3 py-1.5 text-xs font-semibold text-[#0F172A]">
            <BrandIcon name={visual.to} className="h-4 w-4" />
            <span>{visual.to}</span>
          </span>
        </div>
        <div className="rounded-lg bg-[#0B0F19] px-3.5 py-2 font-mono text-xs text-[#E2E8F0]">
          {visual.command}
        </div>
        <div className="text-[11px] text-[#475569]">{visual.note}</div>
      </div>
    );
  }

  if (visual.type === 'surfaces') {
    return (
      <div className="grid grid-cols-2 gap-2.5">
        {visual.items.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] px-3.5 py-2.5"
          >
            <div className="text-xs font-semibold text-[#0F172A]">{s.label}</div>
            <div className="text-[11px] text-[#64748B] mt-0.5">{s.tools}</div>
          </div>
        ))}
      </div>
    );
  }

  if (visual.type === 'chips') {
    return (
      <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-2.5">
        <div className="text-[11px] font-medium text-[#64748B]">{visual.label}</div>
        <div className="flex flex-wrap gap-2">
          {visual.included.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200/90 px-3 py-1.5 text-xs font-medium text-[#0F172A]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>{item}</span>
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (visual.type === 'isolation') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-[#1D4ED8]/20 bg-[#F8FAFC]/60 p-3.5 space-y-2">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
            Passed
          </div>
          {visual.allowed.map((item) => (
            <div key={item} className="flex items-center gap-1.5 text-xs text-[#0F172A]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-3.5 space-y-2">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
            Left Out
          </div>
          {visual.blocked.map((item) => (
            <div key={item} className="flex items-center gap-1.5 text-xs text-[#64748B]">
              <XCircle className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (visual.type === 'hops') {
    return (
      <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4">
        <div className="flex flex-wrap items-center gap-2">
          {visual.steps.map((step, i) => (
            <React.Fragment key={step}>
              <span className="rounded-lg bg-white border border-slate-200/90 px-2.5 py-1.5 text-xs font-medium text-[#0F172A]">
                {step}
              </span>
              {i < visual.steps.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4">
      <div className="flex flex-wrap gap-2">
        {visual.badges.map((badge) => (
          <span
            key={badge}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200/90 px-3 py-1.5 font-mono text-xs font-medium text-[#0F172A]"
          >
            <Lock className="h-3 w-3 text-[#1D4ED8]" />
            <span>{badge}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function WhySwitchConvo({ onNavigate }) {
  const [activeId, setActiveId] = useState(PROBLEMS_SOLVED[0].id);
  const activeItem = PROBLEMS_SOLVED.find((p) => p.id === activeId) || PROBLEMS_SOLVED[0];
  const ActiveIcon = activeItem.icon;

  return (
    <section id="why-this" className="py-20 lg:py-24 bg-white">
      <GridContainer className="space-y-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="space-y-3 max-w-2xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
            What It Solves
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
            Real everyday problems SwitchConvo solves.
          </h2>
          <p className="text-base text-[#475569]">
            Pick any scenario below to see what happens today versus how SwitchConvo handles it.
          </p>
        </motion.div>

        {/* Interactive Master-Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (5 cols): Clean Scannable Problem Selector */}
          <div className="lg:col-span-5 space-y-2">
            {PROBLEMS_SOLVED.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl p-4 text-left transition-all border ${
                    isActive
                      ? 'bg-white border-[#1D4ED8]/30 shadow-[0_8px_24px_rgba(37,99,235,0.07)]'
                      : 'bg-transparent border-transparent hover:bg-white/70 hover:border-slate-200/70'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        isActive
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-white border border-slate-200/90 text-[#475569]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold truncate ${
                          isActive ? 'text-[#0F172A]' : 'text-[#3F3F46]'
                        }`}
                      >
                        {item.shortTitle}
                      </div>
                      <div className="text-xs text-[#64748B] truncate mt-0.5">{item.shortSub}</div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      isActive ? 'text-[#1D4ED8] translate-x-0.5' : 'text-[#94A3B8]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right Column (7 cols): Focused Before -> After Detail Card */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-[0_12px_36px_rgba(17,17,17,0.04)]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeItem.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: EASE }}
                className="space-y-6"
              >
                {/* Selected Header */}
                <div className="flex items-center gap-3 border-b border-black/[0.07] pb-5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <ActiveIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                      {activeItem.shortTitle}
                    </h3>
                    <p className="text-xs text-[#64748B] mt-0.5">{activeItem.shortSub}</p>
                  </div>
                </div>

                {/* Before vs After Contrast */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Before */}
                  <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
                      <XCircle className="h-4 w-4 text-[#94A3B8]" />
                      <span>{activeItem.beforeTitle}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#475569]">
                      {activeItem.beforeText}
                    </p>
                  </div>

                  {/* After */}
                  <div className="rounded-xl border border-[#1D4ED8]/20 bg-[#EFF6FF]/60 p-4 space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
                      <CheckCircle2 className="h-4 w-4 text-[#1D4ED8]" />
                      <span>{activeItem.afterTitle}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#1E3A8A]">
                      {activeItem.afterText}
                    </p>
                  </div>
                </div>

                {/* Concrete Visual Preview */}
                <div className="space-y-2 pt-1">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                    How it looks in practice
                  </div>
                  <SolutionVisual visual={activeItem.visual} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Architectural Dark Closing CTA */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="rounded-xl border border-black/[0.12] bg-[#0B0F19] bg-dark-grid text-white p-8 sm:p-12 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="space-y-4 max-w-xl">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
              {['Claude Code', 'Antigravity', 'OpenCode', 'Cursor', 'Claude', 'Gemini'].map(
                (name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] px-2.5 py-1 font-medium text-white"
                  >
                    <BrandIcon name={name} className="h-3.5 w-3.5" />
                    <span>{name}</span>
                  </span>
                )
              )}
            </div>
            <h3 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
              Use one MCP across your IDEs, CLI, web apps, and AI chats.
            </h3>
            <p className="text-sm text-[#94A3B8]">
              One Streamable HTTP endpoint with OAuth 2.1, encrypted storage, and no backend
              dependencies.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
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
              className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#F1F5F9] px-5 py-3 text-sm font-medium text-[#0F172A] transition-colors"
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
        </motion.div>
      </GridContainer>
    </section>
  );
}
