import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Flame,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  XCircle
} from 'lucide-react';
import SpotlightCard from '../SpotlightCard';
import { BrandBadge, BrandIcon, SwitchConvoLogo } from '../BrandLogos';
import { VIEWPORT_CONFIG } from '../../data/switchconvoData';

const SILKY_EASE = [0.22, 1, 0.36, 1];

const PROBLEMS = [
  { id: 'rate-limit', label: 'Claude Code Limit → OpenCode', icon: Flame },
  { id: 'mobile-switch', label: 'Antigravity IDE → OpenCode CLI', icon: Smartphone },
  { id: 'memory-leak', label: 'Stop Context Pollution', icon: ShieldCheck }
];

const PACKETS = [
  { id: 'p1', label: 'Current 6 Turns', allowed: true },
  { id: 'p2', label: 'token.js (Verbatim)', allowed: true },
  { id: 'p3', label: 'Unrelated Past Chats', allowed: false },
  { id: 'p4', label: 'Global User Bio', allowed: false },
  { id: 'p5', label: 'Agreed Decisions', allowed: true },
  { id: 'p6', label: 'Other Workspaces', allowed: false }
];

export default function RealTimeProblems() {
  const [activeId, setActiveId] = useState('rate-limit');
  const [shieldRun, setShieldRun] = useState(0);

  return (
    <section id="problems" className="relative py-16 sm:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 flex justify-center">
        <div className="h-[320px] w-[520px] rounded-full bg-[#D97757]/[0.07] blur-[145px]" />
        <div className="h-[320px] w-[520px] rounded-full bg-[#007AFF]/[0.08] blur-[145px] -ml-16" />
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Compact Visual Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={{ duration: 0.55, ease: SILKY_EASE }}
          className="text-center max-w-2xl mx-auto"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-black/[0.06] px-3.5 py-1 text-xs font-semibold text-[#D92D20] shadow-[0_4px_12px_rgba(15,23,42,0.04)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Real-Time Problems Solved</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#1D1D1F] sm:text-5xl">
            Stop copy-pasting. Keep moving.
          </h2>
        </motion.div>

        {/* Smooth Interactive Problem Tabs */}
        <div className="mt-8 flex justify-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl sm:rounded-full bg-white/85 backdrop-blur-xl p-1.5 border border-black/[0.06] border-t-white shadow-[0_10px_28px_rgba(15,23,42,0.05)]">
            {PROBLEMS.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`relative inline-flex items-center gap-2 rounded-xl sm:rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                    active ? 'text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="problem-tab-pill"
                      transition={{ duration: 0.35, ease: SILKY_EASE }}
                      className="absolute inset-0 rounded-xl sm:rounded-full bg-[#007AFF] shadow-[0_6px_18px_rgba(0,122,255,0.28)]"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Side-by-Side Stage */}
        <div className="mt-8">
          <SpotlightCard hoverLift={false} className="overflow-hidden border-black/[0.06]">
            {/* SCENARIO 1: SIDE-BY-SIDE WITHOUT vs WITH SWITCHCONVO */}
            {activeId === 'rate-limit' && (
              <motion.div
                key="rate-limit"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: SILKY_EASE }}
                className="p-5 sm:p-8"
              >
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* LEFT SIDE: WITHOUT SWITCHCONVO */}
                  <div className="rounded-[26px] bg-gradient-to-b from-[#FFF8F7] to-[#FDF2F2] border border-[#FF3B30]/15 p-5 sm:p-6 flex flex-col justify-between gap-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#FF3B30]/20 px-3 py-1 text-xs font-semibold text-[#D92D20] shadow-sm">
                        <XCircle className="h-3.5 w-3.5" />
                        Without SwitchConvo
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#C2410C]">
                        ~6 min wasted
                      </span>
                    </div>

                    <div className="space-y-3">
                      {/* 1. Limit Blocked */}
                      <div className="rounded-2xl bg-white/95 border border-black/[0.06] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(15,23,42,0.03)]">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#1D1D1F]">
                          <span className="inline-flex items-center gap-2">
                            <BrandIcon name="Claude Code" className="h-4 w-4" />
                            <span>Claude Code Limit Hit</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#D92D20] bg-[#FF3B30]/10 px-2 py-0.5 rounded-full">
                            <AlertTriangle className="h-3 w-3" />
                            40 turns trapped
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {[82, 94, 62].map((w, i) => (
                            <motion.div
                              key={i}
                              animate={{ opacity: [0.35, 0.75, 0.35] }}
                              transition={{ duration: 2.6, delay: i * 0.3, repeat: Infinity, ease: 'easeInOut' }}
                              style={{ width: `${w}%` }}
                              className="h-2 rounded-full bg-[#FF3B30]/18"
                            />
                          ))}
                        </div>
                      </div>

                      {/* 2. Manual Copy-Paste Drag */}
                      <div className="rounded-2xl bg-white/95 border border-black/[0.06] px-4 py-3 flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[#6E6E73]">
                          Manual copy &amp; paste
                        </span>
                        <div className="flex items-center gap-1.5">
                          {['Chunk 1', 'Chunk 2', 'Chunk 3'].map((chunk, idx) => (
                            <motion.span
                              key={chunk}
                              animate={{ y: [0, -2.5, 0] }}
                              transition={{ duration: 2.6, delay: idx * 0.35, repeat: Infinity, ease: 'easeInOut' }}
                              className="rounded-lg bg-[#FF9500]/10 border border-[#FF9500]/22 px-2 py-1 font-mono text-[10px] font-medium text-[#B45309]"
                            >
                              {chunk}
                            </motion.span>
                          ))}
                        </div>
                      </div>

                      {/* 3. Broken Target Context */}
                      <div className="rounded-2xl bg-white/95 border border-black/[0.06] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(15,23,42,0.03)]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 font-semibold text-[#6E6E73]">
                            <BrandIcon name="OpenCode" className="h-4 w-4 opacity-50" />
                            <span>Fresh OpenCode Session</span>
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#D92D20]">
                            28% Context Kept
                          </span>
                        </div>
                        <div className="rounded-xl bg-black/[0.035] px-3 py-2 text-xs text-[#6E6E73] italic">
                          “Can you re-paste the schema &amp; earlier decisions?”
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-black/[0.06] overflow-hidden">
                          <motion.div
                            initial={{ width: '0%' }}
                            animate={{ width: '28%' }}
                            transition={{ duration: 0.9, ease: SILKY_EASE }}
                            className="h-full rounded-full bg-[#FF3B30]/80"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT SIDE: WITH SWITCHCONVO */}
                  <div className="rounded-[26px] bg-gradient-to-b from-[#F7FCF9] to-[#F1F8FE] border border-[#34C759]/25 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[0_14px_38px_rgba(0,122,255,0.06)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#34C759]/25 px-3 py-1 text-xs font-semibold text-[#1E7E34] shadow-sm">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        With SwitchConvo
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#1E7E34]">
                        1.2 sec · 100% Intact
                      </span>
                    </div>

                    <div className="space-y-3">
                      {/* 1. One-Phrase Grab */}
                      <div className="rounded-2xl bg-white border border-black/[0.06] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(15,23,42,0.03)]">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#1D1D1F]">
                          <span className="inline-flex items-center gap-2">
                            <BrandIcon name="Claude Code" className="h-4 w-4" />
                            <span>1. Claude Code</span>
                          </span>
                          <span className="rounded-full bg-[#007AFF]/[0.09] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#0066CC]">
                            “switchconvo grab”
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                          <span className="rounded-lg bg-[#D97757]/10 text-[#B45309] px-2 py-0.5 font-semibold">
                            6 turns
                          </span>
                          <span className="rounded-lg bg-[#007AFF]/10 text-[#0066CC] px-2 py-0.5 font-semibold">
                            token.js
                          </span>
                          <span className="rounded-lg bg-[#5856D6]/10 text-[#5856D6] px-2 py-0.5 font-semibold">
                            2 decisions
                          </span>
                        </div>
                      </div>

                      {/* 2. Silky Optical Transfer Conduit */}
                      <div className="rounded-2xl bg-white border border-[#34C759]/20 px-4 py-3 flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1E7E34] shrink-0">
                          <Lock className="h-3.5 w-3.5" />
                          AES-256 Vault
                        </span>
                        <div className="relative flex-1 h-1.5 rounded-full bg-black/[0.05] overflow-hidden">
                          <motion.div
                            animate={{ x: ['-40%', '140%'] }}
                            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                            className="absolute inset-y-0 w-2/5 rounded-full bg-gradient-to-r from-transparent via-[#34C759] to-[#007AFF]"
                          />
                        </div>
                        <span className="font-mono text-[10px] font-semibold text-[#0066CC] shrink-0">
                          18ms
                        </span>
                      </div>

                      {/* 3. Seamless Target Continuation */}
                      <div className="rounded-2xl bg-white border border-[#34C759]/25 p-4 space-y-2.5 shadow-[0_6px_18px_rgba(15,23,42,0.03)]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 font-semibold text-[#1D1D1F]">
                            <BrandIcon name="OpenCode" className="h-4 w-4" />
                            <span>2. OpenCode</span>
                          </span>
                          <span className="rounded-full bg-[#34C759]/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#1E7E34]">
                            “switchconvo continue”
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-[#007AFF]/[0.06] border border-[#007AFF]/12 px-3 py-2 font-mono text-[11px] text-[#1D1D1F]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0066CC]">
                            <Code2 className="h-3.5 w-3.5" />
                            token.js + decisions live
                          </span>
                          <span className="text-[#1E7E34] font-semibold">100%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-black/[0.06] overflow-hidden">
                          <motion.div
                            initial={{ width: '0%' }}
                            animate={{ width: '100%' }}
                            transition={{ duration: 1, ease: SILKY_EASE }}
                            className="h-full rounded-full bg-gradient-to-r from-[#34C759] to-[#007AFF]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* SCENARIO 2: CROSS-DEVICE CONTINUITY — Smooth Brand-Logo Device Sync */}
            {activeId === 'mobile-switch' && (
              <motion.div
                key="mobile-switch"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: SILKY_EASE }}
                className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
              >
                {/* Left Smooth Sync Diagram */}
                <div className="lg:col-span-7 relative rounded-[26px] bg-gradient-to-b from-[#FBFBFD] to-[#F2F6FC] border border-black/[0.05] p-6 sm:p-8 overflow-hidden">
                  <div className="flex items-center justify-between mb-6">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-black/[0.06] px-3 py-1 text-[11px] font-semibold text-[#0066CC] shadow-sm">
                      <span className="h-2 w-2 rounded-full bg-[#34C759] animate-pulse" />
                      Live Vault Sync · 0 Extensions
                    </span>
                    <span className="font-mono text-[11px] text-[#6E6E73]">Same SSO Account</span>
                  </div>

                  <div className="relative flex items-center justify-between py-6 px-2">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 440 80"
                      className="pointer-events-none absolute inset-x-10 top-1/2 -translate-y-1/2 h-16 w-[calc(100%-5rem)]"
                      preserveAspectRatio="none"
                    >
                      <path
                        id="deviceSyncArc"
                        d="M 10 40 C 120 8, 320 8, 430 40"
                        fill="none"
                        stroke="rgba(0,122,255,0.22)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <circle r="4.5" fill="#007AFF">
                        <animateMotion dur="2.6s" repeatCount="indefinite" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.42 0 0.58 1">
                          <mpath href="#deviceSyncArc" />
                        </animateMotion>
                      </circle>
                    </svg>

                    <div className="relative z-10 flex flex-col items-center gap-2">
                      <BrandBadge name="Antigravity" size="lg" active />
                      <span className="text-xs font-semibold text-[#1D1D1F]">Antigravity IDE</span>
                    </div>

                    <div className="relative z-10 flex flex-col items-center gap-2">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-black/[0.06] shadow-md">
                        <SwitchConvoLogo className="h-7 w-7" />
                      </div>
                      <span className="font-mono text-[10px] text-[#1E7E34] font-semibold">Upstash KV</span>
                    </div>

                    <div className="relative z-10 flex flex-col items-center gap-2">
                      <BrandBadge name="OpenCode" size="lg" active />
                      <span className="text-xs font-semibold text-[#1D1D1F]">OpenCode CLI</span>
                    </div>
                  </div>
                </div>

                {/* Right Steps */}
                <div className="lg:col-span-5 space-y-4">
                  <span className="inline-flex rounded-full bg-[#007AFF]/10 px-3 py-1 text-xs font-semibold text-[#0066CC]">
                    Claude Code · Antigravity · OpenCode · Mobile
                  </span>
                  <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#1D1D1F]">
                    Bounce between IDE &amp; CLI. Keep every diff.
                  </h3>
                  <div className="space-y-2.5">
                    {[
                      { brand: 'Antigravity', label: 'Antigravity Agentic IDE', sub: 'Grab architecture + verbatim files' },
                      { brand: 'Claude Code', label: 'Claude Code / Same SSO Vault', sub: 'Auto-links encrypted HKDF vault' },
                      { brand: 'OpenCode', label: 'OpenCode CLI / Gemini Mobile', sub: 'Continue refactoring immediately' }
                    ].map((step, i) => (
                      <motion.div
                        key={step.label}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.35, delay: i * 0.08, ease: SILKY_EASE }}
                        className="flex items-center justify-between rounded-2xl bg-[#FBFBFD] border border-black/[0.06] px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <BrandIcon name={step.brand} className="h-4 w-4" />
                          <div>
                            <div className="text-xs font-semibold text-[#1D1D1F]">{step.label}</div>
                            <div className="text-[11px] text-[#6E6E73]">{step.sub}</div>
                          </div>
                        </div>
                        {i < 2 ? (
                          <ArrowRight className="h-3.5 w-3.5 text-[#86868B]" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-[#34C759]" />
                        )}
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* SCENARIO 3: ZERO MEMORY BLEED — Breathing Shield + Packet Firewall */}
            {activeId === 'memory-leak' && (
              <motion.div
                key="memory-leak"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: SILKY_EASE }}
                className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
              >
                {/* Left Breathing Isolation Core */}
                <div className="lg:col-span-5 relative h-[260px] rounded-[26px] bg-gradient-to-b from-[#F9FBFE] to-[#F1F8F5] border border-black/[0.05] flex flex-col items-center justify-center overflow-hidden">
                  <motion.div
                    animate={{ scale: [1, 1.09, 1], opacity: [0.55, 0.2, 0.55] }}
                    transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute h-48 w-48 rounded-full border border-[#34C759]/35 bg-[#34C759]/[0.03]"
                  />
                  <motion.div
                    animate={{ scale: [1, 1.05, 1], opacity: [0.8, 0.4, 0.8] }}
                    transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute h-32 w-32 rounded-full border border-[#007AFF]/25 bg-white/50"
                  />
                  <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#34C759] to-[#007AFF] text-white shadow-[0_14px_32px_rgba(52,199,89,0.28)]">
                    <ShieldCheck className="h-7 w-7" />
                  </div>
                  <div className="relative z-10 mt-4 rounded-full bg-white/90 border border-[#34C759]/25 px-3.5 py-1 text-xs font-semibold text-[#1E7E34] shadow-sm">
                    Conversation-Only Firewall
                  </div>
                </div>

                {/* Right Replayable Packet Filter */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#1D1D1F]">
                      Only this chat. Nothing else.
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShieldRun((n) => n + 1)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] hover:bg-black/[0.08] px-3.5 py-1.5 text-xs font-semibold text-[#1D1D1F] transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#007AFF]" />
                      <span>Replay Filter</span>
                    </button>
                  </div>

                  <div key={shieldRun} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PACKETS.map((pkt, idx) => (
                      <motion.div
                        key={pkt.id}
                        initial={{ opacity: 0, x: pkt.allowed ? -12 : 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.35, delay: idx * 0.06, ease: SILKY_EASE }}
                        className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-medium ${
                          pkt.allowed
                            ? 'bg-[#34C759]/[0.07] border-[#34C759]/22 text-[#1E7E34]'
                            : 'bg-[#FF3B30]/[0.05] border-[#FF3B30]/18 text-[#D92D20]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          {pkt.allowed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                          ) : (
                            <ShieldAlert className="h-4 w-4 shrink-0" />
                          )}
                          <span>{pkt.label}</span>
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-wider font-semibold">
                          {pkt.allowed ? 'PASS' : 'BLOCKED'}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </SpotlightCard>
        </div>
      </div>
    </section>
  );
}
