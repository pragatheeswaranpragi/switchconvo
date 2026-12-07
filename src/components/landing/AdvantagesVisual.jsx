import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  GitBranch,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap
} from 'lucide-react';
import SpotlightCard from '../SpotlightCard';
import {
  BRAND_META,
  BrandBadge,
  BrandIcon,
  SwitchConvoLogo
} from '../BrandLogos';
import { VIEWPORT_CONFIG } from '../../data/switchconvoData';

const SILKY_EASE = [0.22, 1, 0.36, 1];

const CONSTELLATION_NODES = [
  { name: 'Claude Code', env: 'CLI Agent · OAuth 2.1', x: 14, y: 22, path: 'M 95 58 C 185 58, 215 110, 300 110' },
  { name: 'Antigravity', env: 'Agentic IDE · MCP Resources', x: 86, y: 22, path: 'M 505 58 C 415 58, 385 110, 300 110' },
  { name: 'OpenCode', env: 'Terminal CLI · Remote MCP', x: 14, y: 78, path: 'M 95 166 C 185 166, 215 110, 300 110' },
  { name: 'Cursor', env: 'IDE · mcp_config', x: 50, y: 86, path: 'M 300 185 C 300 155, 300 135, 300 110' },
  { name: 'Gemini', env: 'Web · Mobile App', x: 86, y: 78, path: 'M 505 166 C 415 166, 385 110, 300 110' }
];

const LINEAGE_HOPS = [
  { rev: 'v1', ai: 'Claude Code', detail: 'Architecture + webhook.js pinned', slot: 'auth-flow' },
  { rev: 'v2', ai: 'Antigravity', detail: 'append · Edge cases + RFC 7009', slot: 'auth-flow' },
  { rev: 'v3', ai: 'OpenCode', detail: 'switchconvo://slots/auth-flow in CLI', slot: 'auth-flow' }
];

const TTL_PROFILES = {
  '1h': {
    label: 'Ephemeral',
    latency: '14ms',
    slots: '12 / 50',
    line: 'M 0 92 C 55 82, 95 52, 150 62 C 205 72, 245 34, 300 44 C 355 54, 405 72, 460 66',
    area: 'M 0 92 C 55 82, 95 52, 150 62 C 205 72, 245 34, 300 44 C 355 54, 405 72, 460 66 L 460 120 L 0 120 Z',
    dots: [
      { cx: 150, cy: 62 },
      { cx: 300, cy: 44 },
      { cx: 460, cy: 66 }
    ]
  },
  '24h': {
    label: 'Default TTL',
    latency: '18ms',
    slots: '24 / 50',
    line: 'M 0 84 C 60 66, 105 34, 160 44 C 215 54, 250 18, 310 28 C 365 38, 410 48, 460 32',
    area: 'M 0 84 C 60 66, 105 34, 160 44 C 215 54, 250 18, 310 28 C 365 38, 410 48, 460 32 L 460 120 L 0 120 Z',
    dots: [
      { cx: 160, cy: 44 },
      { cx: 310, cy: 28 },
      { cx: 460, cy: 32 }
    ]
  },
  '7d': {
    label: 'Long Sprint',
    latency: '20ms',
    slots: '38 / 50',
    line: 'M 0 68 C 55 52, 100 22, 155 28 C 215 34, 260 14, 320 20 C 375 26, 415 16, 460 22',
    area: 'M 0 68 C 55 52, 100 22, 155 28 C 215 34, 260 14, 320 20 C 375 26, 415 16, 460 22 L 460 120 L 0 120 Z',
    dots: [
      { cx: 155, cy: 28 },
      { cx: 320, cy: 20 },
      { cx: 460, cy: 22 }
    ]
  }
};

const METRICS = [
  { value: '0', label: 'Backend npm Deps', accent: 'text-[#1E7E34]' },
  { value: '256-bit', label: 'Per-Email AES-GCM', accent: 'text-[#0066CC]' },
  { value: '3 Specs', label: 'MCP 2025-06 to 2024-11', accent: 'text-[#5856D6]' },
  { value: '$0 / mo', label: 'Cloud Run + Upstash', accent: 'text-[#D97706]' }
];

