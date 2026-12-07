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
      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-black/[0.03] hover:bg-black/[0.055] border border-black/[0.06] px-3.5 py-2.5 text-left transition-colors"
    >
      <div>
        <div className="text-xs font-medium text-[#1D1D1F]">{label}</div>
        <div className="text-[11px] text-[#6E6E73]">{sublabel}</div>
      </div>
      <div
        className={`relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
          checked ? 'bg-[#34C759]' : 'bg-black/[0.14]'
        }`}
      >
        <motion.div
          layout
          transition={SPRING_PHYSICS}
          className={`h-5 w-5 rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,0.2)] ${
            checked ? 'ml-auto' : 'ml-0'
          }`}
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
  { id: 'v3', rev: 'v3', ai: 'Antigravity', note: 'Attached switchconvo://slots/auth-flow in IDE' }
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
  { id: 'resource', label: 'switchconvo://slots/{slot}', kind: 'Resource', preview: 'Directly attach grabbed conversations as native MCP resources in IDEs.' }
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
      {/* Subtle cool-indigo daylight ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-10 -z-10 flex justify-center">
        <div className="h-[340px] w-[720px] rounded-full bg-[#5856D6]/[0.09] blur-[140px]" />
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="mb-12 max-w-2xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#007AFF]/10 border border-[#007AFF]/22 px-3 py-1 text-xs font-medium text-[#0066CC]">
            <Layers className="h-3.5 w-3.5" />
            <span>Control Center Architecture</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Engineered like native infrastructure.
          </h2>
          <p className="mt-3 text-base text-[#6E6E73]">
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
            <SpotlightCard spotlightColor="rgba(0, 122, 255, 0.11)" className="p-6 h-full">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#007AFF]/12 border border-[#007AFF]/22 text-[#007AFF]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                      Encrypted Vault & Strict Thread Isolation
                    </h3>
                    <p className="text-xs text-[#6E6E73]">
                      Toggle protections to inspect the live storage envelope
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex rounded-full bg-[#34C759]/12 border border-[#34C759]/30 px-2.5 py-1 text-[11px] font-medium text-[#1E7E34]">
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
                <div className="flex flex-col justify-between rounded-2xl bg-[#FBFBFD] border border-black/[0.08] p-4 font-mono text-[11.5px]">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#6E6E73] mb-2">
                    <span>Upstash Redis Payload</span>
                    <span className={aesEnabled ? 'font-semibold text-[#1E7E34]' : 'font-semibold text-[#C2410C]'}>
                      {aesEnabled ? 'CIPHERTEXT' : 'RAW JSON'}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[#1D1D1F] break-all leading-relaxed">
                    {aesEnabled ? (
                      <>
                        <div className="text-[#0066CC]">"alg": "aes-256-gcm-v1",</div>
                        <div className="text-[#5856D6]">
                          "key": "{hkdfEnabled ? 'hkdf(secret, acct_9f4b)' : 'shared_master_key'}",
                        </div>
                        <div className="text-[#6E6E73]">"data": "7f3a91c8e4b02d6a81f9..."</div>
                      </>
                    ) : (
                      <>
                        <div className="text-[#C2410C]">"title": "JWT Refresh Flow",</div>
                        <div className="text-[#6E6E73]">"messages": [2 turns]</div>
                      </>
                    )}
                  </div>
                  <div className="mt-3 border-t border-black/[0.07] pt-2.5 text-[11px] font-sans text-[#6E6E73]">
                    Isolation:{' '}
                    <span className="font-medium text-[#1D1D1F]">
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
            <SpotlightCard spotlightColor="rgba(88, 86, 214, 0.12)" className="p-6 h-full flex flex-col justify-between">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5856D6]/12 border border-[#5856D6]/22 text-[#5856D6]">
                  <GitBranch className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                  Multi-Hop Lineage
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#6E6E73]">
                  Pass <code className="font-medium text-[#1D1D1F]">mode: "append"</code> to bounce
                  between Claude, Gemini, and your IDE with revision history.
                </p>

                {/* Interactive Segmented Control */}
                <div className="mt-4 grid grid-cols-3 gap-1 rounded-full bg-black/[0.05] p-1 border border-black/[0.05]">
                  {LINEAGE_STEPS.map((step, i) => (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setLineageIdx(i)}
                      className={`relative rounded-full py-1 text-[11px] font-medium transition-colors ${
                        lineageIdx === i ? 'text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {lineageIdx === i && (
                        <motion.span
                          layoutId="lineage-pill"
                          transition={SPRING_PHYSICS}
                          className="absolute inset-0 rounded-full bg-[#5856D6] shadow-[0_3px_10px_rgba(88,86,214,0.3)]"
                        />
                      )}
                      <span className="relative z-10">{step.rev}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-[#FBFBFD] border border-black/[0.07] p-3.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#1D1D1F]">
                    {LINEAGE_STEPS[lineageIdx].ai}
                  </span>
                  <span className="font-mono font-medium text-[#5856D6]">
                    {LINEAGE_STEPS.slice(0, lineageIdx + 1)
                      .map((s) => s.ai[0])
                      .join(' → ')}
                  </span>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#6E6E73]">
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
            <SpotlightCard spotlightColor="rgba(255, 149, 0, 0.12)" className="p-6 h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FF9500]/14 border border-[#FF9500]/25 text-[#D97706]">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-black/[0.05] p-1 border border-black/[0.05]">
                    {Object.keys(TTL_DATA).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTtlKey(k)}
                        className={`relative rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          ttlKey === k ? 'text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {ttlKey === k && (
                          <motion.span
                            layoutId="ttl-pill"
                            transition={SPRING_PHYSICS}
                            className="absolute inset-0 rounded-full bg-[#FF9500] shadow-[0_3px_10px_rgba(255,149,0,0.3)]"
                          />
                        )}
                        <span className="relative z-10">{k}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <h3 className="mt-4 text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                  Custom TTL & Quotas
                </h3>
                <p className="mt-1 text-xs text-[#6E6E73]">{ttlInfo.label}</p>
              </div>

              {/* Animated Live Mini Bar Chart */}
              <div className="mt-5">
                <div className="flex h-20 items-end justify-between gap-2 rounded-2xl bg-[#FBFBFD] border border-black/[0.07] px-3.5 py-3">
                  {ttlInfo.bars.map((val, idx) => (
                    <motion.div
                      key={idx}
                      initial={false}
                      animate={{ height: `${val}%` }}
                      transition={SPRING_PHYSICS}
                      className="w-full rounded-full bg-gradient-to-t from-[#FF9500] to-[#007AFF]"
                    />
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-[#6E6E73]">
                  <span>
                    Active: <strong className="text-[#1D1D1F]">{ttlInfo.activeSlots}/50</strong>
                  </span>
                  <span>
                    Edge KV: <strong className="text-[#1E7E34]">{ttlInfo.latency}</strong>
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
            <SpotlightCard spotlightColor="rgba(52, 199, 89, 0.11)" className="p-6 h-full flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#34C759]/14 border border-[#34C759]/25 text-[#1E7E34]">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                        Full OAuth 2.1 + Social SSO & Stateless DCR
                      </h3>
                      <p className="text-xs text-[#6E6E73]">
                        Works across cold-starting serverless instances with zero shared memory
                      </p>
                    </div>
                  </div>
                </div>

                {/* Auth Mode Segmented Switcher */}
                <div className="mt-5 flex flex-wrap gap-1.5 rounded-2xl bg-black/[0.045] p-1.5 border border-black/[0.05]">
                  {Object.entries(AUTH_MODES).map(([key, item]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAuthKey(key)}
                      className={`relative flex-1 min-w-[100px] rounded-xl py-1.5 px-3 text-xs font-medium transition-colors ${
                        authKey === key ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {authKey === key && (
                        <motion.span
                          layoutId="auth-mode-pill"
                          transition={SPRING_PHYSICS}
                          className="absolute inset-0 rounded-xl bg-white border border-black/[0.06] shadow-[0_2px_8px_rgba(15,23,42,0.08)]"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-[#FBFBFD] border border-black/[0.07] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#6E6E73]">
                    <KeyRound className="h-3.5 w-3.5 text-[#1E7E34]" />
                    <span>Derived Vault:</span>
                  </span>
                  <code className="font-mono font-medium text-[#0066CC]">{authInfo.vault}</code>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {authInfo.badges.map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] border border-black/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#1D1D1F]"
                    >
                      <Shield className="h-3 w-3 text-[#007AFF]" />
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
            <SpotlightCard spotlightColor="rgba(0, 122, 255, 0.10)" className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0071A4]/12 border border-[#0071A4]/22 text-[#0071A4]">
                    <TerminalSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                      5 Tools · 3 Slash Prompts · Native MCP Resources
                    </h3>
                    <p className="text-xs text-[#6E6E73]">{activeCap.preview}</p>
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
                            ? 'bg-[#007AFF] border-white/25 text-white shadow-[0_6px_16px_rgba(0,122,255,0.28)]'
                            : 'bg-black/[0.04] border-black/[0.07] text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {pill.id === 'search' ? (
                          <Search className={`h-3 w-3 ${selected ? 'text-white' : 'text-[#007AFF]'}`} />
                        ) : (
                          <Sparkles className={`h-3 w-3 ${selected ? 'text-white' : 'text-[#007AFF]'}`} />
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
