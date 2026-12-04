import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, BookOpen, Command, ShieldCheck, Wrench } from 'lucide-react';
import InstallationGuide from '../components/InstallationGuide';
import UserWorkflowGuide from '../components/docs/UserWorkflowGuide';
import DocumentationHub from '../components/DocumentationHub';
import CopyButton from '../components/CopyButton';
import { APP_VERSION, ENDPOINT_URL, PROTOCOL_VERSION, SPRING_PHYSICS } from '../data/switchconvoData';

const QUICK_JUMPS = [
  { id: 'install', label: 'Installation Guide', icon: Wrench },
  { id: 'workflow-guide', label: 'How Users Work', icon: Command },
  { id: 'docs', label: 'Protocol & API Reference', icon: BookOpen }
];

export default function DocsPage({ health, onNavigate }) {
  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="relative">
      {/* Docs Page Header */}
      <section className="relative pt-12 pb-10 sm:pt-16 sm:pb-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-20 -z-10 overflow-hidden">
          <div className="mx-auto relative h-[380px] max-w-5xl">
            <div className="absolute left-1/2 top-0 h-[280px] w-[560px] -translate-x-1/2 rounded-full bg-[#007AFF]/[0.11] blur-[120px]" />
            <div className="absolute right-[10%] top-10 h-[220px] w-[320px] rounded-full bg-[#5856D6]/[0.10] blur-[110px]" />
          </div>
        </div>

        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className="space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/80 hover:bg-white border border-black/[0.08] px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] shadow-[0_4px_12px_rgba(15,23,42,0.05)] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#007AFF]" />
                <span>Back to Product Overview</span>
              </button>

              <div className="inline-flex items-center gap-2 rounded-full bg-white/80 border border-black/[0.08] px-3 py-1 text-[11px] font-mono text-[#6E6E73]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#248A3D]" />
                <span>v{APP_VERSION} · MCP {PROTOCOL_VERSION}</span>
              </div>
            </div>

            <div className="max-w-3xl">
              <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#1D1D1F] sm:text-5xl sm:leading-[1.08]">
                Installation, User Workflows &{' '}
                <span className="bg-gradient-to-r from-[#007AFF] via-[#5856D6] to-[#0071A4] bg-clip-text text-transparent">
                  Technical Docs
                </span>
              </h1>
              <p className="mt-4 text-base text-[#6E6E73] sm:text-lg">
                Everything you need to connect Claude, Gemini, ChatGPT, Cursor, or Antigravity,
                master daily handoff commands, or self-host your own encrypted MCP server.
              </p>
            </div>

            {/* Quick-Jump Bar + Endpoint Capsule */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_JUMPS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/85 hover:bg-white border border-black/[0.08] border-t-white px-4 py-2 text-xs font-medium text-[#1D1D1F] shadow-[0_4px_14px_rgba(15,23,42,0.05)] transition-all hover:-translate-y-0.5"
                    >
                      <Icon className="h-3.5 w-3.5 text-[#007AFF]" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-2 rounded-full bg-white/80 border border-black/[0.08] px-3 py-1.5 shadow-[0_4px_14px_rgba(15,23,42,0.04)] max-w-full">
                <code className="truncate font-mono text-xs font-medium text-[#0066CC] pl-1">
                  {ENDPOINT_URL}
                </code>
                <CopyButton text={ENDPOINT_URL} label="Copy" copiedLabel="Copied" className="py-1 px-2.5 text-[11px]" />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 1. Installation Guide */}
      <InstallationGuide health={health} />

      {/* 2. How Users Work (Playbooks, Cheat Sheet & FAQs) */}
      <UserWorkflowGuide />

      {/* 3. Engineering & Protocol Reference */}
      <DocumentationHub />
    </div>
  );
}
