import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, KeyRound, Lock, Layers, Terminal } from 'lucide-react';
import GridContainer from '../GridContainer';
import { BrandIcon } from '../BrandLogos';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.15 };

const SOURCES = ['Claude Code', 'Antigravity', 'OpenCode', 'Claude'];
const TARGETS = ['Antigravity', 'OpenCode', 'Cursor', 'Gemini'];

export default function HowItWorksVisual() {
  const [sourceAi, setSourceAi] = useState('Claude Code');
  const [targetAi, setTargetAi] = useState('Antigravity');

  return (
    <section id="how-it-works" className="py-20 sm:py-28 bg-white border-b border-black/[0.08]">
      <GridContainer className="space-y-12">
        {/* Centered Header + Interactive From/To Selector Bar */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
              How It Works
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#111111]">
              Save in one tool. Continue in another.
            </h2>
            <p className="text-base text-[#52525B]">
              Capture your active conversation from any IDE, CLI, web app, or AI chat, store it
              encrypted in your private vault, and pick it up elsewhere without copy-pasting.
            </p>
          </div>

          {/* Interactive From -> To Switcher */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-black/[0.08] bg-[#FAFAF9] p-2 self-start">
            <div className="inline-flex rounded-xl bg-white p-1 border border-black/[0.06]">
              {SOURCES.map((ai) => {
                const active = sourceAi === ai;
                return (
                  <button
                    key={ai}
                    type="button"
                    onClick={() => setSourceAi(ai)}
                    className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active ? 'text-white' : 'text-[#52525B] hover:text-[#111111]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="how-source-pill"
                        transition={SPRING}
                        className="absolute inset-0 rounded-lg bg-[#111111]"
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

            <ArrowRight className="h-4 w-4 text-[#71717A] mx-0.5" />

            <div className="inline-flex rounded-xl bg-white p-1 border border-black/[0.06]">
              {TARGETS.map((ai) => {
                const active = targetAi === ai;
                return (
                  <button
                    key={ai}
                    type="button"
                    onClick={() => setTargetAi(ai)}
                    className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active ? 'text-white' : 'text-[#52525B] hover:text-[#111111]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="how-target-pill"
                        transition={SPRING}
                        className="absolute inset-0 rounded-lg bg-[#2563EB]"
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

        {/* 3-Card Bento Flow */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* STEP 1 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.45, delay: 0, ease: EASE }}
            className="rounded-2xl border border-black/[0.08] bg-[#FAFAF9] p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#111111] font-mono text-xs font-semibold text-white">
                  01
                </span>
                <span className="font-mono text-[11px] text-[#71717A]">grab_conversation</span>
              </div>

              <div className="flex items-center gap-2 text-lg font-semibold text-[#111111]">
                <BrandIcon name={sourceAi} className="h-5 w-5" />
                <span>Save in {sourceAi}</span>
              </div>

              <div className="rounded-xl bg-[#111215] px-4 py-3 font-mono text-xs text-[#F4F4F5] flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                <span className="truncate">
                  switchconvo grab <span className="text-[#60A5FA]">auth-flow</span>
                </span>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#52525B]">
              Saves recent turns, pinned code files, agreed decisions, and the current open
              question. Use <code className="font-mono text-[#111111]">mode: append</code> to build
              multi-hop history across tools.
            </p>
          </motion.div>

          {/* STEP 2 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.45, delay: 0.08, ease: EASE }}
            className="rounded-2xl border border-black/[0.08] bg-[#FAFAF9] p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#059669] font-mono text-xs font-semibold text-white">
                  02
                </span>
                <span className="font-mono text-[11px] text-[#059669] font-medium">
                  Upstash Redis KV
                </span>
              </div>

              <div className="flex items-center gap-2 text-lg font-semibold text-[#111111]">
                <Lock className="h-5 w-5 text-[#059669]" />
                <span>Encrypt Per-Email Vault</span>
              </div>

              <div className="rounded-xl bg-white border border-black/[0.08] px-4 py-3 font-mono text-xs text-[#111111] space-y-1">
                <div className="flex items-center gap-1.5 font-medium">
                  <KeyRound className="h-3.5 w-3.5 text-[#059669]" />
                  <span>HKDF-SHA256 → AES-256-GCM</span>
                </div>
                <div className="text-[11px] text-[#71717A]">acct_&lt;sha256(email)&gt;</div>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#52525B]">
              Encrypted at rest with per-account keys and atomic{' '}
              <code className="font-mono text-[#111111]">SET NX EX</code> replay guards. Up to 50
              slots per user with configurable TTLs (5m to 7d).
            </p>
          </motion.div>

          {/* STEP 3 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.45, delay: 0.16, ease: EASE }}
            className="rounded-2xl border border-[#2563EB]/25 bg-[#EFF6FF]/50 p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] font-mono text-xs font-semibold text-white">
                  03
                </span>
                <span className="font-mono text-[11px] text-[#2563EB] font-medium">
                  continue_conversation
                </span>
              </div>

              <div className="flex items-center gap-2 text-lg font-semibold text-[#111111]">
                <BrandIcon name={targetAi} className="h-5 w-5" />
                <span>Continue in {targetAi}</span>
              </div>

              <div className="rounded-xl bg-white border border-[#2563EB]/20 px-4 py-3 font-mono text-xs text-[#111111] flex items-center gap-2">
                <Layers className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                <span className="truncate">
                  switchconvo continue <span className="text-[#2563EB] font-semibold">auth-flow</span>
                </span>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#52525B]">
              Returns a clean, isolated continuation prompt — or attaches directly via{' '}
              <code className="font-mono text-[#111111]">switchconvo://slots/auth-flow</code> — so{' '}
              {targetAi} has the right context from the start.
            </p>
          </motion.div>
        </div>
      </GridContainer>
    </section>
  );
}
