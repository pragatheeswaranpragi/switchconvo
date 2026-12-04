import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Zap
} from 'lucide-react';
import {
  BRAND_META,
  BrandBadge,
  BrandIcon,
  SwitchConvoLogo
} from '../BrandLogos';
import { ENDPOINT_URL, PROTOCOL_VERSION } from '../../data/switchconvoData';
import CopyButton from '../CopyButton';

const SILKY_EASE = [0.22, 1, 0.36, 1];

const LIVE_ROUTES = [
  {
    id: 'c2g',
    from: 'Claude',
    fromSub: 'Desktop',
    to: 'Gemini',
    toSub: 'Mobile',
    artifact: 'token.js',
    turns: '6 turns',
    slot: 'auth-flow'
  },
  {
    id: 'g2a',
    from: 'Gemini',
    fromSub: 'Web',
    to: 'Antigravity',
    toSub: 'IDE',
    artifact: 'schema.sql',
    turns: '9 turns',
    slot: 'oauth-v2'
  },
  {
    id: 'cur2c',
    from: 'Cursor',
    fromSub: 'IDE',
    to: 'Claude',
    toSub: 'iOS App',
    artifact: 'store.js',
    turns: '5 turns',
    slot: 'redis-kv'
  },
  {
    id: 'gpt2g',
    from: 'ChatGPT',
    fromSub: 'Web',
    to: 'Gemini',
    toSub: 'Web',
    artifact: 'diff.patch',
    turns: '8 turns',
    slot: 'api-edge'
  }
];

const PLATFORMS = ['Claude', 'Gemini', 'ChatGPT', 'Cursor', 'Antigravity'];