export default function AdvantagesVisual() {
  const [activeBrand, setActiveBrand] = useState('Claude Code');
  const [vaultEncrypted, setVaultEncrypted] = useState(true);
  const [hopIdx, setHopIdx] = useState(1);
  const [ttlKey, setTtlKey] = useState('24h');

  const activeNode =
    CONSTELLATION_NODES.find((n) => n.name === activeBrand) || CONSTELLATION_NODES[0];
  const ttl = TTL_PROFILES[ttlKey];

  return (
    <section id="advantages" className="relative py-16 sm:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-16 -z-10 flex justify-center">
        <div className="h-[360px] w-[720px] rounded-full bg-[#5856D6]/[0.07] blur-[150px]" />
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
        {/* Refined Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={{ duration: 0.55, ease: SILKY_EASE }}
          className="text-center max-w-2xl mx-auto"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-black/[0.06] px-3.5 py-1 text-xs font-semibold text-[#5856D6] shadow-[0_4px_12px_rgba(15,23,42,0.04)]">
            <Layers className="h-3.5 w-3.5" />
            <span>Key Advantages</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#1D1D1F] sm:text-5xl">
            Engineered to feel invisible.
          </h2>
        </motion.div>

        {/* Smooth Fluid 12-Column Glass Bento */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* CARD 1 (7 cols): Smooth Cross-AI Brand Logo Constellation */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ duration: 0.55, ease: SILKY_EASE }}
            className="md:col-span-7"
          >
            <SpotlightCard
              spotlightColor="rgba(0, 122, 255, 0.08)"
              hoverLift={false}
              className="h-full p-6 sm:p-7 flex flex-col justify-between gap-4 border-black/[0.06]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                    One URL. Every AI Connected.
                  </h3>
                  <div className="text-xs text-[#6E6E73]">
                    Hover or tap any platform · Zero browser extensions
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#007AFF]/[0.08] px-3 py-1 text-[11px] font-semibold text-[#0066CC]">
                  <BrandIcon name={activeNode.name} className="h-3.5 w-3.5" />
                  <span>{activeNode.name}</span>
                  <span className="text-[#0066CC]/40">·</span>
                  <span className="font-normal text-[#6E6E73]">{activeNode.env}</span>
                </span>
              </div>

              {/* Fluid Animated Logo Constellation Canvas */}
              <div className="relative h-[230px] sm:h-[250px] w-full rounded-[24px] bg-gradient-to-b from-[#FBFBFD] to-[#F3F5FA] border border-black/[0.045] overflow-hidden">
                {/* Soft subtle radial dot matrix */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-35"
                  style={{
                    backgroundImage: 'radial-gradient(rgba(15,23,42,0.14) 1px, transparent 1px)',
                    backgroundSize: '20px 20px',
                    maskImage: 'radial-gradient(circle at 50% 50%, black 35%, transparent 95%)',
                    WebkitMaskImage: 'radial-gradient(circle at 50% 50%, black 35%, transparent 95%)'
                  }}
                />

                {/* Silky Optical Splines from every AI Logo to Central SwitchConvo Hub */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 600 220"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  preserveAspectRatio="none"
                >
                  {CONSTELLATION_NODES.map((node, idx) => {
                    const meta = BRAND_META[node.name];
                    const isFocused = activeBrand === node.name;
                    const pathId = `constellation-path-${node.name}`;
                    return (
                      <g key={node.name}>
                        <path
                          id={pathId}
                          d={node.path}
                          fill="none"
                          stroke={isFocused ? meta.color : 'rgba(15, 23, 42, 0.09)'}
                          strokeOpacity={isFocused ? 0.65 : 1}
                          strokeWidth={isFocused ? 2.4 : 1.5}
                          strokeLinecap="round"
                          style={{ transition: 'stroke 0.45s ease, stroke-width 0.35s ease' }}
                        />
                        <circle
                          r={isFocused ? 4 : 2.6}
                          fill={meta.color}
                          opacity={isFocused ? 0.95 : 0.45}
                        >
                          <animateMotion
                            dur={`${3 + idx * 0.45}s`}
                            repeatCount="indefinite"
                            keyPoints="0;1"
                            keyTimes="0;1"
                            calcMode="spline"
                            keySplines="0.42 0 0.58 1"
                          >
                            <mpath href={`#${pathId}`} />
                          </animateMotion>
                          <animate
                            attributeName="opacity"
                            values="0;0.9;0.9;0"
                            keyTimes="0;0.15;0.85;1"
                            dur={`${3 + idx * 0.45}s`}
                            repeatCount="indefinite"
                          />
                        </circle>
                      </g>
                    );
                  })}
                </svg>

                {/* Central Breathing SwitchConvo Hub */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                  <motion.div
                    animate={{ scale: [0.95, 1.12, 0.95], opacity: [0.45, 0.15, 0.45] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute -inset-4 rounded-full bg-gradient-to-tr from-[#007AFF]/20 via-[#5856D6]/15 to-[#34C759]/20 blur-lg"
                  />
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-[18px] bg-white/95 border border-black/[0.06] shadow-[0_14px_34px_rgba(0,122,255,0.16)]">
                    <SwitchConvoLogo className="h-8 w-8" />
                  </div>
                </div>

                {/* Floating Brand Logo Nodes */}
                {CONSTELLATION_NODES.map((node) => {
                  const isFocused = activeBrand === node.name;
                  return (
                    <motion.button
                      key={node.name}
                      type="button"
                      onMouseEnter={() => setActiveBrand(node.name)}
                      onClick={() => setActiveBrand(node.name)}
                      whileHover={{ scale: 1.08 }}
                      transition={{ duration: 0.3, ease: SILKY_EASE }}
                      style={{ left: `${node.x}%`, top: `${node.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 focus:outline-none"
                    >
                      <BrandBadge name={node.name} size="md" active={isFocused} />
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          isFocused
                            ? 'bg-white text-[#1D1D1F] shadow-sm'
                            : 'text-[#6E6E73]'
                        }`}
                      >
                        {node.name}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </SpotlightCard>
          </motion.div>

          {/* CARD 2 (5 cols): Breathing Frosted Isolation Vault */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ duration: 0.55, delay: 0.06, ease: SILKY_EASE }}
            className="md:col-span-5"
          >
            <SpotlightCard
              spotlightColor="rgba(52, 199, 89, 0.09)"
              hoverLift={false}
              className="h-full p-6 sm:p-7 flex flex-col justify-between gap-4 border-black/[0.06]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                    Zero-Bleed Encrypted Vault
                  </h3>
                  <div className="text-xs text-[#6E6E73]">
                    Per-email HKDF · Strict chat firewall
                  </div>
                </div>

                {/* Smooth macOS Switch */}
                <button
                  type="button"
                  aria-label="Toggle AES-256 Encryption Preview"
                  onClick={() => setVaultEncrypted((v) => !v)}
                  className={`relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors duration-300 ${
                    vaultEncrypted ? 'bg-[#34C759]' : 'bg-black/[0.14]'
                  }`}
                >
                  <motion.div
                    layout
                    transition={{ duration: 0.3, ease: SILKY_EASE }}
                    className={`h-5 w-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] ${
                      vaultEncrypted ? 'ml-auto' : 'ml-0'
                    }`}
                  />
                </button>
              </div>

              {/* Breathing Concentric Glass Shield Stage */}
              <div className="relative h-[185px] w-full rounded-[24px] bg-gradient-to-b from-[#F9FBFE] to-[#F2F7F5] border border-black/[0.045] flex items-center justify-center overflow-hidden">
                {/* Outer breathing perimeter ring */}
                <motion.div
                  animate={{
                    scale: vaultEncrypted ? [1, 1.07, 1] : 0.94,
                    opacity: vaultEncrypted ? [0.6, 0.25, 0.6] : 0.15
                  }}
                  transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute h-40 w-40 rounded-full border border-[#34C759]/35 bg-[#34C759]/[0.03]"
                />
                {/* Inner subtle ring */}
                <motion.div
                  animate={{
                    scale: vaultEncrypted ? [1, 1.04, 1] : 0.96,
                    opacity: vaultEncrypted ? [0.85, 0.45, 0.85] : 0.25
                  }}
                  transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute h-28 w-28 rounded-full border border-[#007AFF]/25 bg-white/40 backdrop-blur-sm"
                />

                {/* Core Glass Lock Orb */}
                <motion.div
                  animate={{ y: [0, -3, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-white shadow-[0_14px_30px_rgba(52,199,89,0.22)] transition-colors duration-500 ${
                    vaultEncrypted
                      ? 'bg-gradient-to-br from-[#34C759] to-[#007AFF] text-white'
                      : 'bg-white text-[#6E6E73]'
                  }`}
                >
                  <Lock className="h-6 w-6" />
                </motion.div>

                {/* Soft Floating Context Badges */}
                <motion.div
                  animate={{ y: [0, -4, 0] }}
                  transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-white/90 border border-[#34C759]/25 px-2.5 py-1 text-[10px] font-semibold text-[#1E7E34] shadow-sm"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  Current Thread
                </motion.div>

                <motion.div
                  animate={{ y: [0, 4, 0] }}
                  transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute right-3.5 bottom-3.5 inline-flex items-center gap-1 rounded-full bg-white/85 border border-black/[0.06] px-2.5 py-1 text-[10px] font-medium text-[#86868B] line-through"
                >
                  Global Memory
                </motion.div>
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#6E6E73]">
                  {vaultEncrypted ? 'aes-256-gcm · hkdf' : 'dev plaintext mode'}
                </span>
                <span className={`inline-flex items-center gap-1 font-sans font-semibold ${vaultEncrypted ? 'text-[#1E7E34]' : 'text-[#D97706]'}`}>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {vaultEncrypted ? 'Protected' : 'Unencrypted'}
                </span>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* CARD 3 (5 cols): Smooth Multi-Hop Lineage with Real Brand Logos */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ duration: 0.55, delay: 0.08, ease: SILKY_EASE }}
            className="md:col-span-5"
          >
            <SpotlightCard
              spotlightColor="rgba(88, 86, 214, 0.09)"
              hoverLift={false}
              className="h-full p-6 sm:p-7 flex flex-col justify-between gap-5 border-black/[0.06]"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                    Fluid Multi-Hop Lineage
                  </h3>
                  <div className="text-xs text-[#6E6E73]">
                    Append revisions without losing diffs
                  </div>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#5856D6]/10 text-[#5856D6]">
                  <GitBranch className="h-4 w-4" />
                </span>
              </div>

              {/* Smooth Brand-Logo Hop Chain */}
              <div className="relative rounded-[24px] bg-gradient-to-b from-[#FBFBFD] to-[#F5F4FB] border border-black/[0.045] p-5 space-y-5">
                <div className="relative flex items-center justify-between px-2">
                  {/* Smooth connecting track */}
                  <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-[2px] bg-black/[0.07]">
                    <motion.div
                      animate={{ width: `${(hopIdx / 2) * 100}%` }}
                      transition={{ duration: 0.45, ease: SILKY_EASE }}
                      className="h-full rounded-full bg-gradient-to-r from-[#D97757] via-[#4285F4] to-[#5856D6]"
                    />
                  </div>

                  {LINEAGE_HOPS.map((h, i) => {
                    const selected = hopIdx === i;
                    return (
                      <motion.button
                        key={h.rev}
                        type="button"
                        onClick={() => setHopIdx(i)}
                        whileHover={{ scale: 1.07 }}
                        transition={{ duration: 0.25, ease: SILKY_EASE }}
                        className="relative z-10 flex flex-col items-center gap-1.5"
                      >
                        <BrandBadge name={h.ai} size="md" active={selected} />
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                            selected
                              ? 'bg-[#5856D6] text-white shadow-sm'
                              : 'bg-white/80 text-[#6E6E73]'
                          }`}
                        >
                          {h.rev}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Smooth Active Revision Readout */}
                <motion.div
                  key={LINEAGE_HOPS[hopIdx].rev}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: SILKY_EASE }}
                  className="rounded-2xl bg-white/95 border border-black/[0.05] px-4 py-3 shadow-[0_6px_18px_rgba(15,23,42,0.04)] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandIcon name={LINEAGE_HOPS[hopIdx].ai} className="h-4 w-4 shrink-0" />
                    <div className="truncate">
                      <div className="text-xs font-semibold text-[#1D1D1F]">
                        {LINEAGE_HOPS[hopIdx].ai} · {LINEAGE_HOPS[hopIdx].rev}
                      </div>
                      <div className="text-[11px] text-[#6E6E73] truncate">
                        {LINEAGE_HOPS[hopIdx].detail}
                      </div>
                    </div>
                  </div>
                  <Sparkles className="h-3.5 w-3.5 text-[#5856D6] shrink-0" />
                </motion.div>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* CARD 4 (7 cols): Silky Morphing SVG Edge Telemetry & Auto-TTL Wave */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ duration: 0.55, delay: 0.1, ease: SILKY_EASE }}
            className="md:col-span-7"
          >
            <SpotlightCard
              spotlightColor="rgba(0, 122, 255, 0.08)"
              hoverLift={false}
              className="h-full p-6 sm:p-7 flex flex-col justify-between gap-4 border-black/[0.06]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#007AFF]/10 text-[#007AFF]">
                    <Clock className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                      Auto-Expiring Edge Slots
                    </h3>
                    <div className="text-xs text-[#6E6E73]">
                      {ttl.label} · Stateless OAuth 2.1 + Upstash KV
                    </div>
                  </div>
                </div>

                {/* Smooth Segmented TTL Picker */}
                <div className="flex items-center gap-1 rounded-full bg-black/[0.045] p-1">
                  {Object.keys(TTL_PROFILES).map((k) => {
                    const active = ttlKey === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTtlKey(k)}
                        className={`relative rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                          active ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="adv-ttl-smooth"
                            transition={{ duration: 0.35, ease: SILKY_EASE }}
                            className="absolute inset-0 rounded-full bg-white shadow-sm"
                          />
                        )}
                        <span className="relative z-10">{k}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Silky Smooth Morphing SVG Spline Area Chart */}
              <div className="relative h-[165px] w-full rounded-[24px] bg-gradient-to-b from-[#FBFBFD] to-[#F3F7FD] border border-black/[0.045] overflow-hidden pt-4">
                <svg
                  viewBox="0 0 460 120"
                  className="h-full w-full overflow-visible"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="ttlAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#007AFF" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#007AFF" stopOpacity="0.01" />
                    </linearGradient>
                    <linearGradient id="ttlStrokeGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#5856D6" />
                      <stop offset="50%" stopColor="#007AFF" />
                      <stop offset="100%" stopColor="#34C759" />
                    </linearGradient>
                  </defs>

                  {/* Soft horizontal reference hairlines */}
                  <line x1="0" y1="32" x2="460" y2="32" stroke="rgba(15,23,42,0.045)" strokeDasharray="3 5" />
                  <line x1="0" y1="68" x2="460" y2="68" stroke="rgba(15,23,42,0.045)" strokeDasharray="3 5" />

                  <motion.path
                    d={ttl.area}
                    animate={{ d: ttl.area }}
                    transition={{ duration: 0.7, ease: SILKY_EASE }}
                    fill="url(#ttlAreaGrad)"
                  />
                  <motion.path
                    d={ttl.line}
                    animate={{ d: ttl.line }}
                    transition={{ duration: 0.7, ease: SILKY_EASE }}
                    fill="none"
                    stroke="url(#ttlStrokeGrad)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />

                  {ttl.dots.map((pt, i) => (
                    <g key={i}>
                      <motion.circle
                        animate={{ cx: pt.cx, cy: pt.cy }}
                        transition={{ duration: 0.7, ease: SILKY_EASE }}
                        r="8"
                        fill="#007AFF"
                        fillOpacity="0.14"
                      />
                      <motion.circle
                        animate={{ cx: pt.cx, cy: pt.cy }}
                        transition={{ duration: 0.7, ease: SILKY_EASE }}
                        r="3.5"
                        fill="#FFFFFF"
                        stroke="#007AFF"
                        strokeWidth="2.2"
                      />
                    </g>
                  ))}
                </svg>

                {/* Floating Glass Telemetry Readout */}
                <div className="absolute left-4 top-3.5 flex items-center gap-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur-md border border-black/[0.06] px-3 py-1 text-xs font-semibold text-[#1D1D1F] shadow-sm">
                    <Zap className="h-3.5 w-3.5 text-[#007AFF]" />
                    <span>{ttl.latency} Edge Read</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-black/[0.05] px-3 py-1 font-mono text-[11px] font-medium text-[#6E6E73]">
                    <span>Slots: {ttl.slots}</span>
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </motion.div>
        </div>

        {/* Clean Airy Metric Tiles */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {METRICS.map((m, idx) => (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_CONFIG}
              transition={{ duration: 0.5, delay: idx * 0.05, ease: SILKY_EASE }}
              whileHover={{ y: -2 }}
              className="rounded-3xl bg-white/85 backdrop-blur-xl border border-black/[0.06] border-t-white p-5 text-center shadow-[0_10px_28px_rgba(15,23,42,0.04)]"
            >
              <div className={`text-2xl sm:text-3xl font-semibold tracking-tight ${m.accent}`}>
                {m.value}
              </div>
              <div className="mt-1 text-xs font-medium text-[#6E6E73]">{m.label}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
