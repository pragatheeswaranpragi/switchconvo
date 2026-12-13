import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Code2,
  Globe,
  Laptop,
  Lock,
  MessageSquare,
  Terminal
} from 'lucide-react';
import GridContainer from '../GridContainer';
import { BrandIcon } from '../BrandLogos';
import CopyButton from '../CopyButton';
import { ENDPOINT_URL } from '../../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };

const LIVE_ROUTES = [
  {
    id: 'cli-ide',
    tag: 'CLI → IDE',
    from: 'Claude Code',
    fromType: 'CLI',
    to: 'Antigravity',
    toType: 'IDE',
    slot: 'stripe-fix',
    artifact: 'routes/webhook.js',
    turns: 6,
    decisions: 2
  },
  {
    id: 'ide-cli',
    tag: 'IDE → CLI',
    from: 'Antigravity',
    fromType: 'IDE',
    to: 'OpenCode',
    toType: 'CLI',
    slot: 'oauth-flow',
    artifact: 'server/auth.js',
    turns: 8,
    decisions: 3
  },
  {
    id: 'chat-ide',
    tag: 'AI Chat → IDE',
    from: 'Claude',
    fromType: 'AI Chat',
    to: 'Cursor',
    toType: 'IDE',
    slot: 'redis-kv',
    artifact: 'lib/cache.js',
    turns: 5,
    decisions: 2
  },
  {
    id: 'cli-web',
    tag: 'CLI → Web App',
    from: 'OpenCode',
    fromType: 'CLI',
    to: 'Gemini',
    toType: 'Web App',
    slot: 'api-schema',
    artifact: 'schema.sql',
    turns: 7,
    decisions: 2
  }
];

const SURFACE_CARDS = [
  {
    title: 'IDEs',
    icon: Laptop,
    tools: 'Antigravity, Cursor'
  },
  {
    title: 'CLI',
    icon: Terminal,
    tools: 'Claude Code, OpenCode'
  },
  {
    title: 'Web Apps',
    icon: Globe,
    tools: 'Claude Web, Gemini Web'
  },
  {
    title: 'AI Chats',
    icon: MessageSquare,
    tools: 'Claude, Gemini, ChatGPT'
  }
];

