import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Check,
  Minus,
  Sparkles,
  Wrench,
  X
} from 'lucide-react';
import SpotlightCard from '../SpotlightCard';
import CopyButton from '../CopyButton';
import { BrandBadge } from '../BrandLogos';
import { ENDPOINT_URL, SPRING_PHYSICS, VIEWPORT_CONFIG } from '../../data/switchconvoData';

const COMPARISON_ROWS = [
  {
    feature: 'iOS & Android Mobile Apps',
    copypaste: 'no',
    extension: 'no',
    switchconvo: 'yes'
  },
  {
    feature: 'Verbatim Code Files & Diffs',
    copypaste: 'partial',
    extension: 'partial',
    switchconvo: 'yes'
  },
  {
    feature: 'Zero Unrelated Memory Bleed',
    copypaste: 'yes',
    extension: 'no',
    switchconvo: 'yes'
  },
  {
    feature: 'AES-256-GCM Per-Email Vault',
    copypaste: 'no',
    extension: 'no',
    switchconvo: 'yes'
  },
  {
    feature: 'Multi-Hop Lineage (v1 → v2 → v3)',
    copypaste: 'no',
    extension: 'no',
    switchconvo: 'yes'
  },
  {
    feature: 'IDE Native MCP Resources',
    copypaste: 'no',
    extension: 'no',
    switchconvo: 'yes'
  }
];

const SPEED_BARS = [
  { label: 'Copy-Paste', time: '~6 min', pct: 100, color: 'bg-[#FF3B30]/75' },
  { label: 'Screenshots', time: '~2 min', pct: 58, color: 'bg-[#FF9500]/80' },
  { label: 'SwitchConvo', time: '1.2 sec', pct: 12, color: 'bg-gradient-to-r from-[#34C759] to-[#007AFF]' }
];

function StatusDot({ state }) {
  if (state === 'yes') {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#34C759]/15 text-[#1E7E34]">
        <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
      </span>
    );
  }
  if (state === 'partial') {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FF9500]/15 text-[#D97706]">
        <Minus className="h-3.5 w-3.5" strokeWidth={2.6} />
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/[0.05] text-[#86868B]">
      <X className="h-3.5 w-3.5" strokeWidth={2.4} />
    </span>
  );
}

export default function WhySwitchConvo({ onNavigate }) {
  return (
    <section id="why-this" className="relative py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
        {/* Visual Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="text-center max-w-2xl mx-auto"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#34C759]/12 border border-[#34C759]/25 px-3 py-1 text-xs font-semibold text-[#1E7E34]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Why SwitchConvo</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#1D1D1F] sm:text-5xl">
            Why native MCP wins.
          </h2>
        </motion.div>

        {/* Visual Comparison Matrix + Animated Handoff Speed Chart */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Matrix (8 cols) */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={SPRING_PHYSICS}
            className="lg:col-span-8"
          >
            <SpotlightCard hoverLift={false} className="overflow-hidden h-full">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-black/[0.07] bg-black/[0.02]">
                      <th className="px-5 py-4 font-semibold text-[#6E6E73]">Capability</th>
                      <th className="px-3 py-4 text-center font-medium text-[#86868B]">Copy-Paste</th>
                      <th className="px-3 py-4 text-center font-medium text-[#86868B]">Extensions</th>
                      <th className="px-4 py-4 text-center font-semibold text-[#0066CC] bg-[#007AFF]/[0.06]">
                        SwitchConvo
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.feature} className="hover:bg-black/[0.015] transition-colors">
                        <td className="px-5 py-3.5 font-medium text-[#1D1D1F]">{row.feature}</td>
                        <td className="px-3 py-3.5 text-center">
                          <StatusDot state={row.copypaste} />
                        </td>
                        <td className="px-3 py-3.5 text-center">
                          <StatusDot state={row.extension} />
                        </td>
                        <td className="px-4 py-3.5 text-center bg-[#007AFF]/[0.04]">
                          <StatusDot state={row.switchconvo} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* Animated Visual Speed Comparison Card (4 cols) */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ ...SPRING_PHYSICS, delay: 0.08 }}
            className="lg:col-span-4"
          >
            <SpotlightCard spotlightColor="rgba(52, 199, 89, 0.14)" className="p-6 h-full flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#6E6E73]">
                  Context Handoff Time
                </div>
                <div className="mt-1 text-2xl font-bold tracking-tight text-[#1D1D1F]">
                  300× Faster
                </div>
              </div>

              <div className="space-y-4">
                {SPEED_BARS.map((bar, i) => (
                  <div key={bar.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#1D1D1F]">{bar.label}</span>
                      <span className="font-mono font-semibold text-[#6E6E73]">{bar.time}</span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-black/[0.06] overflow-hidden">
                      <motion.div
                        initial={{ width: '0%' }}
                        whileInView={{ width: `${bar.pct}%` }}
                        viewport={VIEWPORT_CONFIG}
                        transition={{ duration: 0.9, delay: i * 0.12, ease: 'easeOut' }}
                        className={`h-full rounded-full ${bar.color}`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#34C759]/[0.09] border border-[#34C759]/25 px-3.5 py-2.5 text-center text-xs font-semibold text-[#1E7E34]">
                Zero formatting loss · Zero retries
              </div>
            </SpotlightCard>
          </motion.div>
        </div>

        {/* Visual Bridge CTA Card to Page 2 (/docs) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-b from-white via-[#F9FAFE] to-[#F3F6FD] border border-black/[0.06] border-t-white shadow-[0_28px_70px_rgba(15,23,42,0.08)]">
            <div aria-hidden="true" className="pointer-events-none absolute -left-16 top-1/2 -translate-y-1/2 h-56 w-56 rounded-full bg-[#D97757]/12 blur-[90px]" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 top-1/2 -translate-y-1/2 h-56 w-56 rounded-full bg-[#007AFF]/14 blur-[90px]" />

            <div className="relative z-10 flex flex-col items-center text-center px-6 py-12 sm:py-16 gap-6">
              {/* Floating Brand Logo Dock */}
              <div className="flex items-center justify-center gap-3">
                {['Claude', 'Gemini', 'ChatGPT', 'Cursor', 'Antigravity'].map((name) => (
                  <BrandBadge key={name} name={name} size="sm" />
                ))}
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#007AFF]/[0.08] border border-[#007AFF]/15 px-3.5 py-1 text-xs font-semibold text-[#0066CC]">
                <Wrench className="h-3.5 w-3.5" />
                <span>Next: Documentation & Setup</span>
              </span>

              <h3 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#1D1D1F] max-w-xl">
                Connect Claude, Gemini &amp; your IDE in 60 seconds.
              </h3>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <motion.a
                  href="/docs#install"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onNavigate('/docs', 'install');
                  }}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(0,122,255,0.32)] border border-white/25 transition-colors"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Open Setup Guide &amp; Docs</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.a>

                <CopyButton
                  text={ENDPOINT_URL}
                  label="Copy MCP URL"
                  copiedLabel="Endpoint Copied"
                  className="px-5 py-3.5 text-sm"
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
