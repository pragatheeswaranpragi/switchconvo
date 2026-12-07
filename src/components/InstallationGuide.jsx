import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  Cloud,
  Globe,
  Info,
  Laptop,
  Terminal,
  Wrench
} from 'lucide-react';
import GridContainer from './GridContainer';
import CodeBlock from './CodeBlock';
import { BASE_URL, ENDPOINT_URL } from '../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.12 };

const INSTALL_SURFACES = [
  {
    id: 'chats-web',
    label: 'AI Chats & Web',
    icon: Globe,
    badge: 'Claude · Gemini · ChatGPT',
    summary:
      'Connect SwitchConvo directly inside your AI chat web, desktop, or mobile apps using custom Remote MCP connectors.',
    steps: [
      {
        title: 'Open Connector Settings',
        body: 'In Claude (Web, Desktop, iOS, Android) open Settings → Connectors. In Gemini open Customization → Connected Services.'
      },
      {
        title: 'Paste the MCP URL',
        body: 'Click "Add custom connector" and paste the Streamable HTTP endpoint shown on the right.'
      },
      {
        title: 'Sign in with Google or GitHub',
        body: 'Complete the OAuth 2.1 prompt. Your email unlocks your private encrypted vault automatically.'
      },
      {
        title: 'Start Moving Conversations',
        body: 'Type "switchconvo grab" to save your current chat, or "switchconvo continue" in another app to resume it.'
      }
    ],
    snippetTitle: 'Remote MCP Connector URL',
    snippetLang: 'text',
    snippet: ENDPOINT_URL,
    tip: 'Use the exact same Google or GitHub email across Claude, Gemini, your IDE, and CLI so every client unlocks the same vault.'
  },
  {
    id: 'ides',
    label: 'IDEs',
    icon: Laptop,
    badge: 'Antigravity · Cursor',
    summary:
      'Add SwitchConvo to your IDE MCP config file once. OAuth 2.1 sign-in triggers automatically when the IDE connects.',
    steps: [
      {
        title: 'Open Your IDE MCP Config',
        body: 'For Antigravity open mcp_config.json. For Cursor open .cursor/mcp.json in your project or home directory.'
      },
      {
        title: 'Add the switchconvo Server Entry',
        body: 'Paste the JSON block on the right inside your mcpServers object and save the file.'
      },
      {
        title: 'Authorize in Browser',
        body: 'Reload MCP servers in your IDE and sign in with the same Google or GitHub account you use elsewhere.'
      },
      {
        title: 'Grab or Attach Slots',
        body: 'Run "switchconvo continue" in chat—or attach switchconvo://slots/<name> directly as an MCP resource.'
      }
    ],
    snippetTitle: 'Antigravity (mcp_config.json) & Cursor (.cursor/mcp.json)',
    snippetLang: 'json',
    snippet: `{
  "mcpServers": {
    "switchconvo": {
      "url": "${ENDPOINT_URL}"
    }
  }
}`,
    tip: 'If your IDE only supports stdio MCP servers, you can bridge it with: npx -y mcp-remote ' + ENDPOINT_URL
  },
  {
    id: 'cli',
    label: 'CLI Tools',
    icon: Terminal,
    badge: 'Claude Code · OpenCode',
    summary:
      'Connect terminal coding agents in one command with OAuth 2.1, or use a 90-day Personal Access Token for headless environments.',
    steps: [
      {
        title: 'Claude Code (One Command)',
        body: 'Run the claude mcp add command on the right, then type /mcp inside Claude Code to authorize in your browser.'
      },
      {
        title: 'OpenCode (opencode.json)',
        body: 'Add the "remote" MCP block to opencode.json and restart OpenCode to trigger OAuth sign-in.'
      },
      {
        title: 'Headless / SSH Terminals (Optional)',
        body: 'If your terminal cannot open a browser, mint a 90-day Bearer token via POST /oauth/personal-token.'
      }
    ],
    snippetTitle: 'Claude Code CLI & OpenCode Config',
    snippetLang: 'bash',
    snippet: `# Claude Code CLI
claude mcp add --transport http switchconvo ${ENDPOINT_URL}

# OpenCode (opencode.json)
{
  "mcp": {
    "switchconvo": {
      "type": "remote",
      "url": "${ENDPOINT_URL}",
      "enabled": true
    }
  }
}`,
    tip: 'Need non-interactive CLI auth? See the "90-Day Personal Token" tab in the Authentication Flow section right below.'
  },
  {
    id: 'selfhost',
    label: 'Self-Host',
    icon: Cloud,
    badge: 'Cloud Run · Docker · Node',
    summary:
      'Run your own private SwitchConvo MCP server on Google Cloud Run with Upstash Redis and Google or GitHub OAuth 2.0 SSO.',
    steps: [
      {
        title: 'Set Your Master Secret',
        body: 'Generate a 64-character hex string for SWITCHCONVO_AUTH_SECRET to sign OAuth tokens and derive AES-256-GCM keys.'
      },
      {
        title: 'Connect Upstash Redis',
        body: 'Add UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN so encrypted slots persist across instances.'
      },
      {
        title: 'Configure Google or GitHub SSO',
        body: 'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (or GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET) with the callback URLs on the right.'
      },
      {
        title: 'Deploy & Check /api/health',
        body: 'Deploy with gcloud run deploy --source . and visit /api/health to verify encryption and Redis storage.'
      }
    ],
    snippetTitle: 'Deploy to Google Cloud Run & Verify',
    snippetLang: 'bash',
    snippet: `# 1. Deploy from source
gcloud run deploy switchconvo --source . --region us-central1 --allow-unauthenticated

# 2. OAuth Callback URLs (if using Google/GitHub SSO)
${BASE_URL}/oauth/callback/google
${BASE_URL}/oauth/callback/github

# 3. Verify health
curl ${BASE_URL}/api/health`,
    tip: 'Set SWITCHCONVO_ALLOWED_EMAILS=you@domain.com to restrict your self-hosted server exclusively to your own email.'
  }
];