export default function VisualHero({ health, onNavigate }) {
  const [routeIdx, setRouteIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setRouteIdx((prev) => (prev + 1) % LIVE_ROUTES.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const route = LIVE_ROUTES[routeIdx];
  const fromMeta = BRAND_META[route.from] || BRAND_META.Claude;
  const toMeta = BRAND_META[route.to] || BRAND_META.Gemini;
  const isHealthy = health?.ok !== false;

  return (
    <section id="overview" className="relative pt-10 pb-14 sm:pt-14 sm:pb-20">
      {/* Subtle ambient daylight mesh */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-24 -z-10 overflow-hidden">
        <div className="mx-auto relative h-[520px] max-w-6xl">
          <div className="absolute left-[10%] top-8 h-[320px] w-[420px] rounded-full bg-[#D97757]/[0.09] blur-[135px]" />
          <div className="absolute right-[8%] top-0 h-[360px] w-[520px] rounded-full bg-[#007AFF]/[0.11] blur-[140px]" />
          <div className="absolute right-[26%] top-28 h-[240px] w-[360px] rounded-full bg-[#5856D6]/[0.09] blur-[130px]" />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-9 lg:grid-cols-12 lg:items-center lg:gap-10">
          {/* LEFT COLUMN: Clean Headline, Real Brand Logo Chips, CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: SILKY_EASE }}
            className="lg:col-span-5 text-left space-y-6"
          >
            {/* Live status pill */}
            <div className="inline-flex items-center gap-2 rounded-full bg-white/85 backdrop-blur-xl border border-black/[0.06] border-t-white px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] shadow-[0_6px_18px_rgba(15,23,42,0.05)]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34C759] opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34C759]" />
              </span>
              <span>MCP {PROTOCOL_VERSION}</span>
              <span className="text-black/20">·</span>
              <span className="text-[#6E6E73]">
                {isHealthy ? 'Cloud Bridge Live' : 'SwitchConvo v2.1'}
              </span>
            </div>

            <h1 className="text-4xl font-semibold tracking-[-0.035em] text-[#1D1D1F] sm:text-5xl xl:text-[54px] leading-[1.06]">
              Switch AI mid-thought.
              <br />
              <span className="bg-gradient-to-r from-[#007AFF] via-[#5856D6] to-[#0071A4] bg-clip-text text-transparent">
                Zero context lost.
              </span>
            </h1>

            {/* Crisp Brand Logo Platform Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {PLATFORMS.map((name, i) => (
                <motion.span
                  key={name}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.05 * i, ease: SILKY_EASE }}
                  className="inline-flex items-center gap-2 rounded-full bg-white/90 border border-black/[0.06] px-3 py-1.5 text-xs font-medium text-[#1D1D1F] shadow-[0_4px_12px_rgba(15,23,42,0.04)]"
                >
                  <BrandIcon name={name} className="h-3.5 w-3.5" />
                  <span>{name}</span>
                </motion.span>
              ))}
            </div>

            {/* Dual Pill CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.a
                href="/docs#install"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  onNavigate('/docs', 'install');
                }}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.2, ease: SILKY_EASE }}
                className="inline-flex items-center gap-2 rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(0,122,255,0.30)] border border-white/25 transition-colors"
              >
                <BookOpen className="h-4 w-4" />
                <span>Setup & Docs</span>
                <ArrowRight className="h-4 w-4" />
              </motion.a>

              <motion.button
                type="button"
                onClick={() => onNavigate('/', 'how-it-works')}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.2, ease: SILKY_EASE }}
                className="inline-flex items-center gap-2 rounded-full bg-white/90 hover:bg-white backdrop-blur-xl px-5 py-3 text-sm font-medium text-[#1D1D1F] border border-black/[0.07] border-t-white shadow-[0_8px_22px_rgba(15,23,42,0.05)] transition-colors"
              >
                <Play className="h-3.5 w-3.5 text-[#007AFF] fill-[#007AFF]" />
                <span>Live Simulator</span>
              </motion.button>
            </div>

            {/* Endpoint Capsule + Trust Strip */}
            <div className="space-y-3 pt-1">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-white/90 backdrop-blur-xl border border-black/[0.06] px-3 py-1.5 shadow-[0_6px_18px_rgba(15,23,42,0.04)]">
                <code className="truncate font-mono text-xs font-medium text-[#0066CC] pl-1">
                  {ENDPOINT_URL}
                </code>
                <CopyButton text={ENDPOINT_URL} label="Copy" copiedLabel="Copied" className="py-1 px-2.5 text-[11px] shrink-0" />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#6E6E73]">
                <span className="inline-flex items-center gap-1.5 text-[#1D1D1F]">
                  <Zap className="h-3.5 w-3.5 text-[#FF9500]" />
                  1.2s Handoff
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#1D1D1F]">
                  <Sparkles className="h-3.5 w-3.5 text-[#5856D6]" />
                  0 Memory Bleed
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#1D1D1F]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#34C759]" />
                  AES-256-GCM
                </span>
              </div>
            </div>
          </motion.div>

          {/* RIGHT COLUMN: Silky Living Vector + Glassmorphic Logo Handoff Stage */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08, ease: SILKY_EASE }}
            className="lg:col-span-7"
          >
            <div className="relative rounded-[32px] bg-white/85 backdrop-blur-2xl border border-black/[0.06] border-t-white shadow-[0_30px_80px_rgba(15,23,42,0.09),0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
              {/* Minimal macOS Header + Interactive Route Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.05] bg-white/80 px-4 py-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]/90" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]/90" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]/90" />
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded-full bg-black/[0.04] p-1">
                  {LIVE_ROUTES.map((item, i) => {
                    const active = routeIdx === i;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setRouteIdx(i)}
                        className={`relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-route-pill"
                            transition={{ duration: 0.35, ease: SILKY_EASE }}
                            className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08)]"
                          />
                        )}
                        <BrandIcon name={item.from} className="relative z-10 h-3 w-3" />
                        <span className="relative z-10 text-[#86868B]">→</span>
                        <BrandIcon name={item.to} className="relative z-10 h-3 w-3" />
                        <span className="relative z-10 hidden sm:inline font-semibold">{item.to}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fluid Living Animation Canvas */}
              <div className="relative px-5 py-8 sm:px-8 sm:py-10 bg-gradient-to-b from-[#FBFBFE] via-[#F7F8FC] to-[#F3F5FA] overflow-hidden">
                {/* Soft subtle architectural dot grid */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-40"
                  style={{
                    backgroundImage: 'radial-gradient(rgba(15,23,42,0.14) 1px, transparent 1px)',
                    backgroundSize: '22px 22px',
                    maskImage: 'radial-gradient(ellipse 75% 75% at 50% 50%, black 35%, transparent 100%)',
                    WebkitMaskImage: 'radial-gradient(ellipse 75% 75% at 50% 50%, black 35%, transparent 100%)'
                  }}
                />

                {/* Dynamically tinted soft ambient halos matching Source & Target AI brand colors */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-10 top-1/2 -translate-y-1/2 h-56 w-56 rounded-full blur-[75px] transition-colors duration-700"
                  style={{ backgroundColor: fromMeta.glow }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 top-1/2 -translate-y-1/2 h-56 w-56 rounded-full blur-[75px] transition-colors duration-700"
                  style={{ backgroundColor: toMeta.glow }}
                />

                {/* Top Center Floating Encryption Pill */}
                <div className="relative z-10 flex justify-center mb-6">
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/90 backdrop-blur-xl border border-black/[0.06] px-3.5 py-1.5 shadow-[0_6px_20px_rgba(15,23,42,0.05)]">
                    <Lock className="h-3 w-3 text-[#1E7E34]" />
                    <span className="text-[11px] font-semibold text-[#1D1D1F]">AES-256-GCM</span>
                    <span className="h-3 w-px bg-black/10" />
                    <span className="font-mono text-[11px] font-medium text-[#0066CC]">
                      slot:{route.slot}
                    </span>
                  </div>
                </div>

                {/* CENTERPIECE: Perfectly Aligned 3-Node Brand Logo Bridge + Silky SVG Optical Stream */}
                <div className="relative z-10">
                  {/* Continuous Smooth SVG Optical Bezier Conduit (behind nodes) */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 640 160"
                    className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[140px] w-full overflow-visible"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient id="silkyFlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor={fromMeta.color} stopOpacity="0.45" />
                        <stop offset="50%" stopColor="#34C759" stopOpacity="0.85" />
                        <stop offset="100%" stopColor={toMeta.color} stopOpacity="0.55" />
                      </linearGradient>
                      <filter id="softBeamGlow" x="-20%" y="-40%" width="140%" height="180%">
                        <feGaussianBlur stdDeviation="4" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    {/* Base silky glass tracks */}
                    <path
                      id="upperOpticalPath"
                      d="M 96 80 C 195 28, 255 28, 320 80 C 385 132, 445 132, 544 80"
                      fill="none"
                      stroke="rgba(15, 23, 42, 0.06)"
                      strokeWidth="2"
                    />
                    <path
                      id="centerOpticalPath"
                      d="M 96 80 C 200 80, 440 80, 544 80"
                      fill="none"
                      stroke="url(#silkyFlowGrad)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      id="lowerOpticalPath"
                      d="M 96 80 C 195 132, 255 132, 320 80 C 385 28, 445 28, 544 80"
                      fill="none"
                      stroke="rgba(15, 23, 42, 0.05)"
                      strokeWidth="1.5"
                      strokeDasharray="4 6"
                    />

                    {/* Silky continuous glowing photons gliding along smooth paths (GPU-smooth native SVG animateMotion) */}
                    <circle r="5" fill="#007AFF" filter="url(#softBeamGlow)">
                      <animateMotion
                        dur="2.8s"
                        repeatCount="indefinite"
                        keyPoints="0;1"
                        keyTimes="0;1"
                        calcMode="spline"
                        keySplines="0.42 0 0.58 1"
                      >
                        <mpath href="#centerOpticalPath" />
                      </animateMotion>
                      <animate
                        attributeName="opacity"
                        values="0;1;1;0"
                        keyTimes="0;0.15;0.85;1"
                        dur="2.8s"
                        repeatCount="indefinite"
                      />
                    </circle>

                    <circle r="3.5" fill={fromMeta.color} filter="url(#softBeamGlow)">
                      <animateMotion
                        dur="3.4s"
                        begin="0.6s"
                        repeatCount="indefinite"
                        keyPoints="0;1"
                        keyTimes="0;1"
                        calcMode="spline"
                        keySplines="0.42 0 0.58 1"
                      >
                        <mpath href="#upperOpticalPath" />
                      </animateMotion>
                      <animate
                        attributeName="opacity"
                        values="0;0.9;0.9;0"
                        keyTimes="0;0.15;0.85;1"
                        dur="3.4s"
                        begin="0.6s"
                        repeatCount="indefinite"
                      />
                    </circle>

                    <circle r="3.5" fill="#34C759" filter="url(#softBeamGlow)">
                      <animateMotion
                        dur="3.8s"
                        begin="1.3s"
                        repeatCount="indefinite"
                        keyPoints="0;1"
                        keyTimes="0;1"
                        calcMode="spline"
                        keySplines="0.42 0 0.58 1"
                      >
                        <mpath href="#lowerOpticalPath" />
                      </animateMotion>
                      <animate
                        attributeName="opacity"
                        values="0;0.85;0.85;0"
                        keyTimes="0;0.15;0.85;1"
                        dur="3.8s"
                        begin="1.3s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  </svg>

                  {/* 3 Tactile Floating Medallions */}
                  <div className="relative grid grid-cols-3 items-center py-6">
                    {/* LEFT: Source AI Brand Medallion */}
                    <div className="flex flex-col items-center gap-2.5">
                      <motion.div
                        key={`src-medallion-${route.id}`}
                        initial={{ opacity: 0.4, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.45, ease: SILKY_EASE }}
                        className="relative"
                      >
                        <motion.div
                          animate={{ scale: [1, 1.18, 1], opacity: [0.35, 0.08, 0.35] }}
                          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute -inset-2.5 rounded-[24px]"
                          style={{ backgroundColor: fromMeta.glow }}
                        />
                        <div className="relative">
                          <BrandBadge name={route.from} size="lg" active />
                        </div>
                      </motion.div>
                      <div className="text-center">
                        <div className="text-xs font-semibold text-[#1D1D1F]">{route.from}</div>
                        <div className="text-[10px] text-[#6E6E73]">{route.fromSub}</div>
                      </div>
                    </div>

                    {/* CENTER: Breathing SwitchConvo Encrypted Vault Hub */}
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="relative flex h-20 w-20 items-center justify-center">
                        {/* Soft rotating fine orbital ring */}
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                          className="absolute inset-0 rounded-full border border-dashed border-[#007AFF]/25"
                        />
                        {/* Gentle breathing halo */}
                        <motion.div
                          animate={{ scale: [0.96, 1.08, 0.96], opacity: [0.45, 0.18, 0.45] }}
                          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute inset-1.5 rounded-full bg-gradient-to-tr from-[#007AFF]/18 via-[#5856D6]/14 to-[#34C759]/20 blur-md"
                        />
                        <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-[18px] bg-white/95 border border-black/[0.06] shadow-[0_14px_34px_rgba(0,122,255,0.16),inset_0_1px_0_rgba(255,255,255,1)]">
                          <SwitchConvoLogo className="h-8 w-8" />
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-[11px] font-semibold text-[#1D1D1F]">SwitchConvo</div>
                        <div className="font-mono text-[10px] text-[#1E7E34]">18ms · Encrypted</div>
                      </div>
                    </div>

                    {/* RIGHT: Target AI Brand Medallion */}
                    <div className="flex flex-col items-center gap-2.5">
                      <motion.div
                        key={`dst-medallion-${route.id}`}
                        initial={{ opacity: 0.4, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.45, delay: 0.08, ease: SILKY_EASE }}
                        className="relative"
                      >
                        <motion.div
                          animate={{ scale: [1, 1.18, 1], opacity: [0.35, 0.08, 0.35] }}
                          transition={{ duration: 3.6, delay: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute -inset-2.5 rounded-[24px]"
                          style={{ backgroundColor: toMeta.glow }}
                        />
                        <div className="relative">
                          <BrandBadge name={route.to} size="lg" active />
                        </div>
                      </motion.div>
                      <div className="text-center">
                        <div className="text-xs font-semibold text-[#1D1D1F]">{route.to}</div>
                        <div className="text-[10px] text-[#6E6E73]">{route.toSub}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Sleek Live Handoff Cards (Silky Fade) */}
                <div className="relative z-10 mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <motion.div
                    key={`card-from-${route.id}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: SILKY_EASE }}
                    className="rounded-2xl bg-white/90 backdrop-blur-xl border border-black/[0.06] border-t-white p-3.5 shadow-[0_10px_24px_rgba(15,23,42,0.04)]"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D1D1F]">
                        <BrandIcon name={route.from} className="h-3.5 w-3.5" />
                        <span>Grabbed from {route.from}</span>
                      </span>
                      <span className="font-mono text-[10px] text-[#6E6E73]">{route.turns}</span>
                    </div>
                    <div className="mt-2 rounded-xl bg-black/[0.03] px-3 py-1.5 text-xs font-medium text-[#1D1D1F]">
                      “Brainer grab this as <span className="font-mono text-[#0066CC]">{route.slot}</span>”
                    </div>
                  </motion.div>

                  <motion.div
                    key={`card-to-${route.id}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.08, ease: SILKY_EASE }}
                    className="rounded-2xl bg-white/90 backdrop-blur-xl border border-black/[0.06] border-t-white p-3.5 shadow-[0_10px_24px_rgba(15,23,42,0.04)]"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D1D1F]">
                        <BrandIcon name={route.to} className="h-3.5 w-3.5" />
                        <span>Restored in {route.to}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#1E7E34]">
                        <CheckCircle2 className="h-3 w-3" />
                        100%
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between rounded-xl bg-[#007AFF]/[0.06] border border-[#007AFF]/12 px-3 py-1.5 text-xs font-medium text-[#0066CC]">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                        <Code2 className="h-3.5 w-3.5" />
                        {route.artifact}
                      </span>
                      <span className="text-[10px] text-[#1E7E34] font-semibold">0 bleed</span>
                    </div>
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
