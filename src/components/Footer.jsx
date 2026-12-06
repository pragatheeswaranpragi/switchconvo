import React from 'react';
import { ArrowLeftRight, ExternalLink } from 'lucide-react';
import GridContainer from './GridContainer';
import { APP_VERSION, BASE_URL, ENDPOINT_URL, PROTOCOL_VERSION } from '../data/switchconvoData';

export default function Footer({ onNavigate }) {
  return (
    <footer className="border-t border-black/[0.07] bg-white py-14">
      <GridContainer>
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-1 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-2 text-left"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1D1D1F] text-white">
                <ArrowLeftRight className="h-3 w-3" strokeWidth={2.2} />
              </div>
              <span className="text-sm font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                SwitchConvo
              </span>
            </button>
            <p className="text-xs leading-relaxed text-[#6E6E73]">
              Zero-dependency Remote MCP built for Claude Code, Antigravity &amp; OpenCode — plus
              Cursor, Claude, Gemini &amp; ChatGPT.
            </p>
            <div className="text-[11px] font-mono text-[#86868B]">
              v{APP_VERSION} · MCP {PROTOCOL_VERSION}
            </div>
          </div>

          {/* Product */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#1D1D1F]">Product</h4>
            <ul className="space-y-2 text-xs text-[#6E6E73]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/', 'token-performance')}
                  className="hover:text-[#1D1D1F] transition-colors"
                >
                  Token Savings
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/', 'how-it-works')}
                  className="hover:text-[#1D1D1F] transition-colors"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/', 'architecture')}
                  className="hover:text-[#1D1D1F] transition-colors"
                >
                  Architecture
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/', 'why-this')}
                  className="hover:text-[#1D1D1F] transition-colors"
                >
                  Compare
                </button>
              </li>
            </ul>
          </div>

          {/* Docs */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#1D1D1F]">Docs &amp; Setup</h4>
            <ul className="space-y-2 text-xs text-[#6E6E73]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs', 'install')}
                  className="hover:text-[#1D1D1F] transition-colors"
                >
                  Installation Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs', 'workflow-guide')}
                  className="hover:text-[#1D1D1F] transition-colors"
                >
                  User Workflows
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs', 'docs')}
                  className="hover:text-[#1D1D1F] transition-colors"
                >
                  MCP Tools &amp; OAuth
                </button>
              </li>
            </ul>
          </div>

          {/* Live Endpoints */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#1D1D1F]">Endpoints</h4>
            <ul className="space-y-2 text-xs text-[#6E6E73]">
              <li>
                <a
                  href={`${BASE_URL}/api/health`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#007AFF] transition-colors"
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
                  className="inline-flex items-center gap-1 hover:text-[#007AFF] transition-colors"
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
                  className="inline-flex items-center gap-1 hover:text-[#007AFF] transition-colors"
                >
                  <span>RFC 8414 Auth Server</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-black/[0.07] pt-6 text-xs text-[#6E6E73] sm:flex-row sm:items-center sm:justify-between">
          <div>
            © {new Date().getFullYear()} SwitchConvo. Built for Claude Code, Antigravity &amp;
            OpenCode.
          </div>
          <div className="font-mono text-[11px] text-[#86868B] truncate">{ENDPOINT_URL}</div>
        </div>
      </GridContainer>
    </footer>
  );
}
