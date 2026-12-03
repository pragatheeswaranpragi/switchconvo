import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  FileCode2,
  GitMerge,
  Layers,
  Lock,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import SpotlightCard from './SpotlightCard';
import { SPRING_PHYSICS, VIEWPORT_CONFIG } from '../data/switchconvoData';

const SHOWCASE_VIEWS = [
  {
    id: 'isolate',
    label: 'Grab & Isolate',
    icon: Sparkles,
    eyebrow: 'Conversation-Only Boundary',
    title: 'Transfer this chat. Leave global memory behind.',
    description:
      'When you invoke "Brainer grab this", SwitchConvo captures only the active thread’s recent turns, verbatim code files, architectural decisions, and open question — with explicit isolation directives so the destination AI never bleeds unrelated personal memory.',
    highlights: [
      'Preserves verbatim code files, SQL schemas & diffs in artifacts[]',
      'Blocks cross-chat memory pollution via strict system isolation rules',
      'Supports named slots (e.g. "auth-flow") alongside default "latest"'
    ],
    visual: {
      header: 'handoff-core.js · Isolation Envelope',
      badge: 'Zero Bleed',
      badgeColor: 'text-[#64D2FF] bg-[#0A84FF]/15 border-[#0A84FF]/35',
      blocks: [
        { label: 'INCLUDED', tone: 'good', items: ['Ordered thread turns (6 messages)', 'Pinned artifact: server/auth.js (verbatim)', 'Decisions: Rotate refresh tokens on exchange', 'Open question: Add RFC 7009 revocation'] },
        { label: 'STRICTLY EXCLUDED', tone: 'blocked', items: ['Unrelated past chat threads', 'Global user profile & bio memory', 'Other workspaces & external prompt history'] }
      ]
    }
  },
  {
    id: 'multihop',
    label: 'Multi-Hop Handoff',
    icon: GitMerge,
    eyebrow: 'Revision Lineage Engine',
    title: 'Bounce Claude → Gemini → IDE without losing a diff.',
    description:
      'Complex debugging rarely stays in one model. Append mode merges fresh turns, deduplicates decisions and tags, updates modified artifacts by filename, and increments the revision counter automatically across every hop.',
    highlights: [
      'mode: "append" increments revision lineage (v1 → v2 → v3)',
      'Tracks full platform chain: ["claude", "gemini", "antigravity"]',
      'Attach directly in IDEs via brainer://slots/{slot} MCP resources'
    ],
    visual: {
      header: 'Slot Revision Chain · auth-flow',
      badge: 'Revision v3',
      badgeColor: 'text-[#A5A3FF] bg-[#5E5CE6]/20 border-[#5E5CE6]/40',
      chain: [
        { rev: 'v1', platform: 'Claude Web', detail: 'Created initial JWT refresh architecture + token.js' },
        { rev: 'v2', platform: 'Gemini Mobile', detail: 'Appended RFC 7009 revocation endpoint + security tags' },
        { rev: 'v3', platform: 'Antigravity IDE', detail: 'Read brainer://slots/auth-flow & updated auth.test.js' }
      ]
    }
  },
  {
    id: 'security',
    label: 'Zero-Trust Security',
    icon: Lock,
    eyebrow: 'OAuth 2.1 + AES-256-GCM',
    title: 'Hardened for public cloud. Isolated per verified email.',
    description:
      'Built with zero external npm runtime dependencies on Node crypto. Stateless HMAC Dynamic Client Registration, PKCE S256, rotating refresh tokens, CSRF defense, and per-user HKDF-derived AES-256-GCM encryption protect every packet across cold starts.',
    highlights: [
      'RFC 9728, RFC 8414, OpenID Discovery & RFC 7591 stateless DCR',
      'Atomic Redis SET NX EX replay guards + RFC 7009 token revocation',
      'Sliding-window rate limiting + strict CSP & open-redirect defenses'
    ],
    visual: {
      header: 'Security Verification Pipeline',
      badge: 'RFC Compliant',
      badgeColor: 'text-[#30D158] bg-[#30D158]/15 border-[#30D158]/35',
      checks: [
        { step: '1. Discovery & DCR', detail: 'HMAC-signed client_id binds redirect_uris statelessly' },
        { step: '2. Auth & PKCE S256', detail: 'Google/GitHub SSO or PIN + CSRF token verification' },
        { step: '3. Token Rotation', detail: 'Old refresh jti revoked atomically on every exchange' },
        { step: '4. Encrypted Vault', detail: 'HKDF(BRAINER_AUTH_SECRET, acct_<sha256>) → AES-256-GCM' }
      ]
    }
  }
];

