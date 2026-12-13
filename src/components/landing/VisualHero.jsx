import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Code2,
  Flame,
  GitBranch,
  Globe,
  Laptop,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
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
    grabCmd: 'switchconvo grab stripe-fix',
    continueCmd: 'switchconvo continue stripe-fix',
    vaultBadge: 'AES-256-GCM · slot:stripe-fix',
    chips: ['6 recent turns', 'routes/webhook.js', '2 decisions'],
    footerLeft: 'routes/webhook.js attached',
    footerRight: 'Active thread only',
    accent: 'blue'
  },
  {
    id: 'project-patch',
    tag: 'Project Patch',
    from: 'Cursor',
    fromType: 'IDE · Mode B',
    to: 'Antigravity',
    toType: 'Remote IDE',
    grabCmd: 'switchconvo grab project auth-v2',
    continueCmd: 'switchconvo continue auth-v2',
    vaultBadge: 'Patch Encrypted · .env stripped',
    chips: ['branch: feat/auth', 'patch_7k2m (3 files)', 'task_plan'],
    footerLeft: 'git apply --check ready',
    footerRight: 'Safe Resume Protocol',
    accent: 'emerald'
  },
  {
    id: 'teammate-share',
    tag: 'Teammate Share',
    from: 'Claude',
    fromType: 'Your Vault',
    to: 'Gemini',
    toType: 'Teammate',
    grabCmd: 'switchconvo share api-schema',
    continueCmd: 'switchconvo continue share:sc_9f4a',
    vaultBadge: 'Burn-After-Read · 1 use · 60m TTL',
    chips: ['schema.sql', 'Secrets redacted', 'Zero account link'],
    footerLeft: 'Auto-destroyed after read',
    footerRight: 'Cross-account safe',
    accent: 'violet'
  },
  {
    id: 'chat-cli',
    tag: 'Web → CLI',
    from: 'Gemini',
    fromType: 'Web App',
    to: 'OpenCode',
    toType: 'CLI',
    grabCmd: 'switchconvo grab redis-kv',
    continueCmd: 'switchconvo continue redis-kv',
    vaultBadge: 'Deflate -85% · slot:redis-kv',
    chips: ['5 recent turns', 'lib/cache.js', 'Open question'],
    footerLeft: 'lib/cache.js attached',
    footerRight: '~93% fewer tokens',
    accent: 'blue'
  }
];

const SURFACE_CARDS = [
  { title: 'IDEs', icon: Laptop, tools: 'Antigravity, Cursor' },
  { title: 'CLI', icon: Terminal, tools: 'Claude Code, OpenCode' },
  { title: 'Web Apps', icon: Globe, tools: 'Claude, Gemini Web' },
  { title: 'AI Chats', icon: MessageSquare, tools: 'Claude, Gemini, ChatGPT' }
];

const SUPPORTED_BRANDS = [
  'Claude',
  'Claude Code',
  'Gemini',
  'ChatGPT',
  'Cursor',
  'Antigravity',
  'OpenCode'
];

