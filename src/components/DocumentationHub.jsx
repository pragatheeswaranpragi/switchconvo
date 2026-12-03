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
      {/* Subtle Sequoia indigo & sky daylight ambient light */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-20 -z-10 flex justify-center">
        <div className="h-[340px] w-[520px] rounded-full bg-[#5856D6]/[0.09] blur-[140px]" />
        <div className="h-[300px] w-[420px] rounded-full bg-[#007AFF]/[0.08] blur-[140px] -ml-16" />
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
          className="mb-10 max-w-2xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5856D6]/10 border border-[#5856D6]/25 px-3 py-1 text-xs font-medium text-[#5856D6]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Engineering Documentation · v{APP_VERSION}</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Complete protocol & API reference.
          </h2>
          <p className="mt-3 text-base text-[#6E6E73]">
            Inspect the Streamable HTTP MCP engine, tool JSON schemas, OAuth 2.1 endpoints, and
            zero-dependency storage internals.
          </p>
        </motion.div>

        {/* macOS Light Sidebar + Content Pane Documentation Window */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={SPRING_PHYSICS}
        >
          <SpotlightCard hoverLift={false} className="overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Frosted macOS Light Sidebar */}
              <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-black/[0.07] bg-black/[0.025] p-4 sm:p-5">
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
                          isActive
                            ? 'text-[#0066CC]'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.035]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="docs-sidebar-active"
                            transition={SPRING_PHYSICS}
                            className="absolute inset-0 rounded-2xl bg-white border border-black/[0.07] shadow-[0_3px_10px_rgba(15,23,42,0.06)]"
                          />
                        )}
                        <Icon className={`relative z-10 h-4 w-4 ${isActive ? 'text-[#007AFF]' : ''}`} />
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* Quick Specs Box */}
                <div className="mt-6 hidden lg:block rounded-2xl bg-white/80 border border-black/[0.07] p-3.5 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between text-[#6E6E73]">
                    <span>Protocol</span>
                    <span className="font-mono font-medium text-[#1D1D1F]">{PROTOCOL_VERSION}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#6E6E73]">
                    <span>Runtime Deps</span>
                    <span className="font-mono font-medium text-[#1E7E34]">0 (Node Crypto)</span>
                  </div>
                  <div className="flex items-center justify-between text-[#6E6E73]">
                    <span>Cipher</span>
                    <span className="font-mono font-medium text-[#0066CC]">AES-256-GCM</span>
                  </div>
                  <div className="flex items-center justify-between text-[#6E6E73]">
                    <span>Slot Quota</span>
                    <span className="font-mono font-medium text-[#1D1D1F]">50 / user</span>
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
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                          System Architecture & Streamable HTTP MCP
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#6E6E73]">
                          SwitchConvo implements the{' '}
                          <code className="font-medium text-[#1D1D1F]">2025-06-18</code> Streamable
                          HTTP MCP transport on{' '}
                          <code className="font-medium text-[#0066CC]">/mcp</code>, supporting
                          JSON-RPC 2.0 <code className="font-medium text-[#1D1D1F]">POST</code>,
                          batch requests,{' '}
                          <code className="font-medium text-[#1D1D1F]">Mcp-Session-Id</code>{' '}
                          tracking, SSE <code className="font-medium text-[#1D1D1F]">GET</code>{' '}
                          streams, and <code className="font-medium text-[#1D1D1F]">DELETE</code>{' '}
                          session teardown.
                        </p>
                      </div>

                      {/* Clean Visual Architecture Flow */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-[#FBFBFD] border border-black/[0.07] p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#0066CC]">
                            <Server className="h-4 w-4" />
                            <span>1. Serverless Edge (api/index.js)</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73]">
                            Vercel serverless handler & Node HTTP server with sliding-window rate
                            limiting (429 + Retry-After) and hardened CSP / X-Frame-Options headers.
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#FBFBFD] border border-black/[0.07] p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#1E7E34]">
                            <KeyRound className="h-4 w-4" />
                            <span>2. OAuth 2.1 + SSO (server/auth.js)</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73]">
                            RFC 9728/8414 discovery, stateless HMAC DCR, PKCE S256, Google & GitHub
                            OAuth 2.0 SSO, and rotating refresh tokens.
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#FBFBFD] border border-black/[0.07] p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#5856D6]">
                            <Cpu className="h-4 w-4" />
                            <span>3. Handoff Engine (handoff-core.js)</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73]">
                            Builds strict conversation-only prompts, pins verbatim code artifacts,
                            merges multi-hop revisions, and enforces slot sanitization.
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#FBFBFD] border border-black/[0.07] p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#C2410C]">
                            <Database className="h-4 w-4" />
                            <span>4. Encrypted Vault (server/store.js)</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73]">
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
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                          MCP Tools Reference (5 Tools)
                        </h3>
                        <p className="mt-1.5 text-sm text-[#6E6E73]">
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
                                ? 'bg-[#007AFF] border-white/25 text-white shadow-[0_6px_16px_rgba(0,122,255,0.28)]'
                                : 'bg-black/[0.04] border-black/[0.07] text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {tool.name}
                          </button>
                        ))}
                      </div>

                      {/* Selected Tool Details */}
                      <div className="rounded-2xl bg-black/[0.025] border border-black/[0.07] p-4 sm:p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <code className="font-mono text-sm font-semibold text-[#1D1D1F]">
                                {selectedTool.name}
                              </code>
                              <span className="rounded-full bg-[#007AFF]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#0066CC]">
                                {selectedTool.badge}
                              </span>
                            </div>
                            <div className="mt-1 text-xs text-[#6E6E73]">
                              Natural trigger:{' '}
                              <span className="font-medium text-[#1D1D1F]">
                                {selectedTool.command}
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[#1D1D1F]/85">
                          {selectedTool.description}
                        </p>

                        {selectedTool.params.length > 0 ? (
                          <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-black/[0.07] bg-black/[0.025] text-[11px] uppercase tracking-wider text-[#6E6E73]">
                                <tr>
                                  <th className="px-3.5 py-2.5">Parameter</th>
                                  <th className="px-3.5 py-2.5">Type</th>
                                  <th className="px-3.5 py-2.5">Description</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-black/[0.06]">
                                {selectedTool.params.map((p) => (
                                  <tr key={p.name}>
                                    <td className="px-3.5 py-2.5 font-mono font-medium text-[#0066CC] whitespace-nowrap">
                                      {p.name}
                                      {p.required && (
                                        <span className="ml-1.5 text-[10px] text-[#D92D20]">*</span>
                                      )}
                                    </td>
                                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#5856D6] whitespace-nowrap">
                                      {p.type}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-[#6E6E73]">{p.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="rounded-xl bg-white border border-black/[0.07] px-4 py-3 text-xs text-[#6E6E73]">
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
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                          MCP Prompts & Native Resources
                        </h3>
                        <p className="mt-1.5 text-sm text-[#6E6E73]">
                          Beyond tool calls, SwitchConvo exposes slash prompts and directly attachable{' '}
                          <code className="font-medium text-[#0066CC]">brainer://</code> resources
                          for IDE and desktop MCP clients.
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
                            className="rounded-2xl bg-[#FBFBFD] border border-black/[0.07] p-4"
                          >
                            <div className="font-mono text-sm font-semibold text-[#0066CC]">
                              {prompt.name}{' '}
                              <span className="text-xs font-normal text-[#6E6E73]">{prompt.arg}</span>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-[#6E6E73]">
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
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                          OAuth 2.1, Discovery & Cryptographic Hardening
                        </h3>
                        <p className="mt-1.5 text-sm text-[#6E6E73]">
                          Every unauthenticated request to{' '}
                          <code className="font-medium text-[#1D1D1F]">/mcp</code> returns{' '}
                          <code className="font-medium text-[#C2410C]">401 Unauthorized</code> with
                          an RFC 9728{' '}
                          <code className="font-medium text-[#0066CC]">WWW-Authenticate</code> header
                          so MCP clients bootstrap OAuth 2.1 automatically.
                        </p>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-black/[0.08] bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-black/[0.07] bg-black/[0.025] text-[11px] uppercase tracking-wider text-[#6E6E73]">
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
                                <td className="px-3.5 py-2.5 font-mono text-[11px] font-medium text-[#1E7E34] whitespace-nowrap">
                                  {ep.method}
                                </td>
                                <td className="px-3.5 py-2.5 font-mono font-medium text-[#0066CC] whitespace-nowrap">
                                  {ep.path}
                                </td>
                                <td className="px-3.5 py-2.5 whitespace-nowrap">
                                  <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium text-[#1D1D1F]">
                                    {ep.spec}
                                  </span>
                                </td>
                                <td className="px-3.5 py-2.5 text-[#6E6E73]">{ep.desc}</td>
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
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                          Environment Variables & Local Development
                        </h3>
                        <p className="mt-1.5 text-sm text-[#6E6E73]">
                          Configure production variables in Vercel Dashboard or run locally with Node 18+.
                        </p>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-black/[0.08] bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-black/[0.07] bg-black/[0.025] text-[11px] uppercase tracking-wider text-[#6E6E73]">
                            <tr>
                              <th className="px-3.5 py-2.5">Variable</th>
                              <th className="px-3.5 py-2.5">Default</th>
                              <th className="px-3.5 py-2.5">Purpose</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black/[0.06]">
                            {ENV_VARS.map((ev) => (
                              <tr key={ev.name}>
                                <td className="px-3.5 py-2.5 font-mono font-medium text-[#0066CC] whitespace-nowrap">
                                  {ev.name}
                                  {ev.required && (
                                    <span className="ml-1.5 rounded bg-[#FF3B30]/12 px-1.5 py-0.5 text-[9px] font-semibold text-[#D92D20]">
                                      REQ
                                    </span>
                                  )}
                                </td>
                                <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#6E6E73] whitespace-nowrap">
                                  {ev.defaultVal}
                                </td>
                                <td className="px-3.5 py-2.5 text-[#6E6E73]">{ev.purpose}</td>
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