export default function TabbedShowcase() {
  const [activeTab, setActiveTab] = useState('isolate');
  const current = SHOWCASE_VIEWS.find((v) => v.id === activeTab) || SHOWCASE_VIEWS[0];

  return (
    <section id="showcase" className="relative py-20 sm:py-28">
      {/* Subtle warm coral/amber + royal blue ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 flex justify-center">
        <div className="h-[320px] w-[420px] rounded-full bg-[#FF6B57]/12 blur-[135px] -mr-20" />
        <div className="h-[340px] w-[460px] rounded-full bg-[#0A84FF]/15 blur-[135px]" />
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="text-center max-w-2xl mx-auto"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/15 px-3 py-1 text-xs font-medium text-[#F5F5F7]">
            <Layers className="h-3.5 w-3.5 text-[#FF9F0A]" />
            <span>Interactive Workflow Explorer</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#F5F5F7] sm:text-4xl">
            How every handoff stays crisp.
          </h2>
          <p className="mt-3 text-base text-[#86868B]">
            Explore the three core mechanisms that make SwitchConvo reliable across web, mobile, and IDE clients.
          </p>

          {/* macOS Segmented-Control Switcher with Framer Motion layoutId sliding pill */}
          <div className="mt-8 inline-flex flex-wrap items-center justify-center gap-1 rounded-full bg-white/[0.06] backdrop-blur-xl p-1.5 border border-white/15 border-t-white/25 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
            {SHOWCASE_VIEWS.map((view) => {
              const Icon = view.icon;
              const isActive = activeTab === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => setActiveTab(view.id)}
                  className={`relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                    isActive ? 'text-white' : 'text-[#86868B] hover:text-[#F5F5F7]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="showcase-segmented-pill"
                      transition={SPRING_PHYSICS}
                      className="absolute inset-0 rounded-full bg-[#0A84FF] shadow-[0_6px_20px_rgba(10,132,255,0.45)] border border-white/20"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{view.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Transitioning Showcase Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="mt-10"
        >
          <SpotlightCard hoverLift={false} className="p-6 sm:p-9">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 14, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -14, scale: 0.99 }}
                transition={SPRING_PHYSICS}
                className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center"
              >
                {/* Left Narrative */}
                <div className="lg:col-span-6 space-y-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#64D2FF]">
                    {current.eyebrow}
                  </div>
                  <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#F5F5F7] sm:text-3xl leading-tight">
                    {current.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#86868B] sm:text-base">
                    {current.description}
                  </p>
                  <ul className="space-y-2.5 pt-1">
                    {current.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#E5E5EA]">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#30D158]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Right Interactive Visual Panel */}
                <div className="lg:col-span-6">
                  <div className="rounded-2xl bg-[#090A0F]/85 border border-white/12 border-t-white/20 p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 mb-4">
                      <span className="font-mono text-xs text-[#F5F5F7]/90">
                        {current.visual.header}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${current.visual.badgeColor}`}
                      >
                        {current.visual.badge}
                      </span>
                    </div>

                    {current.visual.blocks && (
                      <div className="space-y-3">
                        {current.visual.blocks.map((blk) => (
                          <div
                            key={blk.label}
                            className={`rounded-xl border p-3.5 ${
                              blk.tone === 'good'
                                ? 'bg-[#30D158]/[0.07] border-[#30D158]/25'
                                : 'bg-[#FF6B57]/[0.07] border-[#FF6B57]/25'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase mb-2">
                              {blk.tone === 'good' ? (
                                <FileCode2 className="h-3.5 w-3.5 text-[#30D158]" />
                              ) : (
                                <ShieldAlert className="h-3.5 w-3.5 text-[#FF6B57]" />
                              )}
                              <span className={blk.tone === 'good' ? 'text-[#30D158]' : 'text-[#FF6B57]'}>
                                {blk.label}
                              </span>
                            </div>
                            <ul className="space-y-1 text-xs text-[#E5E5EA]/90">
                              {blk.items.map((line) => (
                                <li key={line}>• {line}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}

                    {current.visual.chain && (
                      <div className="space-y-3">
                        {current.visual.chain.map((node, i) => (
                          <div key={node.rev} className="relative flex items-start gap-3">
                            <div className="flex flex-col items-center">
                              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#5E5CE6]/25 border border-[#5E5CE6]/50 font-mono text-[11px] font-semibold text-[#A5A3FF]">
                                {node.rev}
                              </span>
                              {i < current.visual.chain.length - 1 && (
                                <span className="my-1 h-6 w-px bg-white/15" />
                              )}
                            </div>
                            <div className="flex-1 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5">
                              <div className="flex items-center justify-between text-xs font-semibold text-[#F5F5F7]">
                                <span>{node.platform}</span>
                                <ArrowRight className="h-3.5 w-3.5 text-[#86868B]" />
                              </div>
                              <p className="mt-1 text-xs text-[#86868B]">{node.detail}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {current.visual.checks && (
                      <div className="space-y-2.5">
                        {current.visual.checks.map((item) => (
                          <div
                            key={item.step}
                            className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5"
                          >
                            <div className="text-xs font-semibold text-[#F5F5F7]">{item.step}</div>
                            <div className="mt-0.5 font-mono text-[11.5px] text-[#86868B]">
                              {item.detail}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  );
}
