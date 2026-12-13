import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Command,
  GitBranch,
  HelpCircle,
  Link2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench
} from 'lucide-react';
import GridContainer from '../components/GridContainer';
import UserManual from '../components/docs/UserManual';
import InstallationGuide from '../components/InstallationGuide';
import AuthFlowGuide from '../components/docs/AuthFlowGuide';
import UserWorkflowGuide from '../components/docs/UserWorkflowGuide';
import ProjectHandoffGuide from '../components/docs/ProjectHandoffGuide';
import DocumentationHub from '../components/DocumentationHub';
import CopyButton from '../components/CopyButton';
import { ENDPOINT_URL } from '../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];

const QUICK_JUMPS = [
  { id: 'user-manual', label: '1. User Manual', icon: BookMarked },
  { id: 'install', label: '2. Installation', icon: Wrench },
  { id: 'auth-flow', label: '3. Auth Flow', icon: ShieldCheck },
  { id: 'workflow-guide', label: '4. Daily Commands', icon: Command },
  { id: 'project-handoff', label: '5. Project & Team Handoff', icon: GitBranch },
  { id: 'troubleshooting', label: '6. Troubleshooting', icon: HelpCircle },
  { id: 'docs', label: '7. API Reference', icon: BookOpen }
];

const QUICKSTART_STEPS = [
  {
    num: '01',
    icon: Link2,
    title: 'Copy the MCP URL',
    desc: 'One Streamable HTTP endpoint works for every supported IDE, CLI, web app, and AI chat.'
  },
  {
    num: '02',
    icon: UserCheck,
    title: 'Sign in with the same email',
    desc: 'Authorize via Google or GitHub OAuth 2.1. Your verified email unlocks your private encrypted vault.'
  },
  {
    num: '03',
    icon: Sparkles,
    title: 'Grab & continue anywhere',
    desc: 'Say "switchconvo grab" in one tool and "switchconvo continue" in another—no copy-pasting.'
  }
];

export default function DocsPage({ health, onNavigate }) {
  const [activeSection, setActiveSection] = useState('user-manual');
  const isHealthy = health?.ok !== false;

  useEffect(() => {
    const sections = QUICK_JUMPS.map((item) => document.getElementById(item.id)).filter(Boolean);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-18% 0px -60% 0px', threshold: [0.1, 0.25, 0.5] }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="relative">
      {/* Architectural Docs Header */}
      <section className="relative overflow-hidden border-b border-black/[0.08] bg-arch-grid pt-10 pb-12 sm:pt-14 sm:pb-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAFAF9]/40 via-[#FAFAF9]/85 to-[#FAFAF9]"
        />

        <GridContainer className="relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="space-y-8"
          >
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.10] bg-white hover:border-black/[0.2] px-3.5 py-1.5 text-xs font-medium text-[#111111] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Back to Overview</span>
              </button>

              <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 font-mono text-[11px] text-[#52525B] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <span className="h-2 w-2 rounded-full bg-[#059669]" />
                <span className="text-[#111111] font-medium">
                  {isHealthy ? 'MCP Server Online' : 'SwitchConvo MCP'}
                </span>
                <span className="text-black/20">·</span>
                <span>Streamable HTTP · OAuth 2.1</span>
              </div>
            </div>

            {/* Title + Primary Endpoint Copy Box */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:items-end">
              <div className="lg:col-span-7 space-y-3">
                <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] text-[#111111] leading-[1.08]">
                  Setup, Auth Flow &amp; Docs
                </h1>
                <p className="text-base sm:text-lg text-[#52525B] leading-relaxed">
                  Connect SwitchConvo in under 2 minutes. Pick your AI chat, IDE, or CLI below for
                  exact step-by-step instructions, file paths, and copyable configs.
                </p>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-black/[0.10] bg-white p-4 shadow-[0_8px_24px_rgba(17,17,17,0.05)] space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono font-semibold uppercase tracking-wider text-[#2563EB]">
                      Production MCP Endpoint
                    </span>
                    <span className="text-[#71717A]">No API key needed</span>
                  </div>
                  <div className="flex items-center justify-between gap-2.5 rounded-xl border border-black/[0.08] bg-[#FAFAF9] px-3 py-2">
                    <code className="truncate font-mono text-xs font-medium text-[#111111]">
                      {ENDPOINT_URL}
                    </code>
                    <CopyButton
                      text={ENDPOINT_URL}
                      label="Copy URL"
                      copiedLabel="Copied"
                      className="py-1 px-2.5 text-[11px] shrink-0"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 60-Second Quickstart Mental Model */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
              {QUICKSTART_STEPS.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="relative rounded-2xl border border-black/[0.08] bg-white/95 p-4 flex items-start gap-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111111] font-mono text-xs font-semibold text-white">
                      {step.num}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                        <h2 className="text-sm font-semibold text-[#111111]">{step.title}</h2>
                      </div>
                      <p className="text-xs leading-relaxed text-[#52525B]">{step.desc}</p>
                    </div>
                    {idx < QUICKSTART_STEPS.length - 1 && (
                      <ArrowRight className="hidden md:block absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 h-4 w-4 rounded-full bg-[#FAFAF9] text-[#A1A1AA]" />
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        </GridContainer>
      </section>

      {/* Sticky Section Navigation Bar */}
      <div className="sticky top-16 z-30 border-b border-black/[0.08] bg-[#FAFAF9]/95 backdrop-blur-md">
        <GridContainer>
          <div className="flex items-center justify-between gap-4 py-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_JUMPS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#111111] text-white'
                        : 'text-[#52525B] hover:bg-black/[0.05] hover:text-[#111111]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${isActive ? 'text-[#60A5FA]' : 'text-[#71717A]'}`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden xl:flex items-center gap-2 shrink-0">
              <code className="font-mono text-[11px] text-[#71717A]">{ENDPOINT_URL}</code>
              <CopyButton
                text={ENDPOINT_URL}
                label="Copy"
                copiedLabel="Copied"
                className="py-1 px-2.5 text-[11px]"
              />
            </div>
          </div>
        </GridContainer>
      </div>

      {/* 1. Plain-English User Manual */}
      <UserManual />

      {/* 2. Installation Guide */}
      <InstallationGuide health={health} />

      {/* 2. Authentication Flow */}
      <AuthFlowGuide />

      {/* 3. Daily Commands, Playbooks & Troubleshooting */}
      <UserWorkflowGuide />

      {/* 4. IDE & CLI Project Handoff (Mode A, Mode B & Team Share) */}
      <ProjectHandoffGuide />

      {/* 5. Technical & API Reference */}
      <DocumentationHub />
    </div>
  );
}
