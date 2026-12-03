import React from 'react';
import { ArrowLeftRight, ExternalLink } from 'lucide-react';
import { APP_VERSION, BASE_URL, ENDPOINT_URL, PROTOCOL_VERSION } from '../data/switchconvoData';

export default function Footer() {
  return (
    <footer className="border-t border-black/[0.08] bg-white/65 backdrop-blur-xl pt-14 pb-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-1 space-y-3">
            <a href="#overview" className="inline-flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#007AFF] via-[#5856D6] to-[#34C759]">
                <ArrowLeftRight className="h-3.5 w-3.5 text-white" strokeWidth={2.2} />
              </div>
              <span className="text-sm font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                SwitchConvo
              </span>
            </a>
            <p className="text-xs leading-relaxed text-[#6E6E73]">
              Zero-dependency Streamable HTTP MCP server for encrypted, conversation-only handoff
              across AI platforms.
            </p>
            <div className="text-[11px] font-mono text-[#86868B]">
              Brainer Engine v{APP_VERSION} · MCP {PROTOCOL_VERSION}
            </div>
          </div>

          {/* Product */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#1D1D1F]">Product</h4>
            <ul className="space-y-2 text-xs text-[#6E6E73]">
              <li>
                <a href="#overview" className="hover:text-[#1D1D1F] transition-colors">
                  Overview
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#1D1D1F] transition-colors">
                  Control Center Features
                </a>
              </li>
              <li>
                <a href="#showcase" className="hover:text-[#1D1D1F] transition-colors">
                  Workflow & Lineage
                </a>
              </li>
            </ul>
          </div>

          {/* Guides & Docs */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#1D1D1F]">Resources</h4>
            <ul className="space-y-2 text-xs text-[#6E6E73]">
              <li>
                <a href="#install" className="hover:text-[#1D1D1F] transition-colors">
                  Installation Guide
                </a>
              </li>
              <li>
                <a href="#docs" className="hover:text-[#1D1D1F] transition-colors">
                  MCP Tools & Schema
                </a>
              </li>
              <li>
                <a href="#docs" className="hover:text-[#1D1D1F] transition-colors">
                  OAuth 2.1 Security Spec
                </a>
              </li>
            </ul>
          </div>

          {/* Live Endpoints */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#1D1D1F]">Live Endpoints</h4>
            <ul className="space-y-2 text-xs text-[#6E6E73]">
              <li>
                <a
                  href={`${BASE_URL}/api/health`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#0066CC] transition-colors"
                >
                  <span>/api/health</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </li>
              <li>
                <a
                  href={`${BASE_URL}/.well-known/oauth-protected-resource`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#0066CC] transition-colors"
                >
                  <span>RFC 9728 Metadata</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </li>
              <li>
                <a
                  href={`${BASE_URL}/.well-known/oauth-authorization-server`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#0066CC] transition-colors"
                >
                  <span>RFC 8414 Auth Server</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-black/[0.07] pt-6 text-xs text-[#6E6E73] sm:flex-row sm:items-center sm:justify-between">
          <div>© {new Date().getFullYear()} SwitchConvo. Built for Claude, Gemini, ChatGPT, Cursor & Antigravity.</div>
          <div className="font-mono text-[11px] text-[#86868B] truncate">{ENDPOINT_URL}</div>
        </div>
      </div>
    </footer>
  );
}