export default function VisualHero({ health, onNavigate }) {
  const [routeIdx, setRouteIdx] = useState(0);
  const route = LIVE_ROUTES[routeIdx];
  const isHealthy = health?.ok !== false;

  return (
    <section
      id="overview"
      className="relative overflow-hidden border-b border-black/[0.08] bg-arch-grid pt-12 pb-16 sm:pt-16 sm:pb-24"
    >
      {/* Soft architectural fade over grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAFAF9]/40 via-[#FAFAF9]/80 to-[#FAFAF9]"
      />

      <GridContainer className="relative z-10">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* LEFT COLUMN (7 cols): Clear Editorial Message + 4-Surface Grid */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="lg:col-span-7 space-y-7"
          >
            {/* Status Pill */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-xs font-medium text-[#52525B] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <span className="h-2 w-2 rounded-full bg-[#059669]" />
              <span className="text-[#111111]">
                {isHealthy ? 'MCP Server Online' : 'SwitchConvo MCP'}
              </span>
              <span className="text-black/20">·</span>
              <span>Streamable HTTP</span>
              <span className="text-black/20">·</span>
              <span>OAuth 2.1 + AES-256-GCM</span>
            </div>

            {/* Headline & Subtext */}
            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-semibold tracking-[-0.035em] text-[#111111] leading-[1.08]">
                Continue any AI conversation across tools.
              </h1>
              <p className="text-lg sm:text-[19px] font-medium text-[#2563EB] tracking-[-0.015em]">
                One MCP server that works across IDEs, CLI, web apps, and AI chats.
              </p>
              <p className="text-base leading-relaxed text-[#52525B] max-w-2xl">
                Save your current chat—including its recent messages, code files, and key
                decisions—and pick it up in another tool without copy-pasting or pulling in
                unrelated history.
              </p>
            </div>

            {/* Actions + Endpoint Bar */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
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
                  className="inline-flex items-center gap-2 rounded-xl bg-[#111111] hover:bg-[#27272A] px-5 py-3 text-sm font-medium text-white transition-colors"
                >
                  <span>Open Setup Guide</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.a>

                <button
                  type="button"
                  onClick={() => onNavigate('/', 'how-it-works')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.10] bg-white hover:border-black/[0.2] px-5 py-3 text-sm font-medium text-[#111111] transition-colors"
                >
                  <span>See How It Works</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-white px-3.5 py-2.5 max-w-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="min-w-0 flex items-center gap-2">
                  <span className="rounded bg-[#2563EB]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#2563EB] shrink-0">
                    MCP
                  </span>
                  <code className="truncate font-mono text-xs text-[#111111]">{ENDPOINT_URL}</code>
                </div>
                <CopyButton
                  text={ENDPOINT_URL}
                  label="Copy"
                  copiedLabel="Copied"
                  className="py-1 px-2.5 text-[11px] shrink-0"
                />
              </div>
            </div>

            {/* 4-Surface Capability Matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
              {SURFACE_CARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-black/[0.08] bg-white/90 p-3 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                      <Icon className="h-3.5 w-3.5 text-[#2563EB]" />
                      <span>{item.title}</span>
                    </div>
                    <div className="text-[11px] leading-snug text-[#71717A]">{item.tools}</div>
                  </div>
                );
              })}
            </div>

            <div className="text-xs text-[#71717A]">
              MCP by <span className="font-medium text-[#111111]">Pragatheeswaran Kasinathan</span>
            </div>
          </motion.div>

          {/* RIGHT COLUMN (5 cols): Interactive Vertical Handoff Flow */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: EASE }}
            className="lg:col-span-5"
          >
            <div className="rounded-2xl border border-black/[0.12] bg-[#111215] bg-dark-grid p-5 sm:p-6 text-white shadow-[0_24px_60px_rgba(17,17,17,0.14)] space-y-5">
              {/* Top Route Switcher Pills */}
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-4">
                <div className="flex flex-wrap gap-1.5">
                  {LIVE_ROUTES.map((item, i) => {
                    const active = routeIdx === i;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setRouteIdx(i)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'bg-white text-[#111111]'
                            : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {item.tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Animated Vertical Flow */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={route.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASE }}
                  className="space-y-3"
                >
                  {/* Step 1: Source Tool */}
                  <div className="rounded-xl border border-white/[0.10] bg-[#18191D] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-sm font-semibold">
                        <BrandIcon name={route.from} className="h-4 w-4" />
                        <span>{route.from}</span>
                        <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                          {route.fromType}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[#71717A]">grab_conversation</span>
                    </div>

                    <div className="rounded-lg bg-black/50 border border-white/[0.06] px-3 py-2.5 font-mono text-xs text-[#E4E4E7]">
                      <span className="text-[#71717A]">$ </span>switchconvo grab{' '}
                      <span className="text-[#60A5FA]">{route.slot}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#A1A1AA]">
                      <span className="rounded bg-white/[0.06] px-2 py-0.5">
                        {route.turns} turns
                      </span>
                      <span className="rounded bg-white/[0.06] px-2 py-0.5 text-white">
                        {route.artifact}
                      </span>
                      <span className="rounded bg-white/[0.06] px-2 py-0.5">
                        {route.decisions} decisions
                      </span>
                    </div>
                  </div>

                  {/* Vault Connector */}
                  <div className="flex items-center justify-center gap-2.5 py-0.5">
                    <div className="h-px flex-1 bg-white/[0.08]" />
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#059669]/15 px-3 py-1 font-mono text-[11px] text-[#6EE7B7]">
                      <Lock className="h-3 w-3" />
                      <span>slot:{route.slot}</span>
                      <ArrowDown className="h-3 w-3" />
                    </div>
                    <div className="h-px flex-1 bg-white/[0.08]" />
                  </div>

                  {/* Step 2: Target Tool */}
                  <div className="rounded-xl border border-[#2563EB]/35 bg-[#161B26] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-sm font-semibold">
                        <BrandIcon name={route.to} className="h-4 w-4" />
                        <span>{route.to}</span>
                        <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                          {route.toType}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[#93C5FD]">
                        continue_conversation
                      </span>
                    </div>

                    <div className="rounded-lg bg-black/50 border border-white/[0.08] px-3 py-2.5 font-mono text-xs text-white flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="text-[#71717A]">&gt; </span>switchconvo continue{' '}
                        <span className="text-[#60A5FA]">{route.slot}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#6EE7B7] shrink-0">
                        <Check className="h-3.5 w-3.5" /> Loaded
                      </span>
                    </div>

                    <div className="flex items-center justify-between font-mono text-[11px] text-[#A1A1AA]">
                      <span className="inline-flex items-center gap-1.5 text-[#E4E4E7]">
                        <Code2 className="h-3.5 w-3.5 text-[#60A5FA]" />
                        {route.artifact} attached
                      </span>
                      <span>Active thread only</span>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </GridContainer>
    </section>
  );
}
