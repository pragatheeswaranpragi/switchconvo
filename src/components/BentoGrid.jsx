import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Clock,
  Fingerprint,
  GitBranch,
  KeyRound,
  Layers,
  Lock,
  Search,
  Shield,
  Sparkles,
  TerminalSquare
} from 'lucide-react';
import SpotlightCard from './SpotlightCard';
import { SPRING_PHYSICS, VIEWPORT_CONFIG } from '../data/switchconvoData';

function SequoiaToggle({ checked, onChange, label, sublabel }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 px-3.5 py-2.5 text-left transition-colors"
    >
      <div>
        <div className="text-xs font-medium text-[#F5F5F7]">{label}</div>
        <div className="text-[11px] text-[#86868B]">{sublabel}</div>
      </div>
      <div
        className={`relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
          checked ? 'bg-[#30D158]' : 'bg-white/15'
        }`}
      >
        <motion.div
          layout
          transition={SPRING_PHYSICS}
          className={`h-5 w-5 rounded-full bg-white shadow-md ${checked ? 'ml-auto' : 'ml-0'}`}
        />
      </div>
    </button>
  );
}

const TTL_DATA = {
  '1h': {
    label: '1 Hour · Ephemeral',
    bars: [32, 48, 28, 60, 40, 22, 18],
    activeSlots: 6,
    latency: '14ms'
  },
  '24h': {
    label: '24 Hours · Default',
    bars: [44, 62, 55, 78, 68, 74, 52],
    activeSlots: 18,
    latency: '18ms'
  },
  '7d': {
    label: '7 Days · Max (168h)',
    bars: [65, 82, 74, 92, 86, 95, 79],
    activeSlots: 34,
    latency: '21ms'
  }
};

const LINEAGE_STEPS = [
  { id: 'v1', rev: 'v1', ai: 'Claude', note: 'Initial architecture + token.js artifact' },
  { id: 'v2', rev: 'v2', ai: 'Gemini', note: 'mode: "append" · Added RFC 7009 revocation' },
  { id: 'v3', rev: 'v3', ai: 'Antigravity', note: 'Attached brainer://slots/auth-flow in IDE' }
];

const AUTH_MODES = {
  google: {
    label: 'Google SSO',
    vault: 'acct_8f3e9d2a1c (verified Gmail)',
    badges: ['OIDC userinfo', 'RFC 9728', 'PKCE S256', 'Auto Vault Sync']
  },
  github: {
    label: 'GitHub SSO',
    vault: 'acct_4a7c1b9e0f (primary verified email)',
    badges: ['/user/emails', 'RFC 8414', 'Stateless DCR', 'Allowlist Ready']
  },
  pin: {
    label: 'PKCE + PIN',
    vault: 'ws_default (CSRF-hardened consent)',
    badges: ['HMAC csrf_token', 'Sec-Fetch-Site', 'Rotating Refresh', 'RFC 7009']
  },
  pat: {
    label: 'Personal Token',
    vault: 'ws_ide (90-day Bearer token)',
    badges: ['POST /oauth/personal-token', 'CLI & IDE', 'No Browser Needed']
  }
};

const CAPABILITY_PILLS = [
  { id: 'grab', label: '/grab', kind: 'Prompt', preview: 'Packages ONLY current thread messages, code artifacts, decisions & open_question.' },
  { id: 'continue', label: '/continue', kind: 'Prompt', preview: 'Resumes exact slot with strict isolation directives — zero unrelated memory.' },
  { id: 'search', label: '/search', kind: 'Prompt', preview: 'Searches active slots by keyword or #tag without bloating context.' },
  { id: 'resource', label: 'brainer://slots/{slot}', kind: 'Resource', preview: 'Directly attach grabbed conversations as native MCP resources in IDEs.' }
];

