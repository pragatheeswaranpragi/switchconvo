import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  FolderOpen,
  Info,
  Navigation,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wrench
} from 'lucide-react';
import GridContainer from './GridContainer';
import CodeBlock from './CodeBlock';
import CopyButton from './CopyButton';
import { BrandIcon } from './BrandLogos';
import { BASE_URL, ENDPOINT_URL } from '../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const VIEWPORT = { once: true, amount: 0.1 };

const CLIENTS = [
  {
    id: 'claude',
    name: 'Claude',
    brand: 'Claude',
    category: 'AI Chat',
    platforms: 'Web · Desktop · iOS · Android',
    time: '~1 min',
    auth: 'OAuth 2.1 Auto',
    locationLabel: 'Settings path',
    locationValue: 'Settings → Connectors → Add custom connector',
    locationCopyable: false,
    summary:
      'Connect SwitchConvo directly inside Claude Web, Desktop, or Mobile using native Remote MCP connectors.',
    steps: [
      {
        title: 'Open Connectors Settings',
        body: 'In Claude (Web, Desktop, iOS, or Android), go to Settings → Connectors. Remove any older SwitchConvo URL if you added one previously.'
      },
      {
        title: 'Add Custom Connector',
        body: 'Click "Add custom connector", give it the name "SwitchConvo", and paste the Streamable HTTP MCP URL from the panel on the right.'
      },
      {
        title: 'Sign In With Google or GitHub',
        body: 'Click Connect. Your browser will open the OAuth 2.1 consent screen—sign in with Google or GitHub to unlock your private encrypted vault.'
      },
      {
        title: 'Test Your First Handoff',
        body: 'Open any chat and type "switchconvo grab" to snapshot your current thread, or "switchconvo continue" to pull in a thread from another tool.'
      }
    ],
    snippets: [
      {
        title: 'Claude Custom Connector URL',
        language: 'text',
        code: ENDPOINT_URL
      }
    ],
    verifyPrompt: 'switchconvo list',
    verifyExpect:
      'Claude invokes list_grabbed_conversations and reports your active slots (or an empty vault ready for your first grab).',
    tip: 'Sign in with the exact same Google or GitHub email across Claude, Gemini, your IDE, and CLI so every tool unlocks the exact same encrypted vault.'
  },
  {
    id: 'gemini',
    name: 'Gemini',
    brand: 'Gemini',
    category: 'AI Chat',
    platforms: 'Web · Mobile',
    time: '~1 min',
    auth: 'OAuth 2.1 Auto',
    locationLabel: 'Settings path',
    locationValue: 'Customization → Connected Services → Add custom MCP',
    locationCopyable: false,
    summary:
      'Continue coding, architecture, or research chats in Gemini without pasting walls of text or pulling in unrelated global history.',
    steps: [
      {
        title: 'Open Connected Services',
        body: 'In Gemini Web or Mobile, open Settings / Customization → Connected Services.'
      },
      {
        title: 'Add SwitchConvo MCP Endpoint',
        body: 'Select "Add custom MCP connector", name it "SwitchConvo", and paste the MCP endpoint URL shown on the right.'
      },
      {
        title: 'Authorize With Matching Account',
        body: 'Complete OAuth 2.1 sign-in using the exact same Google or GitHub email you used in Claude, your IDE, or CLI.'
      },
      {
        title: 'Resume or Save Threads',
        body: 'Type "switchconvo continue" to pull your latest grabbed conversation, or "switchconvo grab" to save your Gemini progress back to the vault.'
      }
    ],
    snippets: [
      {
        title: 'Gemini Custom MCP Connector URL',
        language: 'text',
        code: ENDPOINT_URL
      }
    ],
    verifyPrompt: 'switchconvo continue',
    verifyExpect:
      'Gemini calls continue_conversation and resumes your most recently grabbed thread with pinned files and decisions.',
    tip: 'Bouncing back and forth between Gemini and Claude? Say "switchconvo grab <slot> in append mode" to build a clean v1 → v2 → v3 revision trail.'
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    brand: 'ChatGPT',
    category: 'AI Chat',
    platforms: 'Web · Desktop',
    time: '~1 min',
    auth: 'OAuth 2.1 Auto',
    locationLabel: 'Settings path',
    locationValue: 'Settings → Connectors / Apps → Add MCP Server',
    locationCopyable: false,
    summary:
      'Connect SwitchConvo as a Remote Streamable HTTP MCP server in ChatGPT to move active chats to or from your IDE and other AI tools.',
    steps: [
      {
        title: 'Open Connector / MCP Settings',
        body: 'In ChatGPT Web or Desktop, open Settings → Connectors (or Apps & Connectors with Developer Mode enabled).'
      },
      {
        title: 'Paste the Streamable HTTP URL',
        body: 'Create a new MCP connector named "SwitchConvo" and paste the production MCP endpoint URL on the right.'
      },
      {
        title: 'Complete OAuth 2.1 Sign-In',
        body: 'Approve access with the same Google or GitHub account you use across your other AI tools.'
      },
      {
        title: 'Enable in Chat & Verify',
        body: 'Ensure the SwitchConvo connector is toggled on in your chat composer and run "switchconvo list" to confirm connectivity.'
      }
    ],
    snippets: [
      {
        title: 'ChatGPT Remote MCP URL',
        language: 'text',
        code: ENDPOINT_URL
      }
    ],
    verifyPrompt: 'switchconvo list',
    verifyExpect:
      'ChatGPT calls list_grabbed_conversations and lists every active encrypted slot in your vault.',
    tip: 'If a chat cannot see the tools yet, toggle the SwitchConvo connector on inside the chat composer tools menu.'
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    brand: 'Antigravity',
    category: 'IDE',
    platforms: 'IDE · Agentic Editor',
    time: '~2 min',
    auth: 'OAuth 2.1 Auto',
    locationLabel: 'Config file',
    locationValue: '~/.gemini/antigravity/mcp_config.json',
    locationCopyable: true,
    summary:
      'Add SwitchConvo to Antigravity once so you can pull web/CLI conversations directly into your coding workspace or attach slots as MCP resources.',
    steps: [
      {
        title: 'Open mcp_config.json',
        body: 'Open your Antigravity MCP Servers settings (or edit ~/.gemini/antigravity/mcp_config.json directly).'
      },
      {
        title: 'Add the switchconvo Entry',
        body: 'Merge the "switchconvo" block on the right into your "mcpServers" object and save the file.'
      },
      {
        title: 'Reload MCP & Sign In',
        body: 'Click Refresh / Reload MCP servers in Antigravity. A browser window opens automatically—sign in with Google or GitHub.'
      },
      {
        title: 'Continue or Attach as Resource',
        body: 'Ask the agent "switchconvo continue", or attach switchconvo://slots/<name> directly as a native MCP resource.'
      }
    ],
    snippets: [
      {
        title: 'mcp_config.json (Streamable HTTP)',
        language: 'json',
        code: `{
  "mcpServers": {
    "switchconvo": {
      "serverUrl": "${ENDPOINT_URL}"
    }
  }
}`
      }
    ],
    stdioFallback: {
      title: 'Alternative: Stdio Bridge (if needed)',
      language: 'json',
      code: `{
  "mcpServers": {
    "switchconvo": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "${ENDPOINT_URL}"]
    }
  }
}`
    },
    verifyPrompt: 'switchconvo continue',
    verifyExpect:
      'Antigravity fetches your latest grabbed conversation, including pinned files and architectural decisions.',
    tip: 'Use "switchconvo grab <feature-name>" before stepping away from your IDE so you can continue reviewing on mobile or web chat.'
  },
  {
    id: 'cursor',
    name: 'Cursor',
    brand: 'Cursor',
    category: 'IDE',
    platforms: 'IDE · Global or Project',
    time: '~2 min',
    auth: 'OAuth 2.1 Auto',
    locationLabel: 'Config file',
    locationValue: '~/.cursor/mcp.json',
    locationCopyable: true,
    summary:
      'Add SwitchConvo globally in ~/.cursor/mcp.json (all projects) or per-repo in .cursor/mcp.json for instant conversation handoff.',
    steps: [
      {
        title: 'Open Cursor MCP Config',
        body: 'Go to Cursor Settings → Tools & Integrations → MCP Servers → New MCP Server, or open ~/.cursor/mcp.json directly.'
      },
      {
        title: 'Paste the Server Config',
        body: 'Add the "switchconvo" JSON block on the right inside "mcpServers" and save.'
      },
      {
        title: 'Authorize via OAuth 2.1',
        body: 'Click Connect / Authenticate next to switchconvo in Cursor Settings and sign in with your Google or GitHub account.'
      },
      {
        title: 'Start Using in Agent Chat',
        body: 'Type "switchconvo continue" in Cursor Agent chat to pull in your active design or debugging thread.'
      }
    ],
    snippets: [
      {
        title: '~/.cursor/mcp.json (or .cursor/mcp.json)',
        language: 'json',
        code: `{
  "mcpServers": {
    "switchconvo": {
      "url": "${ENDPOINT_URL}"
    }
  }
}`
      }
    ],
    stdioFallback: {
      title: 'Alternative: Stdio Bridge via mcp-remote',
      language: 'json',
      code: `{
  "mcpServers": {
    "switchconvo": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "${ENDPOINT_URL}"]
    }
  }
}`
    },
    verifyPrompt: 'switchconvo list',
    verifyExpect:
      'Cursor shows a green dot beside switchconvo in MCP Settings and returns your active conversation slots.',
    tip: 'Putting the config in ~/.cursor/mcp.json makes SwitchConvo automatically available across every workspace you open.'
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    brand: 'Claude Code',
    category: 'CLI',
    platforms: 'Terminal · macOS · Windows · Linux',
    time: '~30 sec',
    auth: 'OAuth 2.1 Auto',
    locationLabel: 'Run in terminal',
    locationValue: 'claude mcp add --transport http switchconvo ...',
    locationCopyable: false,
    summary:
      'Connect Claude Code in a single terminal command with native Streamable HTTP transport and automatic browser OAuth 2.1.',
    steps: [
      {
        title: 'Register the MCP Server',
        body: 'Copy and run the one-line claude mcp add command on the right in your terminal (add --scope user to enable across all repos).'
      },
      {
        title: 'Authenticate Inside Claude Code',
        body: 'Launch claude, type /mcp, select switchconvo, and press Enter to open Google or GitHub OAuth sign-in in your browser.'
      },
      {
        title: 'Grab or Continue From Terminal',
        body: 'Type "switchconvo grab" before switching to an IDE or web chat, or "switchconvo continue" to pick up an earlier thread.'
      }
    ],
    snippets: [
      {
        title: '1. Add SwitchConvo (One Command)',
        language: 'bash',
        code: `claude mcp add --transport http --scope user switchconvo ${ENDPOINT_URL}`
      },
      {
        title: '2. Verify Connected Servers',
        language: 'bash',
        code: `claude mcp list`
      }
    ],
    verifyPrompt: '/mcp',
    verifyExpect:
      'switchconvo appears as Connected in /mcp, and "switchconvo list" returns your encrypted vault slots.',
    tip: 'Using --scope user registers SwitchConvo once for all repositories instead of only the current folder.'
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    brand: 'OpenCode',
    category: 'CLI',
    platforms: 'Terminal · opencode.json',
    time: '~1 min',
    auth: 'OAuth 2.1 Auto',
    locationLabel: 'Config file',
    locationValue: 'opencode.json (project or ~/.config/opencode/opencode.json)',
    locationCopyable: false,
    summary:
      'Configure SwitchConvo as a remote MCP server in OpenCode to move coding sessions smoothly between terminal agents and IDEs.',
    steps: [
      {
        title: 'Open opencode.json',
        body: 'Open opencode.json in your project root (or ~/.config/opencode/opencode.json for global access).'
      },
      {
        title: 'Add the Remote MCP Block',
        body: 'Paste the "mcp.switchconvo" JSON configuration from the right panel and save.'
      },
      {
        title: 'Restart & Authorize',
        body: 'Start OpenCode and complete the OAuth 2.1 browser prompt using the same Google or GitHub email you use elsewhere.'
      },
      {
        title: 'Headless / SSH? Use a 90-Day Token',
        body: 'If running on a remote machine without a browser, add an Authorization: Bearer header using a 90-day Personal Access Token (see Auth Flow below).'
      }
    ],
    snippets: [
      {
        title: 'opencode.json',
        language: 'json',
        code: `{
  "mcp": {
    "switchconvo": {
      "type": "remote",
      "url": "${ENDPOINT_URL}",
      "enabled": true
    }
  }
}`
      }
    ],
    verifyPrompt: 'switchconvo list',
    verifyExpect:
      'OpenCode connects over Streamable HTTP and displays your available encrypted slots.',
    tip: 'Need non-interactive SSH auth? Scroll to the "90-Day Personal Token" tab in the Authentication Flow section right below.'
  },
  {
    id: 'selfhost',
    name: 'Self-Host',
    brand: null,
    category: 'Cloud Run',
    platforms: 'Google Cloud Run · Docker · Node 18+',
    time: '~5 min',
    auth: 'Your Own Secrets',
    locationLabel: 'Health check',
    locationValue: `${BASE_URL}/api/health`,
    locationCopyable: true,
    summary:
      'Deploy your own zero-dependency SwitchConvo MCP server on Google Cloud Run with Upstash Redis and Google/GitHub OAuth 2.0 SSO.',
    steps: [
      {
        title: 'Generate Master Secret',
        body: 'Create a 64-character hex string for SWITCHCONVO_AUTH_SECRET. It signs OAuth tokens and derives per-user AES-256-GCM encryption keys.'
      },
      {
        title: 'Connect Upstash Redis',
        body: 'Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN so encrypted conversation slots persist across stateless instances.'
      },
      {
        title: 'Configure Google / GitHub SSO',
        body: 'Add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET (or GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET) and register the callback URLs shown on the right.'
      },
      {
        title: 'Deploy & Verify /api/health',
        body: 'Deploy from source with gcloud run deploy and curl /api/health to confirm status: "healthy", backend: "redis", and encryptedAtRest: true.'
      }
    ],
    snippets: [
      {
        title: '1. Deploy to Google Cloud Run',
        language: 'bash',
        code: `gcloud run deploy switchconvo \\
  --source . \\
  --region us-central1 \\
  --allow-unauthenticated`
      },
      {
        title: '2. OAuth Callback URLs (Google & GitHub)',
        language: 'text',
        code: `https://YOUR-DOMAIN/oauth/callback/google
https://YOUR-DOMAIN/oauth/callback/github`
      },
      {
        title: '3. Verify Deployment Health',
        language: 'bash',
        code: `curl https://YOUR-DOMAIN/api/health`
      }
    ],
    verifyPrompt: 'curl https://YOUR-DOMAIN/api/health',
    verifyExpect:
      'Returns JSON with "ok": true, "status": "healthy", "encryptedAtRest": true, and "backend": "redis".',
    tip: 'Set SWITCHCONVO_ALLOWED_EMAILS=you@domain.com to lock your self-hosted server exclusively to your own verified email.'
  }
];

