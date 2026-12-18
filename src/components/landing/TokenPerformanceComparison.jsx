import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, FileCode2, Filter, Search, X } from 'lucide-react';
import GridContainer from '../GridContainer';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.15 };

const SCENARIOS = [
  {
    id: 'debug',
    label: 'Quick Debug',
    turns: '15 turns',
    otherTotal: 18400,
    switchTotal: 1650,
    savedPct: 91,
    otherBreakdown: [
      { label: 'Terminal & tool logs', tokens: 7800, tone: 'bg-[#64748B]' },
      { label: 'Global memory / past chats', tokens: 5200, tone: 'bg-[#94A3B8]' },
      { label: 'Re-explaining context', tokens: 5400, tone: 'bg-[#CBD5E1]' }
    ],
    switchBreakdown: [
      { label: 'Scoped recent turns (max_turns)', tokens: 750, tone: 'bg-[#0F172A]' },
      { label: 'Pinned code files & diffs', tokens: 650, tone: 'bg-[#1D4ED8]' },
      { label: 'Decisions + open question', tokens: 250, tone: 'bg-[#1D4ED8]' }
    ]
  },
  {
    id: 'sprint',
    label: 'Feature Build',
    turns: '40 turns',
    otherTotal: 42000,
    switchTotal: 2850,
    savedPct: 93,
    otherBreakdown: [
      { label: 'Full transcript & stale diffs', tokens: 19500, tone: 'bg-[#64748B]' },
      { label: 'Global memory / RAG dump', tokens: 11200, tone: 'bg-[#94A3B8]' },
      { label: 'Repo re-scans & clarifications', tokens: 11300, tone: 'bg-[#CBD5E1]' }
    ],
    switchBreakdown: [
      { label: 'Scoped recent turns (max_turns)', tokens: 1200, tone: 'bg-[#0F172A]' },
      { label: 'Pinned code files & diffs', tokens: 1250, tone: 'bg-[#1D4ED8]' },
      { label: 'Decisions + open question', tokens: 400, tone: 'bg-[#1D4ED8]' }
    ]
  },
  {
    id: 'refactor',
    label: 'Deep Refactor',
    turns: '80 turns',
    otherTotal: 86500,
    switchTotal: 4100,
    savedPct: 95,
    otherBreakdown: [
      { label: 'Long history & dead branches', tokens: 44000, tone: 'bg-[#64748B]' },
      { label: 'Cross-project memory bleed', tokens: 19500, tone: 'bg-[#94A3B8]' },
      { label: 'Follow-up clarifications', tokens: 23000, tone: 'bg-[#CBD5E1]' }
    ],
    switchBreakdown: [
      { label: 'Scoped recent turns (max_turns)', tokens: 1650, tone: 'bg-[#0F172A]' },
      { label: 'Pinned code files & diffs', tokens: 1900, tone: 'bg-[#1D4ED8]' },
      { label: 'Decisions + open question', tokens: 550, tone: 'bg-[#1D4ED8]' }
    ]
  }
];

const MECHANISMS = [
  {
    icon: Filter,
    title: 'Active Conversation Only',
    tag: 'Scoped',
    body: 'Global memory tools can pull unrelated past chats into every prompt. SwitchConvo keeps each handoff strictly scoped to the current thread.'
  },
  {
    icon: FileCode2,
    title: 'Pinned Files & Decisions',
    tag: 'Structured',
    body: 'Instead of pasting long trial-and-error logs, SwitchConvo attaches the relevant code files, schemas, and agreed decisions directly to the slot.'
  },
  {
    icon: Search,
    title: 'Metadata Search + max_turns',
    tag: 'Compact',
    body: 'search_conversations previews slot titles, tags, and open questions without loading full transcripts, and max_turns caps recent turns.'
  }
];

function fmt(n) {
  return n.toLocaleString('en-US');
}

