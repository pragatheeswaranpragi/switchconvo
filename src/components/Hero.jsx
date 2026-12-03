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

  const cardScale = useTransform(scrollYProgress, [0, 1], [0.94, 1]);
  const cardY = useTransform(scrollYProgress, [0, 1], [28, 0]);

  const currentRoute = ROUTE_PRESETS[routeIndex];
  const isHealthy = health?.ok !== false;

  return (
    <section id="overview" className="relative pt-14 pb-24 sm:pt-20 sm:pb-32">
      {/* Ambient Sequoia warm-and-cool mesh glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-24 -z-10 overflow-hidden">
        <div className="mx-auto relative h-[560px] max-w-6xl">
          <div className="absolute left-1/2 top-8 h-[360px] w-[620px] -translate-x-1/2 rounded-full bg-[#0A84FF]/20 blur-[130px]" />
          <div className="absolute left-[14%] top-20 h-[280px] w-[380px] rounded-full bg-[#5E5CE6]/22 blur-[120px]" />
          <div className="absolute right-[10%] top-28 h-[250px] w-[340px] rounded-full bg-[#FF6B57]/16 blur-[120px]" />
          <div className="absolute right-[28%] top-44 h-[200px] w-[260px] rounded-full bg-[#FF9F0A]/12 blur-[110px]" />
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
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/[0.06] backdrop-blur-xl border border-white/15 border-t-white/25 px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#30D158] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#30D158]" />
            </span>
            <span>MCP {PROTOCOL_VERSION}</span>
            <span className="text-white/25">·</span>
            <span className="text-[#86868B]">
              {isHealthy ? 'Encrypted Cloud Endpoint Live' : 'SwitchConvo v2.1'}
            </span>
          </div>

          <h1 className="text-4xl font-semibold tracking-[-0.03em] text-[#F5F5F7] sm:text-6xl sm:leading-[1.06]">
            Switch AI mid-thought.
            <br />
            <span className="bg-gradient-to-r from-[#F5F5F7] via-[#64D2FF] to-[#0A84FF] bg-clip-text text-transparent">
              Keep every line intact.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#86868B] sm:text-lg">
            SwitchConvo is a zero-dependency Streamable HTTP MCP server for bidirectional,
            conversation-only handoff across <span className="text-[#F5F5F7]/90">Claude</span>,{' '}
            <span className="text-[#F5F5F7]/90">Gemini</span>,{' '}
            <span className="text-[#F5F5F7]/90">ChatGPT</span>,{' '}
            <span className="text-[#F5F5F7]/90">Cursor</span>, and{' '}
            <span className="text-[#F5F5F7]/90">Antigravity</span> — encrypted with AES-256-GCM
            and engineered to never leak unrelated global memory.
          </p>

          {/* Dual Pill CTA Buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <motion.a
              href="#install"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_PHYSICS}
              className="inline-flex items-center gap-2 rounded-full bg-[#0A84FF] hover:bg-[#1E90FF] px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(10,132,255,0.42)] border border-white/20 transition-colors"
            >
              <span>Install in 60 Seconds</span>
              <ArrowRight className="h-4 w-4" />
            </motion.a>

            <motion.a
              href="#docs"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_PHYSICS}
              className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] hover:bg-white/[0.12] backdrop-blur-xl px-6 py-3 text-sm font-medium text-[#F5F5F7] border border-white/15 border-t-white/25 transition-colors"
            >
              <BookOpen className="h-4 w-4 text-[#64D2FF]" />
              <span>Read Documentation</span>
            </motion.a>
          </div>

          {/* Endpoint quick-copy capsule */}
          <div className="mt-6 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full bg-white/[0.04] backdrop-blur-xl border border-white/10 px-3 py-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#86868B] pl-1">
              Endpoint
            </span>
            <code className="truncate font-mono text-xs text-[#64D2FF]">{ENDPOINT_URL}</code>
            <CopyButton text={ENDPOINT_URL} label="Copy" copiedLabel="Copied" className="py-1 px-2.5 text-[11px]" />
          </div>
        </motion.div>

        {/* Large macOS-Framed Product Showcase Card that scales smoothly on scroll */}
        <motion.div
          ref={showcaseRef}
          style={{ scale: cardScale, y: cardY }}
          className="mt-14 rounded-3xl bg-white/[0.06] backdrop-blur-2xl border border-white/15 border-t-white/25 shadow-[0_28px_70px_rgba(0,0,0,0.62)] overflow-hidden"
        >
          {/* Subtle macOS Window Chrome Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.04] px-4 py-3 sm:px-5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]/85" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]/85" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]/85" />
              </div>
              <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-black/35 border border-white/10 px-3 py-1 text-[11px] font-mono text-[#86868B]">
                <ShieldCheck className="h-3 w-3 text-[#30D158]" />
                <span>switchconvo.vercel.app/mcp</span>
              </div>
            </div>

            {/* Toolbar Interactive Tabs */}
            <div className="flex items-center gap-1 rounded-full bg-black/30 p-1 border border-white/10">
              {HERO_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      active ? 'text-white' : 'text-[#86868B] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="hero-chrome-tab"
                        transition={SPRING_PHYSICS}
                        className="absolute inset-0 rounded-full bg-white/[0.14] border border-white/15"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-2 text-[11px] text-[#86868B]">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#30D158]" />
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
                              ? 'bg-[#0A84FF]/20 border-[#0A84FF]/45 text-white'
                              : 'bg-white/[0.04] border-white/10 text-[#86868B] hover:text-[#F5F5F7]'
                          }`}
                        >
                          {preset.from} → {preset.to}
                        </button>
                      ))}
                    </div>
                    <span className="rounded-full bg-[#30D158]/15 border border-[#30D158]/30 px-2.5 py-0.5 font-mono text-[11px] text-[#30D158]">
                      slot:{currentRoute.slot} · {currentRoute.rev}
                    </span>
                  </div>

                  {/* Two-column source -> target transfer */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Source AI */}
                    <div className="rounded-2xl bg-[#090A0F]/75 border border-white/10 p-4">
                      <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                        <span className="text-xs font-semibold text-[#F5F5F7]">
                          1. Source · {currentRoute.from}
                        </span>
                        <span className="rounded-full bg-[#0A84FF]/15 px-2 py-0.5 font-mono text-[10px] text-[#64D2FF]">
                          grab_conversation
                        </span>
                      </div>
                      <div className="mt-3 space-y-2.5 text-xs">
                        <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3 py-2 text-[#F5F5F7]">
                          <span className="text-[#86868B] mr-1.5">You:</span>
                          “Brainer grab this as <code className="text-[#64D2FF]">{currentRoute.slot}</code>”
                        </div>
                        <div className="rounded-xl bg-[#0A84FF]/10 border border-[#0A84FF]/25 px-3 py-2.5 text-[#E5E5EA]">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64D2FF]">
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Packaged Thread Snapshot ({currentRoute.rev})</span>
                          </div>
                          <ul className="mt-1.5 space-y-1 text-[11px] text-[#86868B]">
                            <li>• 6 recent turns + open question preserved verbatim</li>
                            <li>• Pinned artifact: <code className="text-[#F5F5F7]">token.js</code> (AES-256-GCM encrypted)</li>
                            <li>• Unrelated global memory explicitly excluded</li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* Target AI */}
                    <div className="rounded-2xl bg-[#090A0F]/75 border border-white/10 p-4">
                      <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                        <span className="text-xs font-semibold text-[#F5F5F7]">
                          2. Target · {currentRoute.to}
                        </span>
                        <span className="rounded-full bg-[#30D158]/15 px-2 py-0.5 font-mono text-[10px] text-[#30D158]">
                          continue_conversation
                        </span>
                      </div>
                      <div className="mt-3 space-y-2.5 text-xs">
                        <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3 py-2 text-[#F5F5F7]">
                          <span className="text-[#86868B] mr-1.5">You:</span>
                          “Brainer continue <code className="text-[#64D2FF]">{currentRoute.slot}</code>”
                        </div>
                        <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5 font-mono text-[11px] leading-relaxed text-[#E5E5EA]">
                          <div className="flex items-center gap-1.5 text-[#30D158] mb-1">
                            <FileCode2 className="h-3.5 w-3.5" />
                            <span>Isolated Context Restored</span>
                          </div>
                          <div className="text-[#86868B]">
                            // Pinned Artifact: token.js
                            <br />
                            <span className="text-[#64D2FF]">export const</span> ACCESS_TTL = 900;
                            <br />
                            <span className="text-[#FF9F0A]">Decision:</span> Rotate refresh tokens on exchange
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
                  <div className="md:col-span-2 rounded-2xl bg-[#090A0F]/80 border border-white/10 p-4 font-mono text-xs leading-relaxed text-[#E5E5EA]">
                    <div className="mb-2 flex items-center justify-between text-[11px] text-[#86868B]">
                      <span>Redis Key: brainer:user:acct_9f4b2c…</span>
                      <span className="text-[#30D158]">Encrypted at Rest</span>
                    </div>
                    <pre className="overflow-x-auto text-[11.5px] text-[#64D2FF]">
{`{
  "alg": "aes-256-gcm-v1",
  "kdf": "hkdf-sha256 (per-user subkey)",
  "iv": "b8c4e1a09f7d32a1c4e98b12",
  "tag": "4e91f0a7d38c6b21e5a90f3c7d1a8b42",
  "ciphertext": "9a7f3c1e8b4d2a0f6e5c9b1d4a7f2e8c..."
}`}
                    </pre>
                  </div>
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <span className="inline-flex rounded-full bg-[#5E5CE6]/20 border border-[#5E5CE6]/40 px-2.5 py-0.5 text-[11px] font-medium text-[#A5A3FF]">
                        Zero-Knowledge Isolation
                      </span>
                      <h3 className="mt-2.5 text-sm font-semibold text-[#F5F5F7]">
                        HKDF Per-Account Key Derivation
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#86868B]">
                        Each verified email or workspace derives a unique 256-bit key via{' '}
                        <code className="text-[#F5F5F7]">crypto.hkdfSync</code> with a 96-bit IV and
                        128-bit GCM auth tag.
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-[#86868B]">
                      <span>Max Quota</span>
                      <span className="font-mono text-[#F5F5F7]">50 slots / user</span>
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
                  className="rounded-2xl bg-[#090A0F]/80 border border-white/10 p-4 font-mono text-xs text-[#E5E5EA]"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5 text-[11px]">
                    <span className="text-[#64D2FF]">POST /mcp · JSON-RPC 2.0 Streamable HTTP</span>
                    <span className="text-[#86868B]">Mcp-Session-Id · SSE GET · DELETE</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-[11.5px]">
                    <div>
                      <div className="mb-1 text-[#86868B]">// Request</div>
                      <pre className="overflow-x-auto text-[#F5F5F7]">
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
                      <div className="mb-1 text-[#86868B]">// Response (200 OK)</div>
                      <pre className="overflow-x-auto text-[#30D158]">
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