export default function InstallationGuide({ health }) {
  const [selectedId, setSelectedId] = useState('claude');
  const [checkedSteps, setCheckedSteps] = useState({});
  const [showStdio, setShowStdio] = useState(false);

  const active = CLIENTS.find((c) => c.id === selectedId) || CLIENTS[0];

  const storageBackend = health?.storage?.backend || 'redis';
  const encryptedAtRest = health?.storage?.encryptedAtRest ?? true;
  const authMode = health?.auth?.socialProviders?.length
    ? `OAuth 2.1 + ${health.auth.socialProviders.join('/')}`
    : health?.auth?.pinProtected
      ? 'OAuth 2.1 + PIN'
      : 'OAuth 2.1 + PKCE';

  const toggleStep = (clientId, stepIdx) => {
    const key = `${clientId}:${stepIdx}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const completedCount = active.steps.filter(
    (_, idx) => checkedSteps[`${active.id}:${idx}`]
  ).length;

  const handleSelectClient = (id) => {
    setSelectedId(id);
    setShowStdio(false);
  };

  return (
    <section
      id="install"
      className="scroll-mt-32 py-16 lg:py-20 bg-white border-b border-slate-200/90"
    >
      <GridContainer className="space-y-8">
        {/* Header + Live Health Capsule */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.45, ease: EASE }}
          className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
              <Wrench className="h-3.5 w-3.5" />
              <span>Step-by-Step Installation</span>
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
              Choose your tool to get started.
            </h2>
            <p className="text-base text-[#475569]">
              Select any AI chat, IDE, or CLI below for exact file paths, copy-ready configs, and
              verification steps.
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-[#F8FAFC] px-4 py-2.5 text-xs self-start lg:self-end">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
              <Activity className="h-3.5 w-3.5 text-[#1D4ED8]" />
              {health?.status === 'needs-env-config' ? 'Setup Warnings' : 'Endpoint Healthy'}
            </span>
            <span className="h-3.5 w-px bg-black/[0.12]" />
            <span className="text-[#475569]">{authMode}</span>
            <span className="h-3.5 w-px bg-black/[0.12]" />
            <span className="font-mono font-medium text-[#1D4ED8]">
              {storageBackend}
              {encryptedAtRest ? ' · AES-256' : ''}
            </span>
          </div>
        </motion.div>

        {/* Visual Per-Client Picker Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {CLIENTS.map((client) => {
            const isSelected = selectedId === client.id;
            return (
              <button
                key={client.id}
                type="button"
                onClick={() => handleSelectClient(client.id)}
                className={`group relative flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-[#0F172A] bg-[#0F172A] text-white shadow-[0_10px_24px_rgba(17,17,17,0.14)]'
                    : 'border-slate-200/90 bg-[#F8FAFC] text-[#0F172A] hover:border-black/[0.22] hover:bg-white'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                      isSelected
                        ? 'border-white/15 bg-white/10'
                        : 'border-black/[0.07] bg-white'
                    }`}
                  >
                    {client.brand ? (
                      <BrandIcon name={client.brand} className="h-4 w-4" />
                    ) : (
                      <Cloud
                        className={`h-4 w-4 ${isSelected ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`}
                      />
                    )}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wide ${
                      isSelected
                        ? 'bg-white/15 text-white/85'
                        : 'bg-slate-100 text-[#64748B]'
                    }`}
                  >
                    {client.category}
                  </span>
                </div>
                <span className="text-xs font-semibold tracking-[-0.01em] truncate w-full">
                  {client.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Client Setup Workspace */}
        <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-5 sm:p-8 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="space-y-6"
            >
              {/* Workspace Header */}
              <div className="flex flex-col gap-4 border-b border-slate-200/90 pb-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white shadow-sm">
                    {active.brand ? (
                      <BrandIcon name={active.brand} className="h-6 w-6" />
                    ) : (
                      <Cloud className="h-5 w-5 text-[#1D4ED8]" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                        {active.name} Setup
                      </h3>
                      <span className="rounded-full bg-[#1D4ED8]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#1D4ED8]">
                        {active.platforms}
                      </span>
                    </div>
                    <p className="text-sm text-[#475569] max-w-2xl">{active.summary}</p>
                  </div>
                </div>

                {/* Meta Badges */}
                <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-[#475569]">
                    <Clock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    <span>{active.time}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-[#475569]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    <span>{active.auth}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium ${
                      completedCount === active.steps.length
                        ? 'border-[#1D4ED8]/30 bg-[#1D4ED8]/10 text-[#1D4ED8]'
                        : 'border-slate-200/90 bg-white text-[#475569]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {completedCount}/{active.steps.length} done
                    </span>
                  </span>
                </div>
              </div>

              {/* Exact Path / Settings Location Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  {active.locationCopyable ? (
                    <FolderOpen className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                  ) : (
                    <Navigation className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                  )}
                  <span className="text-[#64748B] shrink-0">{active.locationLabel}:</span>
                  <code className="truncate font-mono font-medium text-[#0F172A]">
                    {active.locationValue}
                  </code>
                </div>
                {active.locationCopyable && (
                  <CopyButton
                    text={active.locationValue}
                    label="Copy path"
                    copiedLabel="Copied"
                    className="py-1 px-2.5 text-[11px] shrink-0"
                  />
                )}
              </div>

              {/* 2-Column Split: Interactive Checklist (Left) + Snippets & Verification (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Interactive Step Checklist */}
                <div className="lg:col-span-6 space-y-2.5">
                  <div className="flex items-center justify-between px-1 text-[11px] text-[#64748B]">
                    <span className="font-mono uppercase tracking-wider font-semibold">
                      Follow these steps
                    </span>
                    <span>Click any step to mark complete</span>
                  </div>

                  {active.steps.map((step, index) => {
                    const isDone = Boolean(checkedSteps[`${active.id}:${index}`]);
                    return (
                      <button
                        key={step.title}
                        type="button"
                        onClick={() => toggleStep(active.id, index)}
                        className={`w-full text-left rounded-xl border p-4 flex items-start gap-3.5 transition-all ${
                          isDone
                            ? 'border-[#1D4ED8]/30 bg-[#F8FAFC]/60'
                            : 'border-slate-200/90 bg-white hover:border-black/[0.18]'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold mt-0.5 transition-colors ${
                            isDone
                              ? 'bg-[#1D4ED8] text-white'
                              : 'bg-[#0F172A] text-white'
                          }`}
                        >
                          {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
                        </span>
                        <div className="min-w-0">
                          <h4
                            className={`text-sm font-semibold transition-colors ${
                              isDone ? 'text-[#0F172A] line-through decoration-[#1D4ED8]/50' : 'text-[#0F172A]'
                            }`}
                          >
                            {step.title}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-[#475569]">{step.body}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right: Single-Purpose Code Blocks + Verify Box + Tip */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="space-y-3">
                    {active.snippets.map((snip) => (
                      <CodeBlock
                        key={snip.title}
                        title={snip.title}
                        language={snip.language}
                        code={snip.code}
                      />
                    ))}
                  </div>

                  {/* Optional Stdio Bridge Toggle for IDEs */}
                  {active.stdioFallback && (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setShowStdio((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
                      >
                        <Terminal className="h-3.5 w-3.5" />
                        <span>
                          {showStdio
                            ? 'Hide stdio mcp-remote fallback'
                            : 'Older client that only supports stdio? Show mcp-remote config'}
                        </span>
                      </button>

                      {showStdio && (
                        <CodeBlock
                          title={active.stdioFallback.title}
                          language={active.stdioFallback.language}
                          code={active.stdioFallback.code}
                        />
                      )}
                    </div>
                  )}

                  {/* Verify It Works Box */}
                  <div className="rounded-xl border border-[#1D4ED8]/25 bg-[#F8FAFC]/60 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Verify It Works</span>
                      </span>
                      <CopyButton
                        text={active.verifyPrompt}
                        label="Copy test"
                        copiedLabel="Copied"
                        className="py-1 px-2.5 text-[11px]"
                      />
                    </div>
                    <div className="rounded-lg border border-[#1D4ED8]/20 bg-white px-3 py-2 font-mono text-xs font-semibold text-[#0F172A]">
                      {active.verifyPrompt}
                    </div>
                    <p className="text-xs leading-relaxed text-[#0F172A]">{active.verifyExpect}</p>
                  </div>

                  {/* Tip Callout */}
                  <div className="flex items-start gap-3 rounded-xl border border-[#1D4ED8]/20 bg-[#EFF6FF]/70 px-4 py-3.5 text-xs text-[#1E3A8A]">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    <p className="leading-relaxed">
                      <strong className="font-semibold">Pro Tip: </strong>
                      {active.tip}
                    </p>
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