export default function BentoGrid() {
  const [aesEnabled, setAesEnabled] = useState(true);
  const [isolationEnabled, setIsolationEnabled] = useState(true);
  const [hkdfEnabled, setHkdfEnabled] = useState(true);
  const [lineageIdx, setLineageIdx] = useState(1);
  const [ttlKey, setTtlKey] = useState('24h');
  const [authKey, setAuthKey] = useState('google');
  const [capId, setCapId] = useState('grab');

  const ttlInfo = TTL_DATA[ttlKey];
  const authInfo = AUTH_MODES[authKey];
  const activeCap = CAPABILITY_PILLS.find((c) => c.id === capId) || CAPABILITY_PILLS[0];

  return (
    <section id="features" className="relative py-20 sm:py-28">
      {/* Subtle cool-indigo ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-10 -z-10 flex justify-center">
        <div className="h-[340px] w-[720px] rounded-full bg-[#5E5CE6]/12 blur-[140px]" />
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="mb-12 max-w-2xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/30 px-3 py-1 text-xs font-medium text-[#64D2FF]">
            <Layers className="h-3.5 w-3.5" />
            <span>Control Center Architecture</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#F5F5F7] sm:text-4xl">
            Engineered like native infrastructure.
          </h2>
          <p className="mt-3 text-base text-[#86868B]">
            Every layer of SwitchConvo — from HKDF-derived encryption keys to stateless OAuth 2.1
            client registration — is built for zero-dependency serverless scale.
          </p>
        </motion.div>

        {/* Asymmetric 3-Column Bento Grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Card 1 (2 cols): Encryption & Strict Isolation Control Widget */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={SPRING_PHYSICS}
            className="md:col-span-2"
          >
            <SpotlightCard spotlightColor="rgba(10, 132, 255, 0.18)" className="p-6 h-full">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0A84FF]/20 border border-[#0A84FF]/35 text-[#64D2FF]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                      Encrypted Vault & Strict Thread Isolation
                    </h3>
                    <p className="text-xs text-[#86868B]">
                      Toggle protections to inspect the live storage envelope
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex rounded-full bg-[#30D158]/15 border border-[#30D158]/30 px-2.5 py-1 text-[11px] font-medium text-[#30D158]">
                  {aesEnabled ? 'AES-256-GCM' : 'Dev Plaintext'}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2.5">
                  <SequoiaToggle
                    checked={aesEnabled}
                    onChange={setAesEnabled}
                    label="AES-256-GCM at Rest"
                    sublabel="96-bit IV + 128-bit auth tag"
                  />
                  <SequoiaToggle
                    checked={isolationEnabled}
                    onChange={setIsolationEnabled}
                    label="Zero Global Memory Leak"
                    sublabel="Conversation-only isolation rules"
                  />
                  <SequoiaToggle
                    checked={hkdfEnabled}
                    onChange={setHkdfEnabled}
                    label="HKDF Per-User Key"
                    sublabel="Unique key per verified email"
                  />
                </div>

                {/* Live Envelope Output */}
                <div className="flex flex-col justify-between rounded-2xl bg-[#090A0F]/80 border border-white/10 p-4 font-mono text-[11.5px]">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#86868B] mb-2">
                    <span>Upstash Redis Payload</span>
                    <span className={aesEnabled ? 'text-[#30D158]' : 'text-[#FF9F0A]'}>
                      {aesEnabled ? 'CIPHERTEXT' : 'RAW JSON'}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[#E5E5EA] break-all leading-relaxed">
                    {aesEnabled ? (
                      <>
                        <div className="text-[#64D2FF]">"alg": "aes-256-gcm-v1",</div>
                        <div className="text-[#A5A3FF]">
                          "key": "{hkdfEnabled ? 'hkdf(secret, acct_9f4b)' : 'shared_master_key'}",
                        </div>
                        <div className="text-[#86868B]">"data": "7f3a91c8e4b02d6a81f9..."</div>
                      </>
                    ) : (
                      <>
                        <div className="text-[#FF9F0A]">"title": "JWT Refresh Flow",</div>
                        <div className="text-[#86868B]">"messages": [2 turns]</div>
                      </>
                    )}
                  </div>
                  <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-[#86868B]">
                    Isolation:{' '}
                    <span className="text-[#F5F5F7]">
                      {isolationEnabled ? 'Strict (current chat only)' : 'Standard'}
                    </span>
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* Card 2 (1 col): Multi-Hop Revision Lineage */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ ...SPRING_PHYSICS, delay: 0.05 }}
          >
            <SpotlightCard spotlightColor="rgba(94, 92, 230, 0.22)" className="p-6 h-full flex flex-col justify-between">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5E5CE6]/20 border border-[#5E5CE6]/35 text-[#A5A3FF]">
                  <GitBranch className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                  Multi-Hop Lineage
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#86868B]">
                  Pass <code className="text-[#F5F5F7]">mode: "append"</code> to bounce between
                  Claude, Gemini, and your IDE with revision history.
                </p>

                {/* Interactive Segmented Control */}
                <div className="mt-4 grid grid-cols-3 gap-1 rounded-full bg-black/35 p-1 border border-white/10">
                  {LINEAGE_STEPS.map((step, i) => (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setLineageIdx(i)}
                      className={`relative rounded-full py-1 text-[11px] font-medium transition-colors ${
                        lineageIdx === i ? 'text-white' : 'text-[#86868B] hover:text-white'
                      }`}
                    >
                      {lineageIdx === i && (
                        <motion.span
                          layoutId="lineage-pill"
                          transition={SPRING_PHYSICS}
                          className="absolute inset-0 rounded-full bg-[#5E5CE6]/60 border border-white/20"
                        />
                      )}
                      <span className="relative z-10">{step.rev}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-[#090A0F]/75 border border-white/10 p-3.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#F5F5F7]">
                    {LINEAGE_STEPS[lineageIdx].ai}
                  </span>
                  <span className="font-mono text-[#A5A3FF]">
                    {LINEAGE_STEPS.slice(0, lineageIdx + 1)
                      .map((s) => s.ai[0])
                      .join(' → ')}
                  </span>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#86868B]">
                  {LINEAGE_STEPS[lineageIdx].note}
                </p>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* Card 3 (1 col): Slot Quota & TTL Mini-Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ ...SPRING_PHYSICS, delay: 0.08 }}
          >
            <SpotlightCard spotlightColor="rgba(255, 159, 10, 0.18)" className="p-6 h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FF9F0A]/20 border border-[#FF9F0A]/35 text-[#FF9F0A]">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-black/35 p-1 border border-white/10">
                    {Object.keys(TTL_DATA).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTtlKey(k)}
                        className={`relative rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          ttlKey === k ? 'text-white' : 'text-[#86868B] hover:text-white'
                        }`}
                      >
                        {ttlKey === k && (
                          <motion.span
                            layoutId="ttl-pill"
                            transition={SPRING_PHYSICS}
                            className="absolute inset-0 rounded-full bg-[#FF9F0A]/50 border border-white/20"
                          />
                        )}
                        <span className="relative z-10">{k}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <h3 className="mt-4 text-base font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                  Custom TTL & Quotas
                </h3>
                <p className="mt-1 text-xs text-[#86868B]">{ttlInfo.label}</p>
              </div>

              {/* Animated Live Mini Bar Chart */}
              <div className="mt-5">
                <div className="flex h-20 items-end justify-between gap-2 rounded-2xl bg-[#090A0F]/75 border border-white/10 px-3.5 py-3">
                  {ttlInfo.bars.map((val, idx) => (
                    <motion.div
                      key={idx}
                      initial={false}
                      animate={{ height: `${val}%` }}
                      transition={SPRING_PHYSICS}
                      className="w-full rounded-full bg-gradient-to-t from-[#FF9F0A]/60 to-[#64D2FF]"
                    />
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-[#86868B]">
                  <span>
                    Active: <strong className="text-[#F5F5F7]">{ttlInfo.activeSlots}/50</strong>
                  </span>
                  <span>
                    Edge KV: <strong className="text-[#30D158]">{ttlInfo.latency}</strong>
                  </span>
                </div>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* Card 4 (2 cols): OAuth 2.1 + Social SSO Engine */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ ...SPRING_PHYSICS, delay: 0.1 }}
            className="md:col-span-2"
          >
            <SpotlightCard spotlightColor="rgba(48, 209, 88, 0.16)" className="p-6 h-full flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#30D158]/20 border border-[#30D158]/35 text-[#30D158]">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                        Full OAuth 2.1 + Social SSO & Stateless DCR
                      </h3>
                      <p className="text-xs text-[#86868B]">
                        Works across cold-starting serverless instances with zero shared memory
                      </p>
                    </div>
                  </div>
                </div>

                {/* Auth Mode Segmented Switcher */}
                <div className="mt-5 flex flex-wrap gap-1.5 rounded-2xl bg-black/35 p-1.5 border border-white/10">
                  {Object.entries(AUTH_MODES).map(([key, item]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAuthKey(key)}
                      className={`relative flex-1 min-w-[100px] rounded-xl py-1.5 px-3 text-xs font-medium transition-colors ${
                        authKey === key ? 'text-white' : 'text-[#86868B] hover:text-white'
                      }`}
                    >
                      {authKey === key && (
                        <motion.span
                          layoutId="auth-mode-pill"
                          transition={SPRING_PHYSICS}
                          className="absolute inset-0 rounded-xl bg-white/[0.14] border border-white/15"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-[#090A0F]/75 border border-white/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#86868B]">
                    <KeyRound className="h-3.5 w-3.5 text-[#30D158]" />
                    <span>Derived Vault:</span>
                  </span>
                  <code className="font-mono text-[#64D2FF]">{authInfo.vault}</code>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {authInfo.badges.map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/10 px-2.5 py-1 text-[11px] font-medium text-[#E5E5EA]"
                    >
                      <Shield className="h-3 w-3 text-[#0A84FF]" />
                      {badge}
                    </span>
                  ))}
                </div>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* Card 5 (3 cols): MCP Prompts & Resources Control Strip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_CONFIG}
            transition={{ ...SPRING_PHYSICS, delay: 0.12 }}
            className="md:col-span-3"
          >
            <SpotlightCard spotlightColor="rgba(100, 210, 255, 0.16)" className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#64D2FF]/15 border border-[#64D2FF]/35 text-[#64D2FF]">
                    <TerminalSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                      5 Tools · 3 Slash Prompts · Native MCP Resources
                    </h3>
                    <p className="text-xs text-[#86868B]">{activeCap.preview}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {CAPABILITY_PILLS.map((pill) => {
                    const selected = capId === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setCapId(pill.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs transition-all border ${
                          selected
                            ? 'bg-[#0A84FF]/20 border-[#0A84FF]/50 text-white'
                            : 'bg-white/[0.04] border-white/10 text-[#86868B] hover:text-white'
                        }`}
                      >
                        {pill.id === 'search' ? (
                          <Search className="h-3 w-3 text-[#64D2FF]" />
                        ) : (
                          <Sparkles className="h-3 w-3 text-[#64D2FF]" />
                        )}
                        <span>{pill.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </SpotlightCard>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
