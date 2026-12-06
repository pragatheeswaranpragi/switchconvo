import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, KeyRound, Lock } from 'lucide-react';
import GridContainer from '../GridContainer';
import { BrandIcon } from '../BrandLogos';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.15 };

const SOURCES = ['Claude Code', 'Antigravity', 'OpenCode', 'Cursor'];
const TARGETS = ['Antigravity', 'OpenCode', 'Claude Code', 'Gemini'];

export default function HowItWorksVisual() {
  const [sourceAi, setSourceAi] = useState('Claude Code');
  const [targetAi, setTargetAi] = useState('Antigravity');

  return (
    <section id="how-it-works" className="py-20 sm:py-28">
      <GridContainer className="space-y-12">
        {/* Header + Sliding Route Switchers */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.55, ease: EASE }}
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
        >
          <div className="space-y-2.5 max-w-2xl">
            <div className="font-mono text-xs font-medium uppercase tracking-wider text-[#86868B]">
              How It Works
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#1D1D1F]">
              Two commands. Full revision lineage.
            </h2>
            <p className="text-base text-[#6E6E73]">
              Snapshot only the active sprint in one agent, encrypt it in your per-email vault, and
              continue in another without touching your clipboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <div className="inline-flex rounded-xl bg-black/[0.05] p-1">
              {SOURCES.map((ai) => {
                const active = sourceAi === ai;
                return (
                  <button
                    key={ai}
                    type="button"
                    onClick={() => setSourceAi(ai)}
                    className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="how-source-slider"
                        transition={SPRING}
                        className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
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

            <ArrowRight className="h-4 w-4 text-[#86868B]" />

            <div className="inline-flex rounded-xl bg-black/[0.05] p-1">
              {TARGETS.map((ai) => {
                const active = targetAi === ai;
                return (
                  <button
                    key={ai}
                    type="button"
                    onClick={() => setTargetAi(ai)}
                    className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active ? 'text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="how-target-slider"
                        transition={SPRING}
                        className="absolute inset-0 rounded-lg bg-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.16)]"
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
        </motion.div>

        {/* Open 3-Column Editorial Flow */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {/* STEP 1 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.5, delay: 0, ease: EASE }}
            className="border-t border-black/[0.10] pt-6 space-y-4"
          >
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#86868B]">01</span>
              <span className="text-[#6E6E73]">grab_conversation</span>
            </div>
            <div className="flex items-center gap-2 text-lg font-semibold text-[#1D1D1F]">
              <BrandIcon name={sourceAi} className="h-4 w-4" />
              <span>Grab in {sourceAi}</span>
            </div>
            <div className="rounded-xl bg-[#1D1D1F] px-4 py-3 font-mono text-xs text-[#F5F5F7]">
              convo grab this as <span className="underline decoration-white/35">auth-flow</span>
            </div>
            <p className="text-sm leading-relaxed text-[#6E6E73]">
              Captures recent turns, verbatim code artifacts, agreed decisions, and the exact open
              question. Supports <code className="font-mono text-[#1D1D1F]">mode: append</code> for
              multi-hop <code className="font-mono text-[#1D1D1F]">v1 → v2 → v3</code> lineage.
            </p>
          </motion.div>

          {/* STEP 2 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
            className="border-t border-black/[0.10] pt-6 space-y-4"
          >
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#86868B]">02</span>
              <span className="text-[#1D1D1F] font-medium">18ms Upstash KV</span>
            </div>
            <div className="flex items-center gap-2 text-lg font-semibold text-[#1D1D1F]">
              <Lock className="h-4 w-4 text-[#6E6E73]" />
              <span>Encrypt Per-Email Vault</span>
            </div>
            <div className="rounded-xl bg-white border border-black/[0.08] px-4 py-3 font-mono text-xs text-[#1D1D1F] space-y-1">
              <div className="flex items-center gap-1.5 font-medium">
                <KeyRound className="h-3.5 w-3.5 text-[#6E6E73]" />
                <span>HKDF-SHA256 → AES-256-GCM</span>
              </div>
              <div className="text-[11px] text-[#86868B]">acct_&lt;sha256(email)&gt;</div>
            </div>
            <p className="text-sm leading-relaxed text-[#6E6E73]">
              Zero plaintext on disk. Atomic <code className="font-mono text-[#1D1D1F]">SET NX EX</code>{' '}
              guards prevent replay across instances, with 50 slots/user and auto-expiring TTLs (5m
              to 7d).
            </p>
          </motion.div>

          {/* STEP 3 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.5, delay: 0.16, ease: EASE }}
            className="border-t border-black/[0.10] pt-6 space-y-4"
          >
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#86868B]">03</span>
              <span className="text-[#007AFF]">continue_conversation</span>
            </div>
            <div className="flex items-center gap-2 text-lg font-semibold text-[#1D1D1F]">
              <BrandIcon name={targetAi} className="h-4 w-4" />
              <span>Continue in {targetAi}</span>
            </div>
            <div className="rounded-xl bg-white border border-black/[0.08] px-4 py-3 font-mono text-xs text-[#1D1D1F]">
              convo continue <span className="text-[#007AFF]">auth-flow</span>
            </div>
            <p className="text-sm leading-relaxed text-[#6E6E73]">
              Delivers a strictly isolated continuation prompt — or attaches directly via{' '}
              <code className="font-mono text-[#1D1D1F]">switchconvo://slots/auth-flow</code> — so{' '}
              {targetAi} lands the exact edit on Turn 1.
            </p>
          </motion.div>
        </div>
      </GridContainer>
    </section>
  );
}