export default function TokenPerformanceComparison() {
  const [scenarioId, setScenarioId] = useState('sprint');
  const sc = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[1];
  const switchScalePct = Math.max(6, Math.round((sc.switchTotal / sc.otherTotal) * 100));

  return (
    <section id="token-performance" className="py-20 lg:py-24 bg-white border-b border-slate-200/90">
      <GridContainer className="space-y-12">
        {/* Header + Scenario Selector */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
              Context Efficiency
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
              Send only what the next tool needs.
            </h2>
            <p className="text-base text-[#475569]">
              Illustrative comparison of input tokens when moving a session between IDEs, CLI
              tools, web apps, and AI chats. Actual usage varies by chat length and file size.
            </p>
          </div>

          <div className="inline-flex self-start rounded-xl border border-slate-200/90 bg-white p-1 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            {SCENARIOS.map((item) => {
              const active = scenarioId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenarioId(item.id)}
                  className={`relative rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="token-scenario-pill"
                      transition={SPRING}
                      className="absolute inset-0 rounded-lg bg-[#0F172A]"
                    />
                  )}
                  <span className="relative z-10">
                    <span>{item.label}</span>
                    <span
                      className={`ml-1.5 font-mono text-[11px] ${
                        active ? 'text-white/70' : 'text-[#64748B]'
                      }`}
                    >
                      {item.turns}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Side-by-Side Comparison Cards */}
        <AnimatePresence mode="wait">
          <motion.div
            key={sc.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            {/* LEFT CARD: Full Transcript / Global Memory */}
            <div className="rounded-xl border border-slate-200/90 bg-white p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569]">
                      <X className="h-4 w-4 text-[#94A3B8]" strokeWidth={2.2} />
                      <span>Copy-Paste or Global Memory</span>
                    </div>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Full transcripts, noisy logs, or unrelated history
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#475569]">
                      ~{fmt(sc.otherTotal)}
                    </div>
                    <div className="font-mono text-[11px] text-[#64748B]">est. input tokens</div>
                  </div>
                </div>

                {/* Stacked Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span>Illustrative prompt footprint</span>
                    <span className="font-mono">100% baseline</span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 gap-0.5">
                    {sc.otherBreakdown.map((seg) => (
                      <motion.div
                        key={seg.label}
                        initial={false}
                        animate={{ width: `${(seg.tokens / sc.otherTotal) * 100}%` }}
                        transition={{ duration: 0.45, ease: EASE }}
                        className={`h-full ${seg.tone}`}
                      />
                    ))}
                  </div>
                </div>

                {/* Breakdown Rows */}
                <div className="divide-y divide-black/[0.06] border-t border-slate-200/70">
                  {sc.otherBreakdown.map((seg) => (
                    <div key={seg.label} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="inline-flex items-center gap-2.5 text-[#475569]">
                        <span className={`h-2 w-2 rounded-full ${seg.tone}`} />
                        <span>{seg.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-xs text-[#64748B]">
                        ~{fmt(seg.tokens)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 px-4 py-2.5 text-xs text-[#64748B] flex items-center justify-between">
                <span>Scope: Full chat + unrelated memory</span>
                <span className="font-mono">High noise</span>
              </div>
            </div>

            {/* RIGHT CARD: SwitchConvo Scoped Slot */}
            <div className="rounded-xl border-2 border-[#1D4ED8]/25 bg-white p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-[0_12px_36px_rgba(37,99,235,0.06)]">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                      <Check className="h-4 w-4 text-[#1D4ED8]" strokeWidth={2.5} />
                      <span>SwitchConvo MCP Slot</span>
                    </div>
                    <p className="mt-1 text-xs text-[#475569]">
                      Scoped recent turns + pinned code files + decisions
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#0F172A]">
                      ~{fmt(sc.switchTotal)}
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
                      ~{sc.savedPct}% smaller payload
                    </div>
                  </div>
                </div>

                {/* Same-Scale Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#475569]">
                    <span>Same-scale prompt footprint</span>
                    <span className="font-mono text-[#1D4ED8] font-medium">
                      ~{100 - sc.savedPct}% of baseline
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      initial={false}
                      animate={{ width: `${switchScalePct}%` }}
                      transition={{ duration: 0.45, ease: EASE }}
                      className="h-full rounded-full bg-[#1D4ED8]"
                    />
                  </div>
                </div>

                {/* Breakdown Rows */}
                <div className="divide-y divide-black/[0.06] border-t border-slate-200/70">
                  {sc.switchBreakdown.map((seg) => (
                    <div key={seg.label} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="inline-flex items-center gap-2.5 text-[#0F172A]">
                        <span className={`h-2 w-2 rounded-full ${seg.tone}`} />
                        <span>{seg.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#0F172A]">
                        ~{fmt(seg.tokens)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#EFF6FF] border border-[#1D4ED8]/15 px-4 py-2.5 text-xs text-[#1E40AF] flex items-center justify-between">
                <span>Scope: Active thread + pinned files only</span>
                <span className="font-mono font-semibold">Isolated</span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* 3 Mechanism Bento Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {MECHANISMS.map((m, idx) => {
            const Icon = m.icon;
            return (
              <motion.div
                key={m.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT}
                transition={{ duration: 0.4, delay: idx * 0.06, ease: EASE }}
                className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F8FAFC] border border-slate-200/90 text-[#0F172A]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#64748B]">{m.tag}</span>
                </div>
                <h3 className="text-base font-semibold text-[#0F172A]">{m.title}</h3>
                <p className="text-sm leading-relaxed text-[#475569]">{m.body}</p>
              </motion.div>
            );
          })}
        </div>
      </GridContainer>
    </section>
  );
}
