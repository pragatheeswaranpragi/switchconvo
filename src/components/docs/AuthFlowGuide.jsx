import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  Terminal,
  UserCheck
} from 'lucide-react';
import GridContainer from '../GridContainer';
import CodeBlock from '../CodeBlock';
import { BASE_URL } from '../../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.12 };

const AUTH_STEPS = [
  {
    num: '01',
    title: 'Connect the URL',
    desc: 'Paste the SwitchConvo MCP URL into your IDE, CLI, web app, or AI chat. Your client discovers OAuth 2.1 automatically—no client IDs to copy.'
  },
  {
    num: '02',
    title: 'Sign in with Google or GitHub',
    desc: 'A browser sign-in screen opens automatically. Click Continue with Google or Continue with GitHub—your session is remembered for 30 days.'
  },
  {
    num: '03',
    title: 'Unlock your vault',
    desc: 'Your verified email maps to an isolated encrypted bucket (acct_<sha256>) with its own AES-256-GCM encryption key.'
  },
  {
    num: '04',
    title: 'Use across all tools',
    desc: 'Sign in with the exact same account in your other tools. Every connected client now reads and writes to the same private vault.'
  }
];

const AUTH_METHODS = [
  {
    id: 'sso',
    label: 'Google / GitHub SSO',
    badge: 'Standard Sign-In',
    icon: UserCheck,
    bestFor: 'Claude, Gemini, ChatGPT, Antigravity, Cursor, Claude Code & OpenCode',
    summary:
      'Sign in once with your Google or GitHub account over OAuth 2.1 + PKCE. When you connect a second tool, your 30-day browser session lets you approve it in one click.',
    points: [
      'Uses standard OAuth 2.1 + PKCE S256 with automatic discovery',
      'No manual tokens, API keys, or secrets to paste into configs',
      '30-day browser session auto-approves additional AI connectors',
      'Access tokens last 30 days and refresh automatically with rotation'
    ],
    note: 'Important: Sign in with the exact same Google or GitHub email across all tools so they unlock the same encrypted slot bucket.'
  },
  {
    id: 'pat',
    label: '90-Day Personal Token',
    badge: 'Headless CLI (Optional)',
    icon: Terminal,
    bestFor: 'Non-interactive terminals, SSH sessions, or self-hosted automation scripts',
    summary:
      'For headless CLI environments that cannot open a browser window for Google/GitHub SSO, self-hosted servers can mint a 90-day Bearer token via /oauth/personal-token.',
    points: [
      'Works in headless terminals, remote servers, and custom scripts',
      'Valid for 90 days and scoped to a single isolated vault',
      'Pass as Authorization: Bearer <token> in your MCP client headers',
      'Can be revoked immediately at any time via POST /oauth/revoke'
    ],
    snippetTitle: 'Mint a 90-Day Personal Access Token (curl / bash)',
    snippetLang: 'bash',
    snippet: `curl -X POST "${BASE_URL}/oauth/personal-token" \\
  -H "Content-Type: application/json" \\
  -d '{"pin":"YOUR_SERVER_PIN","workspace":"you@email.com"}'`,
    note: 'Requires SWITCHCONVO_PIN to be configured on your server. Treat Personal Access Tokens like a password.'
  }
];

export default function AuthFlowGuide() {
  const [methodId, setMethodId] = useState('sso');
  const activeMethod = AUTH_METHODS.find((m) => m.id === methodId) || AUTH_METHODS[0];
  const MethodIcon = activeMethod.icon;

  return (
    <section
      id="auth-flow"
      className="scroll-mt-32 py-16 lg:py-20 bg-[#F8FAFC] border-b border-slate-200/90"
    >
      <GridContainer className="space-y-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="space-y-3 max-w-2xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Authentication Flow</span>
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
            How sign-in &amp; vault isolation work.
          </h2>
          <p className="text-base text-[#475569]">
            Sign in once per tool with OAuth 2.1. Every client signed in with the same email
            unlocks the exact same encrypted vault.
          </p>
        </motion.div>

        {/* Visual 4-Step Flow */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {AUTH_STEPS.map((step, idx) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.4, delay: idx * 0.05, ease: EASE }}
              className="rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F172A] font-mono text-xs font-semibold text-white">
                    {step.num}
                  </span>
                  {idx < AUTH_STEPS.length - 1 && (
                    <ArrowRight className="hidden lg:block h-4 w-4 text-[#94A3B8]" />
                  )}
                </div>
                <h3 className="text-sm font-semibold text-[#0F172A]">{step.title}</h3>
                <p className="text-xs leading-relaxed text-[#475569]">{step.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Identity -> Vault Visual Banner */}
        <div className="rounded-xl border border-slate-200/90 bg-[#0B0F19] bg-dark-grid p-5 sm:p-6 text-white">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                <Lock className="h-3.5 w-3.5" />
                <span>Same Email = Same Vault</span>
              </div>
              <p className="text-sm text-[#CBD5E1]">
                Your email is hashed into a private vault ID and paired with a unique HKDF-derived
                AES-256-GCM key.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-lg bg-white/[0.08] border border-white/[0.10] px-3 py-1.5 text-white">
                you@email.com
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" />
              <span className="rounded-lg bg-[#1D4ED8]/20 border border-[#1D4ED8]/40 px-3 py-1.5 text-[#93C5FD]">
                acct_&lt;sha256&gt;
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" />
              <span className="rounded-lg bg-[#1D4ED8]/20 border border-[#1D4ED8]/40 px-3 py-1.5 text-[#93C5FD]">
                AES-256-GCM Vault
              </span>
            </div>
          </div>
        </div>

        {/* Interactive 3-Method Auth Picker */}
        <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
          {/* Method Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200/90 bg-[#F8FAFC] p-3">
            {AUTH_METHODS.map((m) => {
              const Icon = m.icon;
              const isActive = m.id === methodId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethodId(m.id)}
                  className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                    isActive ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="auth-method-pill"
                      transition={SPRING}
                      className="absolute inset-0 rounded-xl bg-[#0F172A]"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Method Details */}
          <div className="p-6 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeMethod.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex items-center gap-2.5">
                      <MethodIcon className="h-5 w-5 text-[#1D4ED8]" />
                      <h3 className="text-lg font-semibold text-[#0F172A]">{activeMethod.label}</h3>
                      <span className="rounded-full bg-[#1D4ED8]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
                        {activeMethod.badge}
                      </span>
                    </div>
                    <p className="text-sm text-[#475569]">{activeMethod.summary}</p>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/90 px-3.5 py-2 text-xs">
                    <span className="text-[#64748B]">Best for: </span>
                    <span className="font-medium text-[#0F172A]">{activeMethod.bestFor}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeMethod.points.map((point) => (
                    <div
                      key={point}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-[#F8FAFC] p-3.5 text-xs text-[#3F3F46]"
                    >
                      <CheckCircle2 className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{point}</span>
                    </div>
                  ))}
                </div>

                {activeMethod.snippet && (
                  <CodeBlock
                    title={activeMethod.snippetTitle}
                    language={activeMethod.snippetLang}
                    code={activeMethod.snippet}
                  />
                )}

                <div className="rounded-xl border border-[#1D4ED8]/15 bg-[#EFF6FF]/60 px-4 py-3 text-xs text-[#1E3A8A]">
                  <strong className="font-semibold">Note: </strong>
                  {activeMethod.note}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </GridContainer>
    </section>
  );
}
