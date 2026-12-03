import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  Cloud,
  Info,
  Laptop,
  MessageSquare,
  Sparkles,
  Wrench
} from 'lucide-react';
import SpotlightCard from './SpotlightCard';
import CodeBlock from './CodeBlock';
import {
  INSTALL_PLATFORMS,
  SPRING_PHYSICS,
  VIEWPORT_CONFIG
} from '../data/switchconvoData';

const PLATFORM_ICONS = {
  claude: MessageSquare,
  gemini: Sparkles,
  ide: Laptop,
  vercel: Cloud
};

export default function InstallationGuide({ health }) {
  const [selectedId, setSelectedId] = useState('claude');
  const active = INSTALL_PLATFORMS.find((p) => p.id === selectedId) || INSTALL_PLATFORMS[0];

  const storageBackend = health?.storage?.backend || 'redis';
  const encryptedAtRest = health?.storage?.encryptedAtRest ?? true;
  const authMode = health?.auth?.socialProviders?.length
    ? `OAuth 2.1 + ${health.auth.socialProviders.join('/')}`
    : health?.auth?.pinProtected
      ? 'OAuth 2.1 + PKCE + PIN'
      : 'OAuth 2.1 + PKCE';

  return (
    <section id="install" className="relative py-20 sm:py-28">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-12 -z-10 flex justify-center">
        <div className="h-[320px] w-[620px] rounded-full bg-[#007AFF]/[0.09] blur-[140px]" />
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between mb-10"
        >
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#34C759]/12 border border-[#34C759]/30 px-3 py-1 text-xs font-medium text-[#1E7E34]">
              <Wrench className="h-3.5 w-3.5" />
              <span>Installation Guide</span>
            </span>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
              Connect your AIs in under a minute.
            </h2>
            <p className="mt-3 text-base text-[#6E6E73]">
              Paste the SwitchConvo Streamable HTTP endpoint once — or deploy your own private
              Vercel + Upstash Redis instance.
            </p>
          </div>

          {/* Live Server Health Status Capsule */}
          <div className="inline-flex flex-wrap items-center gap-3 rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.08] border-t-white px-4 py-3 text-xs shadow-[0_6px_18px_rgba(15,23,42,0.05)]">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#248A3D]" />
              <span className="font-medium text-[#1D1D1F]">
                {health?.status === 'needs-env-config' ? 'Setup Warnings' : 'Endpoint Healthy'}
              </span>
            </div>
            <span className="h-3.5 w-px bg-black/[0.12]" />
            <span className="text-[#6E6E73]">{authMode}</span>
            <span className="h-3.5 w-px bg-black/[0.12]" />
            <span className="font-mono font-medium text-[#0066CC]">
              {storageBackend}
              {encryptedAtRest ? ' · AES-256' : ''}
            </span>
          </div>
        </motion.div>

        {/* Live Environment Warnings Banner (if hosted without Vercel secrets yet) */}
        {health?.warnings?.length > 0 && (
          <div className="mb-6 rounded-2xl bg-[#FF9500]/12 border border-[#FF9500]/35 px-4 py-3 text-xs text-[#9A3412]">
            <div className="font-semibold mb-1">Production Checklist Warnings from /api/health:</div>
            <ul className="list-disc pl-5 space-y-0.5 text-[#9A3412]/90">
              {health.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Segmented Platform Picker */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="mb-6 flex flex-wrap gap-1.5 rounded-2xl sm:rounded-full bg-white/80 backdrop-blur-xl p-1.5 border border-black/[0.08] border-t-white shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
        >
          {INSTALL_PLATFORMS.map((platform) => {
            const Icon = PLATFORM_ICONS[platform.id] || Cloud;
            const isSelected = selectedId === platform.id;
            return (
              <button
                key={platform.id}
                type="button"
                onClick={() => setSelectedId(platform.id)}
                className={`relative flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-full px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                  isSelected ? 'text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="install-platform-pill"
                    transition={SPRING_PHYSICS}
                    className="absolute inset-0 rounded-xl sm:rounded-full bg-[#007AFF] shadow-[0_6px_18px_rgba(0,122,255,0.32)] border border-white/25"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{platform.label}</span>
              </button>
            );
          })}
        </motion.div>

        {/* Active Platform Installation Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
        >
          <SpotlightCard hoverLift={false} className="p-6 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={SPRING_PHYSICS}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] pb-5">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                        {active.label} Setup
                      </h3>
                      <span className="rounded-full bg-[#007AFF]/10 border border-[#007AFF]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#0066CC]">
                        {active.badge}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#6E6E73]">{active.summary}</p>
                  </div>
                </div>

                {/* Numbered Steps Grid */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {active.steps.map((step, index) => (
                    <div
                      key={step.title}
                      className="rounded-2xl bg-black/[0.025] border border-black/[0.06] p-4 flex items-start gap-3.5"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 border border-[#007AFF]/25 text-xs font-semibold text-[#0066CC]">
                        {index + 1}
                      </span>
                      <div>
                        <h4 className="text-sm font-semibold text-[#1D1D1F]">{step.title}</h4>
                        <p className="mt-1 text-xs leading-relaxed text-[#6E6E73]">{step.body}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Primary Copyable Snippet */}
                <CodeBlock
                  title={active.snippetTitle}
                  language={active.snippetLang}
                  code={active.snippet}
                />

                {/* Optional Secondary Snippet (e.g., Personal Access Token) */}
                {active.secondarySnippet && (
                  <CodeBlock
                    title={active.secondarySnippetTitle}
                    language={active.secondarySnippetLang}
                    code={active.secondarySnippet}
                  />
                )}

                {/* Pro Tip Callout */}
                <div className="flex items-start gap-3 rounded-2xl bg-[#007AFF]/[0.07] border border-[#007AFF]/20 px-4 py-3.5 text-xs text-[#1D1D1F]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#007AFF]" />
                  <p className="leading-relaxed">
                    <strong className="font-semibold text-[#1D1D1F]">Tip: </strong>
                    {active.tip}
                  </p>
                </div>

                {/* Quick verification checklist */}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#6E6E73]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#248A3D]" />
                    Zero browser extensions required
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#248A3D]" />
                    Works on iOS, Android, Desktop & Web
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#248A3D]" />
                    Instant OAuth 2.1 auto-discovery
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  );
}
