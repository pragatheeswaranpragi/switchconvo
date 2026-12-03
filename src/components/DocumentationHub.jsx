import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
import SpotlightCard from './SpotlightCard';
import CodeBlock from './CodeBlock';
import {
  APP_VERSION,
  ENV_VARS,
  MCP_TOOLS,
  OAUTH_ENDPOINTS,
  PROTOCOL_VERSION,
  SPRING_PHYSICS,
  VIEWPORT_CONFIG
} from '../data/switchconvoData';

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
    <section id="docs" className="relative py-20 sm:py-28">
      {/* Subtle Sequoia indigo & teal ambient light */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-20 -z-10 flex justify-center">
        <div className="h-[340px] w-[520px] rounded-full bg-[#5E5CE6]/12 blur-[140px]" />
        <div className="h-[300px] w-[420px] rounded-full bg-[#64D2FF]/10 blur-[140px] -ml-16" />
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="mb-10 max-w-2xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5E5CE6]/15 border border-[#5E5CE6]/35 px-3 py-1 text-xs font-medium text-[#A5A3FF]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Engineering Documentation · v{APP_VERSION}</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#F5F5F7] sm:text-4xl">
            Complete protocol & API reference.
          </h2>
          <p className="mt-3 text-base text-[#86868B]">
            Inspect the Streamable HTTP MCP engine, tool JSON schemas, OAuth 2.1 endpoints, and
            zero-dependency storage internals.
          </p>
        </motion.div>

        {/* macOS Sidebar + Content Pane Documentation Window */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
        >
          <SpotlightCard hoverLift={false} className="overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Frosted macOS Sidebar */}
              <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-white/10 bg-white/[0.03] p-4 sm:p-5">
                <div className="mb-3 px-2 text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                  Documentation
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
                        className={`relative flex shrink-0 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                          isActive ? 'text-white' : 'text-[#86868B] hover:text-[#F5F5F7] hover:bg-white/[0.04]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="docs-sidebar-active"
                            transition={SPRING_PHYSICS}
                            className="absolute inset-0 rounded-2xl bg-[#0A84FF]/22 border border-[#0A84FF]/40"
                          />
                        )}
                        <Icon className={`relative z-10 h-4 w-4 ${isActive ? 'text-[#64D2FF]' : ''}`} />
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* Quick Specs Box */}
                <div className="mt-6 hidden lg:block rounded-2xl bg-black/30 border border-white/10 p-3.5 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between text-[#86868B]">
                    <span>Protocol</span>
                    <span className="font-mono text-[#F5F5F7]">{PROTOCOL_VERSION}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#86868B]">
                    <span>Runtime Deps</span>
                    <span className="font-mono text-[#30D158]">0 (Node Crypto)</span>
                  </div>
                  <div className="flex items-center justify-between text-[#86868B]">
                    <span>Cipher</span>
                    <span className="font-mono text-[#64D2FF]">AES-256-GCM</span>
                  </div>
                  <div className="flex items-center justify-between text-[#86868B]">
                    <span>Slot Quota</span>
                    <span className="font-mono text-[#F5F5F7]">50 / user</span>
                  </div>
                </div>
              </aside>

              {/* Documentation Content Pane */}
              <div className="lg:col-span-8 xl:col-span-9 p-5 sm:p-7">
                <AnimatePresence mode="wait">
                  {activeDoc === 'architecture' && (
                    <motion.div
                      key="architecture"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={SPRING_PHYSICS}
                      className="space-y-6"
                    >
                      <div>
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                          System Architecture & Streamable HTTP MCP
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#86868B]">
                          SwitchConvo implements the <code className="text-[#F5F5F7]">2025-06-18</code>{' '}
                          Streamable HTTP MCP transport on <code className="text-[#64D2FF]">/mcp</code>,
                          supporting JSON-RPC 2.0 <code className="text-[#F5F5F7]">POST</code>, batch
                          requests, <code className="text-[#F5F5F7]">Mcp-Session-Id</code> tracking,
                          SSE <code className="text-[#F5F5F7]">GET</code> streams, and{' '}
                          <code className="text-[#F5F5F7]">DELETE</code> session teardown.
                        </p>
                      </div>

                      {/* Clean Visual Architecture Flow */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-[#090A0F]/80 border border-white/10 p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#64D2FF]">
                            <Server className="h-4 w-4" />
                            <span>1. Serverless Edge (api/index.js)</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#86868B]">
                            Vercel serverless handler & Node HTTP server with sliding-window rate
                            limiting (429 + Retry-After) and hardened CSP / X-Frame-Options headers.
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#090A0F]/80 border border-white/10 p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#30D158]">
                            <KeyRound className="h-4 w-4" />
                            <span>2. OAuth 2.1 + SSO (server/auth.js)</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#86868B]">
                            RFC 9728/8414 discovery, stateless HMAC DCR, PKCE S256, Google & GitHub
                            OAuth 2.0 SSO, and rotating refresh tokens.
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#090A0F]/80 border border-white/10 p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#A5A3FF]">
                            <Cpu className="h-4 w-4" />
                            <span>3. Handoff Engine (handoff-core.js)</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#86868B]">
                            Builds strict conversation-only prompts, pins verbatim code artifacts,
                            merges multi-hop revisions, and enforces slot sanitization.
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#090A0F]/80 border border-white/10 p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#FF9F0A]">
                            <Database className="h-4 w-4" />
                            <span>4. Encrypted Vault (server/store.js)</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#86868B]">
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
  "service": "brainer-ai-plugin",
  "version": "2.1.0",
  "protocol": "mcp-streamable-http",
  "supportedProtocolVersions": ["2025-06-18", "2025-03-26", "2024-11-05"],
  "authRequired": true,
  "storage": { "backend": "redis", "persistent": true, "encryptedAtRest": true }
}`}
                      />
                    </motion.div>
                  )}

                  {activeDoc === 'tools' && (
                    <motion.div
                      key="tools"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={SPRING_PHYSICS}
                      className="space-y-5"
                    >
                      <div>
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                          MCP Tools Reference (5 Tools)
                        </h3>
                        <p className="mt-1.5 text-sm text-[#86868B]">
                          Select any tool below to inspect its invocation command, input schema, and JSON-RPC example.
                        </p>
                      </div>

                      {/* Tool Selector Pills */}
                      <div className="flex flex-wrap gap-2">
                        {MCP_TOOLS.map((tool) => (
                          <button
                            key={tool.name}
                            type="button"
                            onClick={() => setActiveToolName(tool.name)}
                            className={`rounded-full px-3.5 py-1.5 font-mono text-xs transition-all border ${
                              selectedTool.name === tool.name
                                ? 'bg-[#0A84FF] border-white/20 text-white shadow-[0_6px_18px_rgba(10,132,255,0.35)]'
                                : 'bg-white/[0.05] border-white/10 text-[#86868B] hover:text-white'
                            }`}
                          >
                            {tool.name}
                          </button>
                        ))}
                      </div>

                      {/* Selected Tool Details */}
                      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 sm:p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <code className="font-mono text-sm font-semibold text-[#F5F5F7]">
                                {selectedTool.name}
                              </code>
                              <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[10px] font-medium text-[#64D2FF]">
                                {selectedTool.badge}
                              </span>
                            </div>
                            <div className="mt-1 text-xs text-[#86868B]">
                              Natural trigger: <span className="text-[#F5F5F7]">{selectedTool.command}</span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[#E5E5EA]/90">
                          {selectedTool.description}
                        </p>

                        {selectedTool.params.length > 0 ? (
                          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#090A0F]/70">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] uppercase tracking-wider text-[#86868B]">
                                <tr>
                                  <th className="px-3.5 py-2.5">Parameter</th>
                                  <th className="px-3.5 py-2.5">Type</th>
                                  <th className="px-3.5 py-2.5">Description</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/[0.07]">
                                {selectedTool.params.map((p) => (
                                  <tr key={p.name}>
                                    <td className="px-3.5 py-2.5 font-mono text-[#64D2FF] whitespace-nowrap">
                                      {p.name}
                                      {p.required && (
                                        <span className="ml-1.5 text-[10px] text-[#FF6B57]">*</span>
                                      )}
                                    </td>
                                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#A5A3FF] whitespace-nowrap">
                                      {p.type}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-[#86868B]">{p.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="rounded-xl bg-[#090A0F]/70 border border-white/10 px-4 py-3 text-xs text-[#86868B]">
                            Takes no required parameters. Returns all active slots scoped to the authenticated vault.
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
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={SPRING_PHYSICS}
                      className="space-y-6"
                    >
                      <div>
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                          MCP Prompts & Native Resources
                        </h3>
                        <p className="mt-1.5 text-sm text-[#86868B]">
                          Beyond tool calls, SwitchConvo exposes slash prompts and directly attachable{' '}
                          <code className="text-[#64D2FF]">brainer://</code> resources for IDE and desktop MCP clients.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {[
                          { name: '/grab', arg: '[slot]', desc: 'Instructs the model to call grab_conversation with ONLY current-chat turns and artifacts.' },
                          { name: '/continue', arg: '[slot]', desc: 'Calls continue_conversation and resumes seamlessly without external memory.' },
                          { name: '/search', arg: '<query>', desc: 'Runs search_conversations across slots and summarizes matches.' }
                        ].map((prompt) => (
                          <div
                            key={prompt.name}
                            className="rounded-2xl bg-white/[0.04] border border-white/10 p-4"
                          >
                            <div className="font-mono text-sm font-semibold text-[#64D2FF]">
                              {prompt.name}{' '}
                              <span className="text-xs font-normal text-[#86868B]">{prompt.arg}</span>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-[#86868B]">
                              {prompt.desc}
                            </p>
                          </div>
                        ))}
                      </div>

                      <CodeBlock
                        title="Read a Grabbed Conversation as an MCP Resource"
                        language="json"
                        code={`// 1. Discover resources via resources/list or template brainer://slots/{slot}
{
  "jsonrpc": "2.0",
  "id": 34,
  "method": "resources/read",
  "params": {
    "uri": "brainer://slots/auth-flow"
  }
}`}
                      />
                    </motion.div>
                  )}

                  {activeDoc === 'security' && (
                    <motion.div
                      key="security"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={SPRING_PHYSICS}
                      className="space-y-5"
                    >
                      <div>
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                          OAuth 2.1, Discovery & Cryptographic Hardening
                        </h3>
                        <p className="mt-1.5 text-sm text-[#86868B]">
                          Every unauthenticated request to <code className="text-[#F5F5F7]">/mcp</code>{' '}
                          returns <code className="text-[#FF9F0A]">401 Unauthorized</code> with an RFC 9728{' '}
                          <code className="text-[#64D2FF]">WWW-Authenticate</code> header so MCP clients
                          bootstrap OAuth 2.1 automatically.
                        </p>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#090A0F]/75">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] uppercase tracking-wider text-[#86868B]">
                            <tr>
                              <th className="px-3.5 py-2.5">Method</th>
                              <th className="px-3.5 py-2.5">Endpoint</th>
                              <th className="px-3.5 py-2.5">Spec</th>
                              <th className="px-3.5 py-2.5">Role</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.07]">
                            {OAUTH_ENDPOINTS.map((ep) => (
                              <tr key={ep.path}>
                                <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#30D158] whitespace-nowrap">
                                  {ep.method}
                                </td>
                                <td className="px-3.5 py-2.5 font-mono text-[#64D2FF] whitespace-nowrap">
                                  {ep.path}
                                </td>
                                <td className="px-3.5 py-2.5 whitespace-nowrap">
                                  <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] text-[#E5E5EA]">
                                    {ep.spec}
                                  </span>
                                </td>
                                <td className="px-3.5 py-2.5 text-[#86868B]">{ep.desc}</td>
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
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={SPRING_PHYSICS}
                      className="space-y-5"
                    >
                      <div>
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                          Environment Variables & Local Development
                        </h3>
                        <p className="mt-1.5 text-sm text-[#86868B]">
                          Configure production variables in Vercel Dashboard or run locally with Node 18+.
                        </p>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#090A0F]/75">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] uppercase tracking-wider text-[#86868B]">
                            <tr>
                              <th className="px-3.5 py-2.5">Variable</th>
                              <th className="px-3.5 py-2.5">Default</th>
                              <th className="px-3.5 py-2.5">Purpose</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.07]">
                            {ENV_VARS.map((ev) => (
                              <tr key={ev.name}>
                                <td className="px-3.5 py-2.5 font-mono text-[#64D2FF] whitespace-nowrap">
                                  {ev.name}
                                  {ev.required && (
                                    <span className="ml-1.5 rounded bg-[#FF6B57]/20 px-1.5 py-0.5 text-[9px] text-[#FF6B57]">
                                      REQ
                                    </span>
                                  )}
                                </td>
                                <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#86868B] whitespace-nowrap">
                                  {ev.defaultVal}
                                </td>
                                <td className="px-3.5 py-2.5 text-[#86868B]">{ev.purpose}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <CodeBlock
                        title="Run Locally & Execute Protocol + OAuth Test Suite"
                        language="powershell"
                        code={`# Run full unit & integration test suite (MCP, OAuth 2.1, AES-256-GCM, Redis)
npm test

# Start the local MCP + web server on http://localhost:3847
npm start

# Start Vite dev server with live HMR & API proxy
npm run dev`}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  );
}
