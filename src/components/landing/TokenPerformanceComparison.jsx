import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Minus, X } from 'lucide-react';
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
    otherTime: '2.5 min',
    switchTime: '1.2 sec',
    otherAccuracy: '54%',
    quotaRunway: '11×',
    otherBreakdown: [
      { label: 'Noisy terminal & tool logs', tokens: 7800, tone: 'bg-[#6E6E73]' },
      { label: 'Global memory / past chats', tokens: 5200, tone: 'bg-[#AEAEB2]' },
      { label: 'Re-explaining & retry turns', tokens: 5400, tone: 'bg-[#D1D1D6]' }
    ],
    switchBreakdown: [
      { label: 'Scoped recent turns (max_turns)', tokens: 750, tone: 'bg-[#1D1D1F]' },
      { label: 'Pinned verbatim code artifacts', tokens: 650, tone: 'bg-[#007AFF]' },
      { label: 'Decisions + open question', tokens: 250, tone: 'bg-[#6E6E73]' }
    ]
  },
  {
    id: 'sprint',
    label: 'Feature Sprint',
    turns: '40 turns',
    otherTotal: 42000,
    switchTotal: 2850,
    savedPct: 93,
    otherTime: '6.0 min',
    switchTime: '1.2 sec',
    otherAccuracy: '38%',
    quotaRunway: '14×',
    otherBreakdown: [
      { label: 'Full transcript & stale diffs', tokens: 19500, tone: 'bg-[#6E6E73]' },
      { label: 'Global memory / RAG dump', tokens: 11200, tone: 'bg-[#AEAEB2]' },
      { label: 'Repo re-scans & correction turns', tokens: 11300, tone: 'bg-[#D1D1D6]' }
    ],
    switchBreakdown: [
      { label: 'Scoped recent turns (max_turns)', tokens: 1200, tone: 'bg-[#1D1D1F]' },
      { label: 'Pinned verbatim code artifacts', tokens: 1250, tone: 'bg-[#007AFF]' },
      { label: 'Decisions + open question', tokens: 400, tone: 'bg-[#6E6E73]' }
    ]
  },
  {
    id: 'refactor',
    label: 'Deep Refactor',
    turns: '80 turns',
    otherTotal: 86500,
    switchTotal: 4100,
    savedPct: 95,
    otherTime: '11.0 min',
    switchTime: '1.4 sec',
    otherAccuracy: '24%',
    quotaRunway: '21×',
    otherBreakdown: [
      { label: 'Bloated history & dead branches', tokens: 44000, tone: 'bg-[#6E6E73]' },
      { label: 'Cross-project memory bleed', tokens: 19500, tone: 'bg-[#AEAEB2]' },
      { label: 'Hallucination recovery & retries', tokens: 23000, tone: 'bg-[#D1D1D6]' }
    ],
    switchBreakdown: [
      { label: 'Scoped recent turns (max_turns)', tokens: 1650, tone: 'bg-[#1D1D1F]' },
      { label: 'Pinned verbatim code artifacts', tokens: 1900, tone: 'bg-[#007AFF]' },
      { label: 'Decisions + open question', tokens: 550, tone: 'bg-[#6E6E73]' }
    ]
  }
];

const MECHANISMS = [
  {
    step: '01',
    title: 'Conversation-Only Firewall',
    metric: '0 wasted memory tokens',
    body: 'Global memory plugins inject unrelated past chats and profile facts into every prompt. SwitchConvo enforces strict isolation so only the active thread crosses over.'
  },
  {
    step: '02',
    title: 'Pinned Artifacts & Decisions',
    metric: '0 retry turns',
    body: 'Instead of pasting 40 turns of trial-and-error logs, SwitchConvo pins exact files, diffs, SQL schemas, and agreed decisions so Turn 1 lands accurately.'
  },
  {
    step: '03',
    title: 'Metadata Search + max_turns',
    metric: 'Up to 95% smaller payload',
    body: 'search_conversations previews slot titles, tags, and open questions without loading full transcripts; max_turns caps context strictly to recent turns.'
  }
];

const BENCHMARKS = [
  {
    process: 'Manual Copy-Paste',
    tokens: '25,000 – 60,000+',
    latency: '3 – 6 min',
    bleed: 'Partial',
    runway: '1× baseline',
    highlight: false
  },
  {
    process: 'Global Memory / RAG MCP',
    tokens: '35,000 – 85,000+',
    latency: '2 – 8 sec',
    bleed: 'High bleed',
    runway: '0.8× (hits limits faster)',
    highlight: false
  },
  {
    process: 'SwitchConvo v2.1 MCP',
    tokens: '1,650 – 4,100',
    latency: '18ms KV · 1.2s total',
    bleed: '0% (isolated)',
    runway: '11× – 21× runway',
    highlight: true
  }
];

