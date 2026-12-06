import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Check, Code2, Lock } from 'lucide-react';
import GridContainer from '../GridContainer';
import { BrandIcon } from '../BrandLogos';
import CopyButton from '../CopyButton';
import { ENDPOINT_URL, PROTOCOL_VERSION } from '../../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };

const LIVE_ROUTES = [
  {
    id: 'cc2agy',
    from: 'Claude Code',
    to: 'Antigravity',
    slot: 'stripe-fix',
    artifact: 'routes/webhook.js',
    turns: 6,
    tokens: '2,420',
    saved: '93%'
  },
  {
    id: 'agy2oc',
    from: 'Antigravity',
    to: 'OpenCode',
    slot: 'oauth-v2',
    artifact: 'server/auth.js',
    turns: 8,
    tokens: '2,850',
    saved: '94%'
  },
  {
    id: 'oc2cc',
    from: 'OpenCode',
    to: 'Claude Code',
    slot: 'redis-kv',
    artifact: 'lib/idempotency.js',
    turns: 5,
    tokens: '1,910',
    saved: '92%'
  },
  {
    id: 'cc2g',
    from: 'Claude Code',
    to: 'Gemini',
    slot: 'api-edge',
    artifact: 'schema.sql',
    turns: 7,
    tokens: '2,640',
    saved: '93%'
  }
];

const PRIMARY_AGENTS = ['Claude Code', 'Antigravity', 'OpenCode'];
const SECONDARY_AGENTS = ['Cursor', 'Claude', 'Gemini', 'ChatGPT'];

