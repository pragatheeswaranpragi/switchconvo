import React from 'react';
import { ArrowLeftRight, ExternalLink } from 'lucide-react';
import { APP_VERSION, BASE_URL, ENDPOINT_URL, PROTOCOL_VERSION } from '../data/switchconvoData';

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#0A0B0F]/80 pt-14 pb-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-1 space-y-3">
            <a href="#overview" className="inline-flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#0A84FF] via-[#5E5CE6] to-[#30D158]/80">
                <ArrowLeftRight className="h-3.5 w-3.5 text-white" strokeWidth={2.2} />
              </div>
              <span className="text-sm font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                SwitchConvo
              </span>
            </a>
            <p className="text-xs leading-relaxed text-[#86868B]">
              Zero-dependency Streamable HTTP MCP server for encrypted, conversation-only handoff
              across AI platforms.
            </p>
            <div className="text-[11px] font-mono text-[#86868B]/80">
              Brainer Engine v{APP_VERSION} · MCP {PROTOCOL_VERSION}
            </div>
          </div>

          {/* Product */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#F5F5F7]">Product</h4>
            <ul className="space-y-2 text-xs text-[#86868B]">
              <li>
                <a href="#overview" className="hover:text-[#F5F5F7] transition-colors">
                  Overview
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#F5F5F7] transition-colors">
                  Control Center Features
                </a>
              </li>
              <li>
                <a href="#showcase" className="hover:text-[#F5F5F7] transition-colors">
                  Workflow & Lineage
                </a>
              </li>
            </ul>
          </div>

          {/* Guides & Docs */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#F5F5F7]">Resources</h4>
            <ul className="space-y-2 text-xs text-[#86868B]">
              <li>
                <a href="#install" className="hover:text-[#F5F5F7] transition-colors">
                  Installation Guide
                </a>
              </li>
              <li>
                <a href="#docs" className="hover:text-[#F5F5F7] transition-colors">
                  MCP Tools & Schema
                </a>
              </li>
              <li>
                <a href="#docs" className="hover:text-[#F5F5F7] transition-colors">
                  OAuth 2.1 Security Spec
                </a>
              </li>
            </ul>
          </div>

          {/* Live Endpoints */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#F5F5F7]">Live Endpoints</h4>
            <ul className="space-y-2 text-xs text-[#86868B]">
              <li>
                <a
                  href={`${BASE_URL}/api/health`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#64D2FF] transition-colors"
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
                  className="inline-flex items-center gap-1 hover:text-[#64D2FF] transition-colors"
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
                  className="inline-flex items-center gap-1 hover:text-[#64D2FF] transition-colors"
                >
                  <span>RFC 8414 Auth Server</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-[#86868B] sm:flex-row sm:items-center sm:justify-between">
          <div>© {new Date().getFullYear()} SwitchConvo. Built for Claude, Gemini, ChatGPT, Cursor & Antigravity.</div>
          <div className="font-mono text-[11px] text-[#86868B]/90 truncate">{ENDPOINT_URL}</div>
        </div>
      </div>
    </footer>
  );
}