function fmt(n) {
  return n.toLocaleString('en-US');
}

export default function TokenPerformanceComparison() {
  const [scenarioId, setScenarioId] = useState('sprint');
  const sc = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[1];
  const savedTokens = sc.otherTotal - sc.switchTotal;
  const switchScalePct = Math.max(5, Math.round((sc.switchTotal / sc.otherTotal) * 100));

  return (
    <section
      id="token-performance"
      className="py-20 sm:py-28 bg-white border-y border-black/[0.07]"
    >
      <GridContainer className="space-y-14">
        {/* Header + Sliding macOS Segmented Control */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.55, ease: EASE }}
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
        >
          <div className="space-y-2.5 max-w-2xl">
            <div className="font-mono text-xs font-medium uppercase tracking-wider text-[#86868B]">
              Token Efficiency &amp; Performance
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#1D1D1F] leading-tight">
              Why SwitchConvo burns up to 95% fewer tokens.
            </h2>
            <p className="text-base text-[#6E6E73]">
              Compare the exact input token load when switching a live sprint between Claude Code,
              Antigravity, and OpenCode.
            </p>
          </div>

          <div className="inline-flex self-start rounded-xl bg-[#F5F5F7] p-1 border border-black/[0.06]">
            {SCENARIOS.map((item) => {
              const active = scenarioId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenarioId(item.id)}
                  className={`relative rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="token-scenario-slider"
                      transition={SPRING}
                      className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                    />
                  )}
                  <span className="relative z-10">
                    <span>{item.label}</span>
                    <span className="ml-1.5 font-mono text-[11px] text-[#86868B]">
                      {item.turns}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Open Borderless Key Numbers */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`kpi-${sc.id}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-8 py-6 border-y border-black/[0.07]"
          >
            <div>
              <div className="text-xs text-[#6E6E73]">Tokens Saved / Handoff</div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1D1D1F]">
                -{fmt(savedTokens)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E6E73]">Prompt Size Reduction</div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#007AFF]">
                {sc.savedPct}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E6E73]">Rate-Limit Runway</div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1D1D1F]">
                {sc.quotaRunway}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E6E73]">Vault Fetch Latency</div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1D1D1F]">
                18ms
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Clean Monochrome Side-by-Side Comparison */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.55, ease: EASE }}
          className="rounded-2xl border border-black/[0.08] overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-black/[0.08]"
        >
          {/* LEFT: OTHER PROCESSES */}
          <div className="p-7 sm:p-8 bg-[#FAFAFC] flex flex-col justify-between gap-7">
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6E6E73]">
                    <X className="h-4 w-4 text-[#86868B]" strokeWidth={2.3} />
                    <span>Other Processes</span>
                  </div>
                  <p className="mt-1 text-xs text-[#86868B]">
                    Copy-paste, full transcripts, or global memory MCPs
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#6E6E73]">
                    {fmt(sc.otherTotal)}
                  </div>
                  <div className="font-mono text-[11px] text-[#86868B]">input tokens</div>
                </div>
              </div>

              {/* Proportional Bar (100% Baseline — Neutral Graphite) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#86868B]">
                  <span>Prompt footprint</span>
                  <span className="font-mono">100% baseline</span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-black/[0.06] gap-0.5">
                  {sc.otherBreakdown.map((seg) => (
                    <motion.div
                      key={seg.label}
                      initial={false}
                      animate={{ width: `${(seg.tokens / sc.otherTotal) * 100}%` }}
                      transition={{ duration: 0.55, ease: EASE }}
                      className={`h-full ${seg.tone}`}
                    />
                  ))}
                </div>
              </div>

              {/* Clean Hairline Ledger */}
              <div className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {sc.otherBreakdown.map((seg) => (
                  <div key={seg.label} className="flex items-center justify-between py-3 text-sm">
                    <span className="inline-flex items-center gap-2.5 text-[#6E6E73]">
                      <span className={`h-2 w-2 rounded-full ${seg.tone}`} />
                      <span>{seg.label}</span>
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[#6E6E73]">
                      +{fmt(seg.tokens)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-black/[0.06] text-xs text-[#86868B]">
              <span>
                Time to edit: <strong className="font-mono text-[#6E6E73]">{sc.otherTime}</strong>
              </span>
              <span>
                Turn-1 accuracy:{' '}
                <strong className="font-mono text-[#6E6E73]">{sc.otherAccuracy}</strong>
              </span>
            </div>
          </div>

          {/* RIGHT: SWITCHCONVO MCP */}
          <div className="p-7 sm:p-8 bg-white flex flex-col justify-between gap-7">
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D1D1F]">
                    <Check className="h-4 w-4 text-[#007AFF]" strokeWidth={2.6} />
                    <span>SwitchConvo v2.1 MCP</span>
                  </div>
                  <p className="mt-1 text-xs text-[#6E6E73]">
                    Scoped turns + pinned verbatim artifacts only
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1D1D1F]">
                    {fmt(sc.switchTotal)}
                  </div>
                  <div className="font-mono text-[11px] font-semibold text-[#007AFF]">
                    -{sc.savedPct}% tokens
                  </div>
                </div>
              </div>

              {/* Same-Scale Proportional Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6E6E73]">
                  <span>Same-scale prompt footprint</span>
                  <span className="font-mono text-[#007AFF] font-medium">
                    {100 - sc.savedPct}% of baseline
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${switchScalePct}%` }}
                    transition={{ duration: 0.55, ease: EASE }}
                    className="h-full rounded-full bg-[#007AFF]"
                  />
                </div>
              </div>

              {/* Clean Hairline Ledger */}
              <div className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {sc.switchBreakdown.map((seg) => (
                  <div key={seg.label} className="flex items-center justify-between py-3 text-sm">
                    <span className="inline-flex items-center gap-2.5 text-[#1D1D1F]">
                      <span className={`h-2 w-2 rounded-full ${seg.tone}`} />
                      <span>{seg.label}</span>
                    </span>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#1D1D1F]">
                      {fmt(seg.tokens)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-black/[0.06] text-xs text-[#6E6E73]">
              <span>
                Time to edit:{' '}
                <strong className="font-mono text-[#1D1D1F]">{sc.switchTime}</strong>
              </span>
              <span>
                Turn-1 accuracy: <strong className="font-mono text-[#007AFF]">100%</strong> ·{' '}
                <strong className="font-mono text-[#1D1D1F]">0 bleed</strong>
              </span>
            </div>
          </div>
        </motion.div>

        {/* Open 3-Column Engineering Explanation */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pt-2">
          {MECHANISMS.map((m, idx) => (
            <motion.div
              key={m.step}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE }}
              className="space-y-2.5 border-t border-black/[0.08] pt-5"
            >
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-[#86868B]">{m.step}</span>
                <span className="text-[#1D1D1F] font-medium">{m.metric}</span>
              </div>
              <h3 className="text-base font-semibold text-[#1D1D1F]">{m.title}</h3>
              <p className="text-sm leading-relaxed text-[#6E6E73]">{m.body}</p>
            </motion.div>
          ))}
        </div>

        {/* Open Horizontal-Rule Benchmark Table */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="overflow-x-auto pt-2"
        >
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-black/[0.10] text-xs font-medium text-[#86868B]">
                <th className="py-3 pr-4">Handoff Process</th>
                <th className="py-3 px-4">Tokens / Handoff</th>
                <th className="py-3 px-4">Latency</th>
                <th className="py-3 px-4">Context Noise</th>
                <th className="py-3 pl-4 text-right">Quota Runway</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {BENCHMARKS.map((row) => (
                <tr key={row.process} className="transition-colors hover:bg-black/[0.015]">
                  <td className="py-4 pr-4 font-medium text-[#1D1D1F]">
                    <span className="inline-flex items-center gap-2">
                      {row.highlight ? (
                        <Check className="h-4 w-4 text-[#007AFF]" strokeWidth={2.5} />
                      ) : (
                        <Minus className="h-4 w-4 text-[#C7C7CC]" />
                      )}
                      <span className={row.highlight ? 'font-semibold' : 'text-[#6E6E73]'}>
                        {row.process}
                      </span>
                    </span>
                  </td>
                  <td
                    className={`py-4 px-4 font-mono text-xs tabular-nums ${
                      row.highlight ? 'font-semibold text-[#1D1D1F]' : 'text-[#86868B]'
                    }`}
                  >
                    {row.tokens}
                  </td>
                  <td className="py-4 px-4 font-mono text-xs text-[#6E6E73]">{row.latency}</td>
                  <td className="py-4 px-4 text-xs text-[#6E6E73]">{row.bleed}</td>
                  <td
                    className={`py-4 pl-4 text-right font-mono text-xs ${
                      row.highlight ? 'font-semibold text-[#007AFF]' : 'text-[#86868B]'
                    }`}
                  >
                    {row.runway}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      </GridContainer>
    </section>
  );
}
