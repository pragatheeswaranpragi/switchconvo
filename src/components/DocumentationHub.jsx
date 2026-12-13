import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Cpu,
  Database,
  KeyRound,
  Layers,
  Server,
  ShieldCheck,
  Terminal
} from 'lucide-react';
import GridContainer from './GridContainer';
import CodeBlock from './CodeBlock';
import {
  ENV_VARS,
  MCP_TOOLS,
  OAUTH_ENDPOINTS
} from '../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.1 };

const DOC_SECTIONS = [
  { id: 'architecture', label: 'Architecture & Protocol', icon: Cpu },
  { id: 'tools', label: 'MCP Tools Reference', icon: Terminal },
  { id: 'prompts', label: 'Prompts & Resources', icon: Layers },
  { id: 'security', label: 'OAuth 2.1 & Security', icon: ShieldCheck },
  { id: 'env', label: 'Environment & Local Dev', icon: Server }
];

export default function DocumentationHub() {
  const [activeDoc, setActiveDoc] = useState('architecture');
  const [activeToolName, setActiveToolName] = useState(MCP_TOOLS[0].name);

  const selectedTool = MCP_TOOLS.find((t) => t.name === activeToolName) || MCP_TOOLS[0];

  return (
    <section id="docs" className="scroll-mt-32 py-16 sm:py-20 bg-white">
      <GridContainer>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.45, ease: EASE }}
          className="mb-8 space-y-2.5 max-w-2xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Technical &amp; API Reference</span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#111111]">
            Complete protocol &amp; API reference.
          </h2>
          <p className="text-base text-[#52525B]">
            Inspect the Streamable HTTP MCP engine, tool JSON schemas, OAuth 2.1 endpoints, and
            zero-dependency storage internals.
          </p>
        </motion.div>

        {/* Clean Sidebar + Content Pane Documentation Window */}
        <div className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Sidebar */}
            <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-black/[0.08] bg-[#FAFAF9] p-4 sm:p-5">
              <div className="mb-3 px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Reference Sections
              </div>
              <nav className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                {DOC_SECTIONS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeDoc === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveDoc(item.id)}
                      className={`relative flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                        isActive
                          ? 'text-white'
                          : 'text-[#52525B] hover:text-[#111111] hover:bg-black/[0.04]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="docs-sidebar-active"
                          transition={SPRING}
                          className="absolute inset-0 rounded-xl bg-[#111111]"
                        />
                      )}
                      <Icon
                        className={`relative z-10 h-4 w-4 ${isActive ? 'text-[#60A5FA]' : ''}`}
                      />
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Quick Specs Box */}
              <div className="mt-6 hidden lg:block rounded-xl bg-white border border-black/[0.08] p-3.5 space-y-2 text-[11px]">
                <div className="flex items-center justify-between text-[#52525B]">
                  <span>Transport</span>
                  <span className="font-mono font-medium text-[#111111]">Streamable HTTP</span>
                </div>
                <div className="flex items-center justify-between text-[#52525B]">
                  <span>Runtime Deps</span>
                  <span className="font-mono font-medium text-[#059669]">0 (Node Crypto)</span>
                </div>
                <div className="flex items-center justify-between text-[#52525B]">
                  <span>Cipher</span>
                  <span className="font-mono font-medium text-[#2563EB]">AES-256-GCM</span>
                </div>
                <div className="flex items-center justify-between text-[#52525B]">
                  <span>Slot Quota</span>
                  <span className="font-mono font-medium text-[#111111]">50 / user</span>
                </div>
              </div>
            </aside>

            {/* Documentation Content Pane */}
            <div className="lg:col-span-8 xl:col-span-9 p-5 sm:p-7">
              {activeDoc === 'architecture' && (
                <motion.div
                  key="architecture"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="space-y-6"
                >
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                      System Architecture &amp; Streamable HTTP MCP
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                      SwitchConvo implements the Streamable HTTP MCP transport on{' '}
                      <code className="font-mono font-medium text-[#2563EB]">/mcp</code>, supporting
                      JSON-RPC 2.0 <code className="font-mono font-medium text-[#111111]">POST</code>,
                      batch requests,{' '}
                      <code className="font-mono font-medium text-[#111111]">Mcp-Session-Id</code>{' '}
                      tracking, SSE <code className="font-mono font-medium text-[#111111]">GET</code>{' '}
                      streams, and <code className="font-mono font-medium text-[#111111]">DELETE</code>{' '}
                      session teardown.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#FAFAF9] border border-black/[0.08] p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
                        <Server className="h-4 w-4" />
                        <span>1. Cloud Run / Node HTTP (server/server.js)</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                        Zero-dependency Node HTTP server on Google Cloud Run (with Vercel
                        serverless support), sliding-window rate limiting, and hardened CSP headers.
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#FAFAF9] border border-black/[0.08] p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#059669]">
                        <KeyRound className="h-4 w-4" />
                        <span>2. OAuth 2.1 + SSO (server/auth.js)</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                        RFC 9728/8414 discovery, stateless HMAC DCR, PKCE S256, Google &amp; GitHub
                        OAuth 2.0 SSO, and rotating refresh tokens.
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#FAFAF9] border border-black/[0.08] p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#4F46E5]">
                        <Cpu className="h-4 w-4" />
                        <span>3. Handoff Engine (handoff-core.js)</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                        Builds strict conversation-only prompts, pins verbatim code artifacts,
                        merges multi-hop revisions, and enforces slot sanitization.
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#FAFAF9] border border-black/[0.08] p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#C2410C]">
                        <Database className="h-4 w-4" />
                        <span>4. Encrypted Vault (server/store.js)</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                        Per-user HKDF-SHA256 derived AES-256-GCM encryption stored in Upstash
                        Redis / Vercel KV with automatic local JSON fallback.
                      </p>
                    </div>
                  </div>

                  <CodeBlock
                    title="Live Health Verification Response (GET /api/health)"
                    language="json"
                    code={`{
  "ok": true,
  "status": "healthy",
  "service": "switchconvo-mcp",
  "protocol": "mcp-streamable-http",
  "authRequired": true,
  "storage": { "backend": "redis", "persistent": true, "encryptedAtRest": true }
}`}
                  />
                </motion.div>
              )}

              {activeDoc === 'tools' && (
                <motion.div
                  key="tools"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="space-y-5"
                >
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                      MCP Tools Reference ({MCP_TOOLS.length} Tools)
                    </h3>
                    <p className="mt-1.5 text-sm text-[#52525B]">
                      Select any tool below to inspect its natural trigger, input schema, and
                      JSON-RPC example.
                    </p>
                  </div>

                  {/* Tool Selector Pills */}
                  <div className="flex flex-wrap gap-2">
                    {MCP_TOOLS.map((tool) => (
                      <button
                        key={tool.name}
                        type="button"
                        onClick={() => setActiveToolName(tool.name)}
                        className={`rounded-lg px-3 py-1.5 font-mono text-xs transition-colors border ${
                          selectedTool.name === tool.name
                            ? 'bg-[#111111] border-[#111111] text-white'
                            : 'bg-[#FAFAF9] border-black/[0.08] text-[#52525B] hover:text-[#111111]'
                        }`}
                      >
                        {tool.name}
                      </button>
                    ))}
                  </div>

                  {/* Selected Tool Details */}
                  <div className="rounded-xl bg-[#FAFAF9] border border-black/[0.08] p-4 sm:p-5 space-y-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-mono text-sm font-semibold text-[#111111]">
                          {selectedTool.name}
                        </code>
                        <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#2563EB]">
                          {selectedTool.badge}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[#52525B]">
                        Natural trigger:{' '}
                        <span className="font-medium text-[#111111]">{selectedTool.command}</span>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-[#3F3F46]">
                      {selectedTool.description}
                    </p>

                    {selectedTool.params.length > 0 ? (
                      <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-black/[0.08] bg-[#FAFAF9] text-[11px] uppercase tracking-wider text-[#71717A]">
                            <tr>
                              <th className="px-3.5 py-2.5">Parameter</th>
                              <th className="px-3.5 py-2.5">Type</th>
                              <th className="px-3.5 py-2.5">Description</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black/[0.06]">
                            {selectedTool.params.map((p) => (
                              <tr key={p.name}>
                                <td className="px-3.5 py-2.5 font-mono font-medium text-[#2563EB] whitespace-nowrap">
                                  {p.name}
                                  {p.required && (
                                    <span className="ml-1.5 text-[10px] text-[#DC2626]">*</span>
                                  )}
                                </td>
                                <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#4F46E5] whitespace-nowrap">
                                  {p.type}
                                </td>
                                <td className="px-3.5 py-2.5 text-[#52525B]">{p.desc}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-white border border-black/[0.08] px-4 py-3 text-xs text-[#52525B]">
                        Takes no required parameters. Returns all active slots scoped to the
                        authenticated vault.
                      </div>
                    )}
                  </div>

                  <CodeBlock
                    title={`JSON-RPC Call · ${selectedTool.name}`}
                    language="json"
                    code={selectedTool.example}
                  />
                </motion.div>
              )}

              {activeDoc === 'prompts' && (
                <motion.div
                  key="prompts"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="space-y-6"
                >
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                      MCP Prompts &amp; Native Resources
                    </h3>
                    <p className="mt-1.5 text-sm text-[#52525B]">
                      Beyond tool calls, SwitchConvo exposes slash prompts and directly attachable{' '}
                      <code className="font-mono font-medium text-[#2563EB]">switchconvo://</code>{' '}
                      resources for IDE and desktop MCP clients.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      {
                        name: '/grab',
                        arg: '[slot]',
                        desc: 'Instructs the model to call grab_conversation with ONLY current-chat turns and artifacts.'
                      },
                      {
                        name: '/continue',
                        arg: '[slot]',
                        desc: 'Calls continue_conversation and resumes seamlessly without external memory.'
                      },
                      {
                        name: '/search',
                        arg: '<query>',
                        desc: 'Runs search_conversations across slots and summarizes matches.'
                      },
                      {
                        name: '/grab-project',
                        arg: '[slot]',
                        desc: 'Captures git repo metadata, touched files, task plan, diagnostics, and optional Mode B patch.'
                      },
                      {
                        name: '/continue-project',
                        arg: '[slot|share:code]',
                        desc: 'Resumes an IDE/CLI project handoff using the Safe Resume Protocol (Mode A or Mode B).'
                      },
                      {
                        name: '/share',
                        arg: '[slot]',
                        desc: 'Generates an encrypted, expiring, burn-after-read share code for teammates.'
                      }
                    ].map((prompt) => (
                      <div
                        key={prompt.name}
                        className="rounded-xl bg-[#FAFAF9] border border-black/[0.08] p-4"
                      >
                        <div className="font-mono text-sm font-semibold text-[#2563EB]">
                          {prompt.name}{' '}
                          <span className="text-xs font-normal text-[#71717A]">{prompt.arg}</span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#52525B]">{prompt.desc}</p>
                      </div>
                    ))}
                  </div>

                  <CodeBlock
                    title="Read a Grabbed Conversation as an MCP Resource"
                    language="json"
                    code={`// 1. Discover resources via resources/list or template switchconvo://slots/{slot}
{
  "jsonrpc": "2.0",
  "id": 34,
  "method": "resources/read",
  "params": {
    "uri": "switchconvo://slots/auth-flow"
  }
}`}
                  />
                </motion.div>
              )}

              {activeDoc === 'security' && (
                <motion.div
                  key="security"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="space-y-5"
                >
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                      OAuth 2.1, Discovery &amp; Cryptographic Hardening
                    </h3>
                    <p className="mt-1.5 text-sm text-[#52525B]">
                      Every unauthenticated request to{' '}
                      <code className="font-mono font-medium text-[#111111]">/mcp</code> returns{' '}
                      <code className="font-mono font-medium text-[#C2410C]">401 Unauthorized</code>{' '}
                      with an RFC 9728{' '}
                      <code className="font-mono font-medium text-[#2563EB]">WWW-Authenticate</code>{' '}
                      header so MCP clients bootstrap OAuth 2.1 automatically.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-black/[0.08] bg-[#FAFAF9] text-[11px] uppercase tracking-wider text-[#71717A]">
                        <tr>
                          <th className="px-3.5 py-2.5">Method</th>
                          <th className="px-3.5 py-2.5">Endpoint</th>
                          <th className="px-3.5 py-2.5">Spec</th>
                          <th className="px-3.5 py-2.5">Role</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {OAUTH_ENDPOINTS.map((ep) => (
                          <tr key={ep.path}>
                            <td className="px-3.5 py-2.5 font-mono text-[11px] font-medium text-[#059669] whitespace-nowrap">
                              {ep.method}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono font-medium text-[#2563EB] whitespace-nowrap">
                              {ep.path}
                            </td>
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              <span className="rounded-md bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium text-[#111111]">
                                {ep.spec}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-[#52525B]">{ep.desc}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}

              {activeDoc === 'env' && (
                <motion.div
                  key="env"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="space-y-5"
                >
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                      Environment Variables &amp; Local Development
                    </h3>
                    <p className="mt-1.5 text-sm text-[#52525B]">
                      Configure production variables in Google Cloud Run (or Vercel) or run locally
                      with Node 18+.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-black/[0.08] bg-[#FAFAF9] text-[11px] uppercase tracking-wider text-[#71717A]">
                        <tr>
                          <th className="px-3.5 py-2.5">Variable</th>
                          <th className="px-3.5 py-2.5">Default</th>
                          <th className="px-3.5 py-2.5">Purpose</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {ENV_VARS.map((ev) => (
                          <tr key={ev.name}>
                            <td className="px-3.5 py-2.5 font-mono font-medium text-[#2563EB] whitespace-nowrap">
                              {ev.name}
                              {ev.required && (
                                <span className="ml-1.5 rounded bg-[#DC2626]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#DC2626]">
                                  REQ
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#71717A] whitespace-nowrap">
                              {ev.defaultVal}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#52525B]">{ev.purpose}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <CodeBlock
                    title="Run Locally & Execute Protocol + OAuth Test Suite"
                    language="bash"
                    code={`# Run full unit & integration test suite (MCP, OAuth 2.1, AES-256-GCM, Redis)
npm test

# Start the local MCP + web server on http://localhost:3847
npm start

# Start Vite dev server with live HMR & API proxy
npm run dev`}
                  />
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </GridContainer>
    </section>
  );
}
