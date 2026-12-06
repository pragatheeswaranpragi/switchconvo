import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check } from 'lucide-react';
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
      className="py-20 sm:py-28 bg-white border-y border-black/[0.07]"
    >
      <GridContainer className="space-y-14">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.55, ease: EASE }}
          className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
        >
          <div className="space-y-2.5 max-w-2xl">
            <div className="font-mono text-xs font-medium uppercase tracking-wider text-[#86868B]">
              Engineering &amp; Production Stack
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#1D1D1F]">
              Zero-dependency MCP. $0/mo production stack.
            </h2>
            <p className="text-base text-[#6E6E73]">
              Pure Node.js 20 on Google Cloud Run, stateless OAuth 2.1 with Google &amp; GitHub SSO,
              and per-email AES-256-GCM vaults on Upstash Redis.
            </p>
          </div>
          <div className="font-mono text-xs text-[#6E6E73] self-start md:self-end">
            2M Cloud Run reqs + 500k Redis cmds = <span className="text-[#1D1D1F] font-semibold">$0/mo</span>
          </div>
        </motion.div>

        {/* Sliding Underline 4-Layer Architecture Spec */}
        <div className="space-y-8">
          <div className="flex flex-wrap gap-6 border-b border-black/[0.08]">
            {ARCHITECTURE_LAYERS.map((layer) => {
              const active = activeLayerId === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setActiveLayerId(layer.id)}
                  className={`relative pb-3.5 text-left transition-colors ${
                    active ? 'text-[#1D1D1F]' : 'text-[#86868B] hover:text-[#1D1D1F]'
                  }`}
                >
                  <span className="font-mono text-[11px] mr-2 opacity-70">{layer.step}</span>
                  <span className="text-sm font-semibold">{layer.title}</span>
                  {active && (
                    <motion.span
                      layoutId="arch-tab-underline"
                      transition={SPRING}
                      className="absolute inset-x-0 -bottom-px h-0.5 bg-[#1D1D1F]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeLayer.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              <div className="lg:col-span-5 space-y-2">
                <div className="font-mono text-xs text-[#6E6E73] font-medium">
                  {activeLayer.subtitle}
                </div>
                <p className="text-base leading-relaxed text-[#1D1D1F]">{activeLayer.summary}</p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6">
                {activeLayer.specs.map((spec) => (
                  <div key={spec.label} className="border-t border-black/[0.08] pt-3">
                    <div className="text-xs text-[#86868B]">{spec.label}</div>
                    <div className="mt-1.5 font-mono text-xs font-semibold text-[#1D1D1F] leading-relaxed">
                      {spec.value}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom Split: Quick Connect + Multi-User Spec List */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.55, ease: EASE }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-6 border-t border-black/[0.08]"
        >
          {/* Quick Connect (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center gap-0.5 rounded-xl bg-[#F5F5F7] p-1">
                {QUICK_CONNECT_CLIENTS.map((client) => {
                  const active = activeClientId === client.id;
                  return (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => setActiveClientId(client.id)}
                      className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        active ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="quick-connect-slider"
                          transition={SPRING}
                          className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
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
                className="py-1.5 px-3 text-xs"
              />
            </div>

            <div className="rounded-2xl bg-[#1D1D1F] p-5 overflow-x-auto">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeClient.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE }}
                >
                  <div className="flex items-center justify-between font-mono text-[11px] text-[#86868B] mb-2.5">
                    <span>{activeClient.label}</span>
                    <span>{activeClient.badge}</span>
                  </div>
                  <pre className="font-mono text-xs text-[#F5F5F7] leading-relaxed whitespace-pre">
                    <code>{activeClient.snippet}</code>
                  </pre>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Open Multi-User Spec List (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-[#86868B]">
                Multi-User Production Ready
              </div>
              <h3 className="mt-1 text-lg font-semibold text-[#1D1D1F]">
                Strict isolation out of the box
              </h3>
            </div>

            <div className="divide-y divide-black/[0.07] text-sm">
              <div className="flex items-center justify-between py-3">
                <span className="text-[#6E6E73]">Per-Email Vaults</span>
                <span className="font-mono text-xs text-[#1D1D1F]">acct_&lt;sha256&gt;</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#6E6E73]">Encryption at Rest</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#1D1D1F]">
                  <Check className="h-3.5 w-3.5 text-[#007AFF]" />
                  {isEncrypted ? 'AES-256-GCM' : 'HKDF Ready'}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#6E6E73]">Storage Backend</span>
                <span className="font-mono text-xs text-[#1D1D1F]">{storageBackend}</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#6E6E73]">MCP Versions</span>
                <span className="font-mono text-xs text-[#1D1D1F]">2025-06 · 2025-03 · 2024-11</span>
              </div>
            </div>
          </div>
        </motion.div>
      </GridContainer>
    </section>
  );
}