export default function VisualHero({ health, onNavigate }) {
  const [routeIdx, setRouteIdx] = useState(0);
  const route = LIVE_ROUTES[routeIdx];
  const isHealthy = health?.ok !== false;

  return (
    <section id="overview" className="pt-14 pb-20 sm:pt-20 sm:pb-24">
      <GridContainer>
        <div className="space-y-10">
          {/* Open Editorial Header */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE }}
            className="space-y-5 max-w-4xl"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#6E6E73]">
              <span className="inline-flex items-center gap-2 text-[#1D1D1F]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1D1D1F]" />
                {isHealthy ? 'Cloud Run Live' : 'SwitchConvo v2.1'}
              </span>
              <span className="text-black/20">·</span>
              <span className="font-mono">MCP {PROTOCOL_VERSION}</span>
              <span className="text-black/20">·</span>
              <span>OAuth 2.1 + AES-256-GCM</span>
              <span className="text-black/20">·</span>
              <span>0 Backend Deps</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-[-0.035em] text-[#1D1D1F] leading-[1.06]">
              Switch coding agents mid-sprint.
              <br />
              <span className="text-[#86868B]">Cut handoff tokens by 93%.</span>
            </h1>

            <p className="text-base sm:text-[19px] leading-relaxed text-[#6E6E73] max-w-3xl">
              Built for <span className="font-medium text-[#1D1D1F]">Claude Code</span>,{' '}
              <span className="font-medium text-[#1D1D1F]">Antigravity</span>, and{' '}
              <span className="font-medium text-[#1D1D1F]">OpenCode</span>. Carry only the active
              thread, verbatim code files, and agreed decisions — with zero global memory bleed and
              18ms encrypted Redis sync.
            </p>
          </motion.div>

          {/* Clean Borderless Agent Row */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
            className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm"
          >
            {PRIMARY_AGENTS.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-2 font-semibold text-[#1D1D1F]"
              >
                <BrandIcon name={name} className="h-4 w-4" />
                <span>{name}</span>
              </span>
            ))}
            <span className="hidden sm:inline-block h-4 w-px bg-black/12" />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#86868B]">
              {SECONDARY_AGENTS.map((name) => (
                <span key={name} className="inline-flex items-center gap-1.5">
                  <BrandIcon name={name} className="h-3.5 w-3.5 opacity-65 grayscale" />
                  <span>{name}</span>
                </span>
              ))}
            </div>
          </motion.div>

          {/* Primary Actions + Endpoint */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14, ease: EASE }}
            className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pt-1"
          >
            <div className="flex flex-wrap items-center gap-4">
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
                className="inline-flex items-center gap-2 rounded-full bg-[#1D1D1F] hover:bg-[#333336] px-6 py-2.5 text-sm font-medium text-white transition-colors"
              >
                <span>Connect in 30s</span>
                <ArrowRight className="h-4 w-4" />
              </motion.a>

              <motion.button
                type="button"
                onClick={() => onNavigate('/', 'token-performance')}
                whileHover={{ x: 2 }}
                transition={SPRING}
                className="inline-flex items-center gap-1.5 py-2.5 text-sm font-medium text-[#1D1D1F] hover:text-[#007AFF] transition-colors"
              >
                <span>See Token Math</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </motion.button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-white border border-black/[0.08] px-3.5 py-2 max-w-full transition-shadow hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)]">
              <code className="truncate font-mono text-xs text-[#1D1D1F]">{ENDPOINT_URL}</code>
              <CopyButton
                text={ENDPOINT_URL}
                label="Copy"
                copiedLabel="Copied"
                className="py-1 px-2.5 text-[11px] shrink-0"
              />
            </div>
          </motion.div>

          {/* Authentic Monochrome macOS Window — Live Handoff Preview */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
            className="rounded-2xl bg-white border border-black/[0.08] shadow-[0_14px_40px_rgba(0,0,0,0.045)] overflow-hidden"
          >
            {/* Titlebar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] bg-[#F5F5F7]/75 px-5 py-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
              </div>

              {/* Sliding macOS Segmented Route Switcher */}
              <div className="flex flex-wrap items-center gap-0.5 rounded-lg bg-black/[0.045] p-0.5">
                {LIVE_ROUTES.map((item, i) => {
                  const active = routeIdx === i;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRouteIdx(i)}
                      className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                        active ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="hero-route-slider"
                          transition={SPRING}
                          className="absolute inset-0 rounded-md bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <BrandIcon name={item.from} className="h-3.5 w-3.5" />
                        <span>{item.from}</span>
                        <span className="text-[#86868B]">→</span>
                        <BrandIcon name={item.to} className="h-3.5 w-3.5" />
                        <span>{item.to}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#6E6E73]">
                <Lock className="h-3 w-3" />
                slot:{route.slot}
              </span>
            </div>

            {/* Smooth Cross-Fading 2-Column Split */}
            <AnimatePresence mode="wait">
              <motion.div
                key={route.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-black/[0.06]"
              >
                {/* Left: Grab */}
                <div className="p-6 sm:p-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D1D1F]">
                      <BrandIcon name={route.from} className="h-4 w-4" />
                      <span>1. Grab in {route.from}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#86868B]">grab_conversation</span>
                  </div>

                  <div className="rounded-xl bg-[#1D1D1F] px-4 py-3 font-mono text-xs text-[#F5F5F7]">
                    <span className="text-[#86868B]">$ </span>
                    convo grab this as <span className="text-white underline decoration-white/30">{route.slot}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[#6E6E73]">
                    <span>{route.turns} scoped turns</span>
                    <span className="text-black/20">·</span>
                    <span className="text-[#1D1D1F]">{route.artifact}</span>
                    <span className="text-black/20">·</span>
                    <span>2 decisions</span>
                  </div>
                </div>

                {/* Right: Continue */}
                <div className="p-6 sm:p-7 space-y-4 bg-[#FAFAFC]">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D1D1F]">
                      <BrandIcon name={route.to} className="h-4 w-4" />
                      <span>2. Continue in {route.to}</span>
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#1D1D1F]">
                      {route.tokens} tok{' '}
                      <span className="text-[#007AFF]">({route.saved} saved)</span>
                    </span>
                  </div>

                  <div className="rounded-xl bg-white border border-black/[0.08] px-4 py-3 font-mono text-xs text-[#1D1D1F] flex items-center justify-between">
                    <span>
                      <span className="text-[#86868B]">&gt; </span>convo continue{' '}
                      <span className="text-[#007AFF]">{route.slot}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#6E6E73] font-medium">
                      <Check className="h-3.5 w-3.5 text-[#1D1D1F]" /> 18ms
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono text-[#6E6E73]">
                    <span className="inline-flex items-center gap-1.5 text-[#1D1D1F]">
                      <Code2 className="h-3.5 w-3.5 text-[#6E6E73]" />
                      {route.artifact} verbatim
                    </span>
                    <span>0 unrelated memory</span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </GridContainer>
    </section>
  );
}
