import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Minus, X } from 'lucide-react';
import GridContainer from '../GridContainer';
import CopyButton from '../CopyButton';
import { BrandIcon } from '../BrandLogos';
import { ENDPOINT_URL } from '../../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.15 };

const COMPARISON_ROWS = [
  {
    feature: 'Claude Code, Antigravity & OpenCode Native MCP',
    copypaste: 'no',
    extension: 'no',
    switchconvo: 'yes'
  },
  {
    feature: '91% – 95% Token Reduction (Scoped Payload)',
    copypaste: 'no',
    extension: 'no',
    switchconvo: 'yes'
  },
  {
    feature: 'Verbatim Code Files, Diffs & Decisions',
    copypaste: 'partial',
    extension: 'partial',
    switchconvo: 'yes'
  },
  {
    feature: 'Zero Unrelated Global Memory Bleed',
    copypaste: 'yes',
    extension: 'no',
    switchconvo: 'yes'
  },
  {
    feature: 'Multi-User OAuth 2.1 + Per-Email AES-256-GCM',
    copypaste: 'no',
    extension: 'no',
    switchconvo: 'yes'
  },
  {
    feature: 'Multi-Hop Revision Lineage (v1 → v2 → v3)',
    copypaste: 'no',
    extension: 'no',
    switchconvo: 'yes'
  }
];

function StatusMark({ state }) {
  if (state === 'yes') {
    return <Check className="h-4 w-4 text-[#1D1D1F] mx-auto" strokeWidth={2.5} />;
  }
  if (state === 'partial') {
    return <Minus className="h-4 w-4 text-[#86868B] mx-auto" strokeWidth={2.2} />;
  }
  return <X className="h-4 w-4 text-[#D1D1D6] mx-auto" strokeWidth={2} />;
}

export default function WhySwitchConvo({ onNavigate }) {
  return (
    <section id="why-this" className="py-20 sm:py-28">
      <GridContainer className="space-y-14">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.55, ease: EASE }}
          className="space-y-2.5 max-w-2xl"
        >
          <div className="font-mono text-xs font-medium uppercase tracking-wider text-[#86868B]">
            Comparison
          </div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#1D1D1F]">
            Why native Streamable HTTP MCP wins.
          </h2>
        </motion.div>

        {/* Open Horizontal-Rule Comparison Table */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.55, ease: EASE }}
          className="overflow-x-auto"
        >
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-black/[0.10] text-xs font-medium text-[#86868B]">
                <th className="py-3.5 pr-4">Capability</th>
                <th className="py-3.5 px-4 text-center">Copy-Paste</th>
                <th className="py-3.5 px-4 text-center">Extensions</th>
                <th className="py-3.5 pl-4 text-center font-semibold text-[#1D1D1F]">
                  SwitchConvo
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="transition-colors hover:bg-black/[0.015]">
                  <td className="py-4 pr-4 font-medium text-[#1D1D1F]">{row.feature}</td>
                  <td className="py-4 px-4 text-center">
                    <StatusMark state={row.copypaste} />
                  </td>
                  <td className="py-4 px-4 text-center">
                    <StatusMark state={row.extension} />
                  </td>
                  <td className="py-4 pl-4 text-center">
                    <StatusMark state={row.switchconvo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>

        {/* Monochrome Dark CTA Band */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.55, ease: EASE }}
          className="rounded-2xl bg-[#1D1D1F] text-white p-8 sm:p-12 flex flex-col gap-6 md:flex-row md:items-center md:justify-between"
        >
          <div className="space-y-3 max-w-xl">
            <div className="flex items-center gap-4 text-xs text-[#A1A1A6]">
              {['Claude Code', 'Antigravity', 'OpenCode'].map((name) => (
                <span key={name} className="inline-flex items-center gap-1.5 font-medium text-white">
                  <BrandIcon name={name} className="h-4 w-4" />
                  <span>{name}</span>
                </span>
              ))}
            </div>
            <h3 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
              Connect Claude Code, Antigravity &amp; OpenCode in 30 seconds.
            </h3>
            <p className="text-sm text-[#A1A1A6]">
              One Streamable HTTP endpoint. Zero backend dependencies. Free-tier ready.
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
              className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-[#F5F5F7] px-6 py-2.5 text-sm font-medium text-[#1D1D1F] transition-colors"
            >
              <span>Open Setup Guide</span>
              <ArrowRight className="h-4 w-4" />
            </motion.a>

            <CopyButton
              text={ENDPOINT_URL}
              label="Copy MCP URL"
              copiedLabel="Copied"
              className="rounded-full bg-white/10 hover:bg-white/15 text-white border-white/15 px-5 py-2.5 text-sm"
            />
          </div>
        </motion.div>
      </GridContainer>
    </section>
  );
}