export default function InstallationGuide({ health }) {
  const [selectedId, setSelectedId] = useState('chats-web');
  const active = INSTALL_SURFACES.find((p) => p.id === selectedId) || INSTALL_SURFACES[0];

  const storageBackend = health?.storage?.backend || 'redis';
  const encryptedAtRest = health?.storage?.encryptedAtRest ?? true;
  const authMode = health?.auth?.socialProviders?.length
    ? `OAuth 2.1 + ${health.auth.socialProviders.join('/')}`
    : health?.auth?.pinProtected
      ? 'OAuth 2.1 + PIN'
      : 'OAuth 2.1 + PKCE';

  return (
    <section id="install" className="py-20 sm:py-24 bg-white border-b border-black/[0.08]">
      <GridContainer className="space-y-10">
        {/* Header + Live Health Capsule */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
              <Wrench className="h-3.5 w-3.5" />
              <span>Installation Guide</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#111111]">
              Connect your tools in a few steps.
            </h2>
            <p className="text-base text-[#52525B]">
              Pick where you want to connect SwitchConvo—AI chats, IDEs, CLI tools, or your own
              self-hosted server.
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-3 rounded-xl border border-black/[0.08] bg-[#FAFAF9] px-4 py-2.5 text-xs self-start lg:self-end">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
              <Activity className="h-3.5 w-3.5 text-[#059669]" />
              {health?.status === 'needs-env-config' ? 'Setup Warnings' : 'Endpoint Healthy'}
            </span>
            <span className="h-3.5 w-px bg-black/[0.12]" />
            <span className="text-[#52525B]">{authMode}</span>
            <span className="h-3.5 w-px bg-black/[0.12]" />
            <span className="font-mono font-medium text-[#2563EB]">
              {storageBackend}
              {encryptedAtRest ? ' · AES-256' : ''}
            </span>
          </div>
        </motion.div>

        {/* Surface Picker Tabs */}
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-black/[0.08] bg-[#FAFAF9] p-1.5">
          {INSTALL_SURFACES.map((surface) => {
            const Icon = surface.icon;
            const isSelected = selectedId === surface.id;
            return (
              <button
                key={surface.id}
                type="button"
                onClick={() => setSelectedId(surface.id)}
                className={`relative flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                  isSelected ? 'text-white' : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="install-surface-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-xl bg-[#111111]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{surface.label}</span>
              </button>
            );
          })}
        </div>

        {/* Side-by-Side Setup Panel */}
        <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAF9] p-6 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="space-y-8"
            >
              {/* Title Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                      {active.label} Setup
                    </h3>
                    <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#2563EB]">
                      {active.badge}
                    </span>
                  </div>
                  <p className="text-sm text-[#52525B]">{active.summary}</p>
                </div>
              </div>

              {/* 2-Column Split: Steps (Left) + Snippet & Tip (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Steps */}
                <div className="lg:col-span-6 space-y-3">
                  {active.steps.map((step, index) => (
                    <div
                      key={step.title}
                      className="rounded-xl border border-black/[0.08] bg-white p-4 flex items-start gap-3.5"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#111111] font-mono text-xs font-semibold text-white mt-0.5">
                        {index + 1}
                      </span>
                      <div>
                        <h4 className="text-sm font-semibold text-[#111111]">{step.title}</h4>
                        <p className="mt-1 text-xs leading-relaxed text-[#52525B]">{step.body}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Config + Tip */}
                <div className="lg:col-span-6 space-y-4">
                  <CodeBlock
                    title={active.snippetTitle}
                    language={active.snippetLang}
                    code={active.snippet}
                  />

                  <div className="flex items-start gap-3 rounded-xl border border-[#2563EB]/20 bg-[#EFF6FF]/70 px-4 py-3.5 text-xs text-[#1E3A8A]">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                    <p className="leading-relaxed">
                      <strong className="font-semibold">Tip: </strong>
                      {active.tip}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs text-[#52525B]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                      No browser extensions
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                      Auto OAuth 2.1 discovery
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </GridContainer>
    </section>
  );
}
