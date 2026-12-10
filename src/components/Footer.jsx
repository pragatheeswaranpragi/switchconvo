import React from 'react';
import { ExternalLink } from 'lucide-react';
import GridContainer from './GridContainer';
import { BASE_URL, ENDPOINT_URL } from '../data/switchconvoData';

export default function Footer({ onNavigate }) {
  return (
    <footer className="border-t border-black/[0.08] bg-white py-14">
      <GridContainer>
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-1 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-2 text-left"
            >
              <img
                src="/switchconvo-logo.jpg"
                alt="SwitchConvo"
                className="h-7 w-7 rounded-lg object-cover shadow-sm"
              />
              <span className="text-sm font-semibold tracking-[-0.02em] text-[#111111]">
                SwitchConvo
              </span>
            </button>
            <p className="text-xs leading-relaxed text-[#52525B]">
              Remote MCP server for continuing conversations across IDEs, CLI tools, web apps, and
              AI chats.
            </p>
            <div className="text-[11px] font-mono text-[#71717A]">
              Streamable HTTP · OAuth 2.1
            </div>
            <div className="text-xs text-[#52525B]">
              MCP by <span className="font-medium text-[#111111]">Pragatheeswaran Kasinathan</span>
            </div>
          </div>

          {/* Product */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#111111]">Overview</h4>
            <ul className="space-y-2 text-xs text-[#52525B]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/', 'how-it-works')}
                  className="hover:text-[#111111] transition-colors"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/', 'token-performance')}
                  className="hover:text-[#111111] transition-colors"
                >
                  Context Efficiency
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/', 'architecture')}
                  className="hover:text-[#111111] transition-colors"
                >
                  Setup &amp; Stack
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/', 'why-this')}
                  className="hover:text-[#111111] transition-colors"
                >
                  What It Solves
                </button>
              </li>
            </ul>
          </div>

          {/* Docs */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#111111]">Documentation</h4>
            <ul className="space-y-2 text-xs text-[#52525B]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs', 'install')}
                  className="hover:text-[#111111] transition-colors"
                >
                  Installation Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs', 'auth-flow')}
                  className="hover:text-[#111111] transition-colors"
                >
                  Authentication Flow
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs', 'workflow-guide')}
                  className="hover:text-[#111111] transition-colors"
                >
                  Daily Commands
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs', 'docs')}
                  className="hover:text-[#111111] transition-colors"
                >
                  API Reference
                </button>
              </li>
            </ul>
          </div>

          {/* Live Endpoints */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#111111]">Endpoints</h4>
            <ul className="space-y-2 text-xs text-[#52525B]">
              <li>
                <a
                  href={`${BASE_URL}/api/health`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors"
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
                  className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors"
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
                  className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors"
                >
                  <span>RFC 8414 Auth Server</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-black/[0.08] pt-6 text-xs text-[#52525B] sm:flex-row sm:items-center sm:justify-between">
          <div>
            © {new Date().getFullYear()} SwitchConvo · Developed by{' '}
            <span className="font-medium text-[#111111]">Pragatheeswaran Kasinathan</span>.
          </div>
          <div className="font-mono text-[11px] text-[#71717A] truncate">{ENDPOINT_URL}</div>
        </div>
      </GridContainer>
    </footer>
  );
}
