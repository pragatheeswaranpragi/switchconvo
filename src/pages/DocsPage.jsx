import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, BookOpen, Command, ShieldCheck, Wrench } from 'lucide-react';
import GridContainer from '../components/GridContainer';
import InstallationGuide from '../components/InstallationGuide';
import AuthFlowGuide from '../components/docs/AuthFlowGuide';
import UserWorkflowGuide from '../components/docs/UserWorkflowGuide';
import DocumentationHub from '../components/DocumentationHub';
import CopyButton from '../components/CopyButton';
import { ENDPOINT_URL } from '../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];

const QUICK_JUMPS = [
  { id: 'install', label: '1. Installation', icon: Wrench },
  { id: 'auth-flow', label: '2. Auth Flow', icon: ShieldCheck },
  { id: 'workflow-guide', label: '3. Daily Commands', icon: Command },
  { id: 'docs', label: '4. API Reference', icon: BookOpen }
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
      {/* Architectural Docs Header */}
      <section className="relative overflow-hidden border-b border-black/[0.08] bg-arch-grid pt-12 pb-12 sm:pt-16 sm:pb-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAFAF9]/40 via-[#FAFAF9]/85 to-[#FAFAF9]"
        />

        <GridContainer className="relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.10] bg-white hover:border-black/[0.2] px-3.5 py-1.5 text-xs font-medium text-[#111111] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Back to Overview</span>
              </button>

              <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3 py-1 font-mono text-[11px] text-[#52525B]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                <span>Streamable HTTP MCP · OAuth 2.1</span>
              </div>
            </div>

            <div className="max-w-3xl space-y-3">
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] text-[#111111] leading-[1.08]">
                Setup, Auth Flow &amp; Docs
              </h1>
              <p className="text-base sm:text-lg text-[#52525B] leading-relaxed">
                Step-by-step instructions to connect SwitchConvo across your IDEs, CLI tools, web
                apps, and AI chats—plus how sign-in, daily commands, and MCP tools work.
              </p>
            </div>

            {/* Quick-Jump Bar + Endpoint Copy */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between pt-2">
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_JUMPS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white hover:border-black/[0.2] px-3.5 py-2 text-xs font-medium text-[#111111] transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                    >
                      <Icon className="h-3.5 w-3.5 text-[#2563EB]" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center justify-between gap-2.5 rounded-xl border border-black/[0.08] bg-white px-3.5 py-2 max-w-full shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <code className="truncate font-mono text-xs text-[#111111]">{ENDPOINT_URL}</code>
                <CopyButton
                  text={ENDPOINT_URL}
                  label="Copy"
                  copiedLabel="Copied"
                  className="py-1 px-2.5 text-[11px] shrink-0"
                />
              </div>
            </div>
          </motion.div>
        </GridContainer>
      </section>

      {/* 1. Installation Guide */}
      <InstallationGuide health={health} />

      {/* 2. Authentication Flow */}
      <AuthFlowGuide />

      {/* 3. Daily Commands & Workflows */}
      <UserWorkflowGuide />

      {/* 4. Technical & API Reference */}
      <DocumentationHub />
    </div>
  );
}
