import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ChevronRight, ShieldCheck, Server } from 'lucide-react';
import GridContainer from '../GridContainer';
import CopyButton from '../CopyButton';
import { BrandIcon } from '../BrandLogos';
import { ARCHITECTURE_LAYERS, QUICK_CONNECT_CLIENTS } from '../../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.15 };

export default function ArchitectureShowcase({ health }) {
  const [activeLayerId, setActiveLayerId] = useState('clients');
  const [activeClientId, setActiveClientId] = useState('claude-code');

  const activeLayer =
    ARCHITECTURE_LAYERS.find((l) => l.id === activeLayerId) || ARCHITECTURE_LAYERS[0];
  const activeClient =
    QUICK_CONNECT_CLIENTS.find((c) => c.id === activeClientId) || QUICK_CONNECT_CLIENTS[0];

  const storageBackend = health?.storage?.backend === 'redis' ? 'Upstash Redis' : 'Encrypted Store';
  const isEncrypted = health?.storage?.encryptedAtRest !== false;

  return (
    <section
      id="architecture"
      className="py-20 sm:py-28 bg-white border-y border-black/[0.08]"
    >
      <GridContainer className="space-y-14">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#059669]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#059669]">
              Setup &amp; Architecture
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#111111]">
              One endpoint. Lightweight stack.
            </h2>
            <p className="text-base text-[#52525B]">
              Connect from your IDE, CLI, web app, or AI chat using standard Streamable HTTP.
              Backed by Node.js on Cloud Run, OAuth 2.1, and per-email AES-256-GCM vaults on
              Upstash Redis.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-black/[0.08] bg-[#FAFAF9] px-3.5 py-2 text-xs text-[#52525B] self-start md:self-end">
            <Server className="h-3.5 w-3.5 text-[#059669]" />
            <span>Fits within Cloud Run &amp; Upstash free tiers</span>
          </div>
        </motion.div>

        {/* Top Row: Quick Connect Workbench (7 cols) + Security Snapshot (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Quick Connect Workbench */}
          <div className="lg:col-span-7 rounded-2xl border border-black/[0.10] bg-[#111215] p-5 sm:p-6 text-white flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-white/[0.06] p-1">
                  {QUICK_CONNECT_CLIENTS.map((client) => {
                    const active = activeClientId === client.id;
                    return (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => setActiveClientId(client.id)}
                        className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                          active ? 'text-[#111111]' : 'text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="quick-connect-pill"
                            transition={SPRING}
                            className="absolute inset-0 rounded-lg bg-white"
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1.5">
                          <BrandIcon name={client.brand} className="h-3.5 w-3.5" />
                          <span>{client.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <CopyButton
                  text={activeClient.snippet}
                  label="Copy"
                  copiedLabel="Copied"
                  className="bg-white/10 hover:bg-white/15 text-white border-white/15 py-1.5 px-3 text-xs"
                />
              </div>

              <div className="rounded-xl bg-black/50 border border-white/[0.08] p-4 overflow-x-auto">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeClient.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: EASE }}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] text-[#71717A] mb-2.5">
                      <span>{activeClient.label}</span>
                      <span>{activeClient.badge}</span>
                    </div>
                    <pre className="font-mono text-xs text-[#F4F4F5] leading-relaxed whitespace-pre">
                      <code>{activeClient.snippet}</code>
                    </pre>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <div className="text-xs text-[#A1A1AA]">
              Sign in with the same Google or GitHub account across all your tools to share one
              encrypted vault.
            </div>
          </div>

          {/* Security & Isolation Card */}
          <div className="lg:col-span-5 rounded-2xl border border-black/[0.08] bg-[#FAFAF9] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                <ShieldCheck className="h-4 w-4" />
                <span>Private by Default</span>
              </div>
              <h3 className="text-lg font-semibold text-[#111111]">
                Per-user encrypted storage
              </h3>
              <p className="text-sm text-[#52525B]">
                Each authenticated email maps to its own isolated key namespace and encryption key.
              </p>
            </div>

            <div className="divide-y divide-black/[0.07] text-sm">
              <div className="flex items-center justify-between py-3">
                <span className="text-[#52525B]">Vault Isolation</span>
                <span className="font-mono text-xs text-[#111111]">acct_&lt;sha256&gt;</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#52525B]">Encryption at Rest</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#111111]">
                  <Check className="h-3.5 w-3.5 text-[#059669]" />
                  {isEncrypted ? 'AES-256-GCM' : 'HKDF Ready'}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#52525B]">Storage Backend</span>
                <span className="font-mono text-xs text-[#111111]">{storageBackend}</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#52525B]">Transport</span>
                <span className="font-mono text-xs text-[#111111]">Streamable HTTP</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Interactive 4-Layer Architecture Explorer */}
        <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAF9] p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Layer Selector List (5 cols) */}
            <div className="lg:col-span-5 space-y-1.5">
              {ARCHITECTURE_LAYERS.map((layer) => {
                const active = activeLayerId === layer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveLayerId(layer.id)}
                    className={`w-full flex items-center justify-between rounded-xl px-4 py-3 text-left transition-all ${
                      active
                        ? 'bg-white border border-black/[0.10] shadow-[0_2px_8px_rgba(0,0,0,0.04)] text-[#111111]'
                        : 'text-[#52525B] hover:bg-black/[0.03] hover:text-[#111111] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono text-xs font-semibold ${
                          active ? 'text-[#2563EB]' : 'text-[#71717A]'
                        }`}
                      >
                        {layer.step}
                      </span>
                      <div>
                        <div className="text-sm font-semibold">{layer.title}</div>
                        <div className="text-[11px] text-[#71717A]">{layer.subtitle}</div>
                      </div>
                    </div>
                    <ChevronRight
                      className={`h-4 w-4 transition-transform ${
                        active ? 'text-[#111111] translate-x-0.5' : 'text-[#A1A1AA]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Active Layer Detail Pane (7 cols) */}
            <div className="lg:col-span-7 rounded-xl border border-black/[0.08] bg-white p-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeLayer.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASE }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-[#2563EB]">
                        {activeLayer.subtitle}
                      </span>
                      <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 font-mono text-[11px] text-[#52525B]">
                        {activeLayer.badge}
                      </span>
                    </div>
                    <h3 className="text-xl font-semibold text-[#111111]">{activeLayer.title}</h3>
                    <p className="text-sm leading-relaxed text-[#52525B]">{activeLayer.summary}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-black/[0.07]">
                    {activeLayer.specs.map((spec) => (
                      <div key={spec.label} className="space-y-1">
                        <div className="text-[11px] uppercase tracking-wider text-[#71717A]">
                          {spec.label}
                        </div>
                        <div className="font-mono text-xs font-semibold text-[#111111] leading-relaxed">
                          {spec.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </GridContainer>
    </section>
  );
}