export default function VisualHero({ health, onNavigate }) {
  const [routeIdx, setRouteIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const route = LIVE_ROUTES[routeIdx];
  const isHealthy = health?.ok !== false;

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setRouteIdx((prev) => (prev + 1) % LIVE_ROUTES.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [paused]);

  return (
    <section
      id="overview"
      className="relative overflow-hidden border-b border-black/[0.08] bg-arch-grid pt-10 pb-14 sm:pt-16 sm:pb-20"
    >
      {/* Editorial ambient mesh + soft grid fade */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hero-ambient" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAFAF9]/35 via-[#FAFAF9]/75 to-[#FAFAF9]"
      />

      <GridContainer className="relative z-10 space-y-12 sm:space-y-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* LEFT COLUMN (7 cols): Crystal-Clear Value Prop */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="lg:col-span-7 space-y-6"
          >
            {/* Live Status Pill */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.08] bg-white/95 backdrop-blur px-3.5 py-1.5 text-xs font-medium text-[#52525B] shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#059669] opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#059669]" />
              </span>
              <span className="font-semibold text-[#111111]">
                {isHealthy ? 'MCP v2.1 Online' : 'SwitchConvo MCP v2.1'}
              </span>
              <span className="text-black/20">·</span>
              <span>Streamable HTTP</span>
              <span className="text-black/20">·</span>
              <span>OAuth 2.1 + AES-256-GCM</span>
            </div>

            {/* Headline & Subtext */}
            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-[-0.04em] text-[#111111] leading-[1.05]">
                Move any AI conversation{' '}
                <span className="bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#059669] bg-clip-text text-transparent">
                  across tools instantly.
                </span>
              </h1>
              <p className="text-base sm:text-[18px] leading-relaxed text-[#52525B] max-w-2xl">
                Say <code className="rounded-md bg-black/[0.06] px-1.5 py-0.5 font-mono text-[14px] font-semibold text-[#111111]">switchconvo grab</code> in one AI and{' '}
                <code className="rounded-md bg-[#2563EB]/10 px-1.5 py-0.5 font-mono text-[14px] font-semibold text-[#1D4ED8]">switchconvo continue</code> in another. Transfer only the active chat, pinned code, git patches, or burn-after-read teammate shares—with zero copy-pasting and zero memory bleed.
              </p>
            </div>

            {/* Quick Capability Highlights */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#3F3F46]">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                <span>Secret Redaction Firewall</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                <GitBranch className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Mode A/B Git Patches</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                <Flame className="h-3.5 w-3.5 text-[#EA580C]" />
                <span>Burn-After-Read Shares</span>
              </span>
            </div>

            {/* Primary Actions + Copyable Endpoint Bar */}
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
                  className="inline-flex items-center gap-2 rounded-xl bg-[#111111] hover:bg-[#27272A] px-5 py-3 text-sm font-medium text-white transition-colors shadow-[0_8px_20px_rgba(17,17,17,0.16)]"
                >
                  <span>Connect in 30 Seconds</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.a>

                <button
                  type="button"
                  onClick={() => onNavigate('/', 'commands')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.10] bg-white hover:border-black/[0.22] px-5 py-3 text-sm font-medium text-[#111111] transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                >
                  <Sparkles className="h-4 w-4 text-[#2563EB]" />
                  <span>Explore Commands</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 max-w-xl shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="rounded-md bg-[#2563EB]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2563EB] shrink-0">
                    MCP URL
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              {SURFACE_CARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-black/[0.08] bg-white/95 p-3 space-y-1 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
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
          </motion.div>

          {/* RIGHT COLUMN (5 cols): Interactive Live Handoff Simulator */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: EASE }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="lg:col-span-5"
          >
            <div className="rounded-2xl border border-white/[0.12] bg-[#0F1014] bg-dark-grid p-5 sm:p-6 text-white dark-card-glow space-y-5 relative overflow-hidden">
              {/* Subtle top accent glow inside dark card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 right-0 h-44 w-56 rounded-full bg-[#2563EB]/20 blur-3xl"
              />

              {/* Window Chrome + Route Tabs */}
              <div className="relative z-10 space-y-3 border-b border-white/[0.08] pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                    <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                      Live Handoff Preview
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#6EE7B7]">
                    {paused ? 'Paused' : 'Auto-playing'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {LIVE_ROUTES.map((item, i) => {
                    const active = routeIdx === i;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setRouteIdx(i);
                          setPaused(true);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                          active
                            ? 'bg-white text-[#111111] shadow-sm'
                            : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white hover:bg-white/[0.10]'
                        }`}
                      >
                        {item.tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Animated Vertical Transfer Pipeline */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={route.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EASE }}
                  className="relative z-10 space-y-3"
                >
                  {/* Step 1: Source Tool */}
                  <div className="rounded-xl border border-white/[0.10] bg-[#17181E] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-sm font-semibold">
                        <BrandIcon name={route.from} className="h-4 w-4" />
                        <span>{route.from}</span>
                        <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                          {route.fromType}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[#71717A]">Step 1 · Save</span>
                    </div>

                    <div className="rounded-lg bg-black/55 border border-white/[0.07] px-3 py-2.5 font-mono text-xs text-[#F4F4F5]">
                      <span className="text-[#71717A]">&gt; </span>
                      <span>{route.grabCmd}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#A1A1AA]">
                      {route.chips.map((chip) => (
                        <span key={chip} className="rounded-md bg-white/[0.06] border border-white/[0.05] px-2 py-0.5 text-[#E4E4E7]">
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Animated Encrypted Vault Connector */}
                  <div className="flex items-center justify-center gap-2.5 py-0.5">
                    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/[0.12] to-white/[0.12]" />
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/35 bg-[#059669]/15 px-3 py-1 font-mono text-[11px] text-[#6EE7B7]">
                      <Lock className="h-3 w-3 shrink-0" />
                      <span>{route.vaultBadge}</span>
                      <ArrowDown className="h-3 w-3 shrink-0 animate-beam" />
                    </div>
                    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-white/[0.12] to-white/[0.12]" />
                  </div>

                  {/* Step 2: Target Tool */}
                  <div className="rounded-xl border border-[#2563EB]/40 bg-[#141A29] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-sm font-semibold">
                        <BrandIcon name={route.to} className="h-4 w-4" />
                        <span>{route.to}</span>
                        <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                          {route.toType}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[#93C5FD]">Step 2 · Resume</span>
                    </div>

                    <div className="rounded-lg bg-black/55 border border-white/[0.08] px-3 py-2.5 font-mono text-xs text-white flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="text-[#71717A]">&gt; </span>
                        <span>{route.continueCmd}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#059669]/20 px-2 py-0.5 text-[10px] font-semibold text-[#6EE7B7] shrink-0">
                        <Check className="h-3 w-3" /> Loaded
                      </span>
                    </div>

                    <div className="flex items-center justify-between font-mono text-[11px] text-[#A1A1AA]">
                      <span className="inline-flex items-center gap-1.5 text-[#E4E4E7]">
                        <Code2 className="h-3.5 w-3.5 text-[#60A5FA]" />
                        {route.footerLeft}
                      </span>
                      <span>{route.footerRight}</span>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>

        {/* International Trust & Compatibility Strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2, ease: EASE }}
          className="rounded-2xl border border-black/[0.08] bg-white/85 backdrop-blur px-5 py-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
        >
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A] mr-1">
              Works seamlessly with
            </span>
            {SUPPORTED_BRANDS.map((brand) => (
              <span
                key={brand}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.07] bg-[#FAFAF9] px-2.5 py-1 text-xs font-medium text-[#111111]"
              >
                <BrandIcon name={brand} className="h-3.5 w-3.5" />
                <span>{brand}</span>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#52525B] border-t border-black/[0.06] pt-3 lg:border-t-0 lg:pt-0 lg:border-l lg:pl-5 shrink-0">
            <span className="font-mono">
              <strong className="text-[#111111]">7</strong> MCP Tools
            </span>
            <span className="font-mono">
              <strong className="text-[#111111]">6</strong> Prompts
            </span>
            <span className="font-mono">
              <strong className="text-[#111111]">0</strong> Backend Deps
            </span>
            <span className="text-[#71717A] hidden xl:inline">
              by <strong className="font-medium text-[#111111]">Pragatheeswaran Kasinathan</strong>
            </span>
          </div>
        </motion.div>
      </GridContainer>
    </section>
  );
}
