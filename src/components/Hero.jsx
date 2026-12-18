import React, { useRef, useState } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  FileCode2,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  Terminal
} from 'lucide-react';
import CopyButton from './CopyButton';
import { ENDPOINT_URL, PROTOCOL_VERSION, SPRING_PHYSICS } from '../data/switchconvoData';

const HERO_TABS = [
  { id: 'handoff', label: 'Live Handoff', icon: Radio },
  { id: 'vault', label: 'AES-256 Vault', icon: Lock },
  { id: 'protocol', label: 'MCP Inspector', icon: Terminal }
];

const ROUTE_PRESETS = [
  { id: 'c2g', from: 'Claude Desktop', to: 'Gemini Mobile', slot: 'auth-flow', rev: 'v2' },
  { id: 'g2a', from: 'Gemini Web', to: 'Antigravity IDE', slot: 'oauth-dcr', rev: 'v3' },
  { id: 'a2c', from: 'Cursor IDE', to: 'Claude iOS', slot: 'redis-kv', rev: 'v1' }
];

export default function Hero({ health }) {
  const [activeTab, setActiveTab] = useState('handoff');
  const [routeIndex, setRouteIndex] = useState(0);
  const showcaseRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: showcaseRef,
    offset: ['start end', 'center center']
  });

  const cardScale = useTransform(scrollYProgress, [0, 1], [0.95, 1]);
  const cardY = useTransform(scrollYProgress, [0, 1], [24, 0]);

  const currentRoute = ROUTE_PRESETS[routeIndex];
  const isHealthy = health?.ok !== false;

  return (
    <section id="overview" className="relative pt-14 pb-24 sm:pt-20 sm:pb-32">
      {/* Ambient Sequoia Daylight warm-and-cool mesh glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-24 -z-10 overflow-hidden">
        <div className="mx-auto relative h-[580px] max-w-6xl">
          <div className="absolute left-1/2 top-4 h-[360px] w-[660px] -translate-x-1/2 rounded-full bg-[#1D4ED8]/[0.13] blur-[125px]" />
          <div className="absolute left-[10%] top-16 h-[300px] w-[400px] rounded-full bg-[#1D4ED8]/[0.12] blur-[120px]" />
          <div className="absolute right-[8%] top-20 h-[280px] w-[380px] rounded-full bg-[#1D4ED8]/[0.05] blur-[120px]" />
          <div className="absolute right-[26%] top-44 h-[220px] w-[300px] rounded-full bg-[#1D4ED8]/[0.11] blur-[110px]" />
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Centered Header Copy */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_PHYSICS}
          className="mx-auto max-w-3xl text-center"
        >
          {/* Announcement Pill */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/80 backdrop-blur-xl border border-slate-200/90 border-t-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A] shadow-[0_6px_20px_rgba(15,23,42,0.06)]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1D4ED8] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1D4ED8]" />
            </span>
            <span>MCP {PROTOCOL_VERSION}</span>
            <span className="text-black/20">·</span>
            <span className="text-[#475569]">
              {isHealthy ? 'Encrypted Cloud Endpoint Live' : 'SwitchConvo v2.1'}
            </span>
          </div>

          <h1 className="text-4xl font-semibold tracking-[-0.03em] text-[#0F172A] sm:text-6xl sm:leading-[1.06]">
            Switch AI mid-thought.
            <br />
            <span className="bg-gradient-to-r from-[#1D4ED8] via-[#1D4ED8] to-[#1D4ED8] bg-clip-text text-transparent">
              Keep every line intact.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-lg">
            SwitchConvo is a zero-dependency Streamable HTTP MCP server for bidirectional,
            conversation-only handoff across <span className="font-medium text-[#0F172A]">Claude</span>,{' '}
            <span className="font-medium text-[#0F172A]">Gemini</span>,{' '}
            <span className="font-medium text-[#0F172A]">ChatGPT</span>,{' '}
            <span className="font-medium text-[#0F172A]">Cursor</span>, and{' '}
            <span className="font-medium text-[#0F172A]">Antigravity</span> — encrypted with
            AES-256-GCM and engineered to never leak unrelated global memory.
          </p>

          {/* Dual Pill CTA Buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <motion.a
              href="#install"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_PHYSICS}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] px-6 py-3 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] transition-colors"
            >
              <span>Install in 60 Seconds</span>
              <ArrowRight className="h-4 w-4" />
            </motion.a>

            <motion.a
              href="#docs"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_PHYSICS}
              className="inline-flex items-center gap-2 rounded-full bg-white/80 hover:bg-white backdrop-blur-xl px-6 py-3 text-sm font-medium text-[#0F172A] border border-slate-200 border-t-white shadow-[0_8px_22px_rgba(15,23,42,0.06)] transition-colors"
            >
              <BookOpen className="h-4 w-4 text-[#1D4ED8]" />
              <span>Read Documentation</span>
            </motion.a>
          </div>

          {/* Endpoint quick-copy capsule */}
          <div className="mt-6 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full bg-white/75 backdrop-blur-xl border border-slate-200/90 px-3 py-1.5 shadow-[0_6px_18px_rgba(15,23,42,0.05)]">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#475569] pl-1">
              Endpoint
            </span>
            <code className="truncate font-mono text-xs font-medium text-[#1D4ED8]">
              {ENDPOINT_URL}
            </code>
            <CopyButton text={ENDPOINT_URL} label="Copy" copiedLabel="Copied" className="py-1 px-2.5 text-[11px]" />
          </div>
        </motion.div>

        {/* Large macOS-Framed Product Showcase Card that scales smoothly on scroll */}
        <motion.div
          ref={showcaseRef}
          style={{ scale: cardScale, y: cardY }}
          className="mt-14 rounded-3xl bg-white/75 backdrop-blur-2xl border border-slate-200/90 border-t-white shadow-[0_28px_70px_rgba(15,23,42,0.10),0_4px_12px_rgba(15,23,42,0.04)] overflow-hidden"
        >
          {/* Subtle macOS Light Window Chrome Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] bg-white/60 px-4 py-3 sm:px-5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57] ring-1 ring-black/10" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E] ring-1 ring-black/10" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28C840] ring-1 ring-black/10" />
              </div>
              <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-slate-100/80 border border-slate-200/70 px-3 py-1 text-[11px] font-mono text-[#475569]">
                <ShieldCheck className="h-3 w-3 text-[#248A3D]" />
                <span>switchconvo.cloud.run/mcp</span>
              </div>
            </div>

            {/* Toolbar Interactive Tabs */}
            <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1 border border-black/[0.05]">
              {HERO_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      active ? 'text-[#0F172A]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="hero-chrome-tab"
                        transition={SPRING_PHYSICS}
                        className="absolute inset-0 rounded-full bg-white border border-slate-200/70 shadow-[0_2px_8px_rgba(15,23,42,0.08)]"
                      />
                    )}
                    <Icon className={`relative z-10 h-3.5 w-3.5 ${active ? 'text-[#1D4ED8]' : ''}`} />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-2 text-[11px] text-[#475569]">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
              <span>OAuth 2.1 · AES-256-GCM</span>
            </div>
          </div>

          {/* Showcase Body */}
          <div className="p-5 sm:p-7">
            <AnimatePresence mode="wait">
              {activeTab === 'handoff' && (
                <motion.div
                  key="handoff"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={SPRING_PHYSICS}
                  className="space-y-5"
                >
                  {/* Route selector toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {ROUTE_PRESETS.map((preset, idx) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setRouteIndex(idx)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-all border ${
                            routeIndex === idx
                              ? 'bg-[#1D4ED8]/10 border-[#1D4ED8]/35 text-[#1D4ED8]'
                              : 'bg-white/70 border-slate-200/90 text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {preset.from} → {preset.to}
                        </button>
                      ))}
                    </div>
                    <span className="rounded-full bg-[#1D4ED8]/12 border border-[#1D4ED8]/30 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#1D4ED8]">
                      slot:{currentRoute.slot} · {currentRoute.rev}
                    </span>
                  </div>

                  {/* Two-column source -> target transfer */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Source AI */}
                    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/90 p-4 shadow-[0_4px_14px_rgba(15,23,42,0.03)]">
                      <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5">
                        <span className="text-xs font-semibold text-[#0F172A]">
                          1. Source · {currentRoute.from}
                        </span>
                        <span className="rounded-full bg-[#1D4ED8]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#1D4ED8]">
                          grab_conversation
                        </span>
                      </div>
                      <div className="mt-3 space-y-2.5 text-xs">
                        <div className="rounded-xl bg-black/[0.035] border border-slate-200/70 px-3 py-2 text-[#0F172A]">
                          <span className="text-[#475569] mr-1.5">You:</span>
                          “switchconvo grab{' '}
                          <code className="font-semibold text-[#1D4ED8]">{currentRoute.slot}</code>”
                        </div>
                        <div className="rounded-xl bg-[#1D4ED8]/[0.07] border border-[#1D4ED8]/20 px-3 py-2.5 text-[#0F172A]">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1D4ED8]">
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Packaged Thread Snapshot ({currentRoute.rev})</span>
                          </div>
                          <ul className="mt-1.5 space-y-1 text-[11px] text-[#475569]">
                            <li>• 6 recent turns + open question preserved verbatim</li>
                            <li>
                              • Pinned artifact:{' '}
                              <code className="font-medium text-[#0F172A]">token.js</code>{' '}
                              (AES-256-GCM encrypted)
                            </li>
                            <li>• Unrelated global memory explicitly excluded</li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* Target AI */}
                    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/90 p-4 shadow-[0_4px_14px_rgba(15,23,42,0.03)]">
                      <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5">
                        <span className="text-xs font-semibold text-[#0F172A]">
                          2. Target · {currentRoute.to}
                        </span>
                        <span className="rounded-full bg-[#1D4ED8]/12 px-2 py-0.5 font-mono text-[10px] font-medium text-[#1D4ED8]">
                          continue_conversation
                        </span>
                      </div>
                      <div className="mt-3 space-y-2.5 text-xs">
                        <div className="rounded-xl bg-black/[0.035] border border-slate-200/70 px-3 py-2 text-[#0F172A]">
                          <span className="text-[#475569] mr-1.5">You:</span>
                          “switchconvo continue{' '}
                          <code className="font-semibold text-[#1D4ED8]">{currentRoute.slot}</code>”
                        </div>
                        <div className="rounded-xl bg-[#1D4ED8]/[0.06] border border-[#1D4ED8]/22 px-3 py-2.5 font-mono text-[11px] leading-relaxed text-[#0F172A]">
                          <div className="flex items-center gap-1.5 font-sans font-semibold text-[#1D4ED8] mb-1">
                            <FileCode2 className="h-3.5 w-3.5" />
                            <span>Isolated Context Restored</span>
                          </div>
                          <div className="text-[#475569]">
                            // Pinned Artifact: token.js
                            <br />
                            <span className="text-[#1D4ED8] font-medium">export const</span>{' '}
                            <span className="text-[#0F172A]">ACCESS_TTL = 900;</span>
                            <br />
                            <span className="text-[#1D4ED8] font-medium">Decision:</span> Rotate
                            refresh tokens on exchange
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'vault' && (
                <motion.div
                  key="vault"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={SPRING_PHYSICS}
                  className="grid grid-cols-1 gap-4 md:grid-cols-3"
                >
                  <div className="md:col-span-2 rounded-xl bg-[#F8FAFC] border border-slate-200/90 p-4 font-mono text-xs leading-relaxed text-[#0F172A]">
                    <div className="mb-2 flex items-center justify-between text-[11px] text-[#475569]">
                      <span>Redis Key: switchconvo:user:acct_9f4b2c…</span>
                      <span className="font-sans font-medium text-[#1D4ED8]">Encrypted at Rest</span>
                    </div>
                    <pre className="overflow-x-auto text-[11.5px] text-[#1D4ED8]">
{`{
  "alg": "aes-256-gcm-v1",
  "kdf": "hkdf-sha256 (per-user subkey)",
  "iv": "b8c4e1a09f7d32a1c4e98b12",
  "tag": "4e91f0a7d38c6b21e5a90f3c7d1a8b42",
  "ciphertext": "9a7f3c1e8b4d2a0f6e5c9b1d4a7f2e8c..."
}`}
                    </pre>
                  </div>
                  <div className="rounded-xl bg-black/[0.025] border border-black/[0.07] p-4 flex flex-col justify-between gap-3">
                    <div>
                      <span className="inline-flex rounded-full bg-[#1D4ED8]/12 border border-[#1D4ED8]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                        Zero-Knowledge Isolation
                      </span>
                      <h3 className="mt-2.5 text-sm font-semibold text-[#0F172A]">
                        HKDF Per-Account Key Derivation
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                        Each verified email or workspace derives a unique 256-bit key via{' '}
                        <code className="font-medium text-[#0F172A]">crypto.hkdfSync</code> with a
                        96-bit IV and 128-bit GCM auth tag.
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-black/[0.07] pt-3 text-[11px] text-[#475569]">
                      <span>Max Quota</span>
                      <span className="font-mono font-medium text-[#0F172A]">50 slots / user</span>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'protocol' && (
                <motion.div
                  key="protocol"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={SPRING_PHYSICS}
                  className="rounded-xl bg-[#F8FAFC] border border-slate-200/90 p-4 font-mono text-xs text-[#0F172A]"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.07] pb-2.5 text-[11px]">
                    <span className="font-semibold text-[#1D4ED8]">
                      POST /mcp · JSON-RPC 2.0 Streamable HTTP
                    </span>
                    <span className="text-[#475569]">Mcp-Session-Id · SSE GET · DELETE</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-[11.5px]">
                    <div>
                      <div className="mb-1 text-[#475569]">// Request</div>
                      <pre className="overflow-x-auto text-[#0F172A]">
{`{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-06-18",
    "clientInfo": { "name": "claude-mobile" }
  }
}`}
                      </pre>
                    </div>
                    <div>
                      <div className="mb-1 text-[#475569]">// Response (200 OK)</div>
                      <pre className="overflow-x-auto text-[#1D4ED8]">
{`{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "protocolVersion": "2025-06-18",
    "capabilities": {
      "tools": {}, "prompts": {}, "resources": {}
    }
  }
}`}
                      </pre>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
