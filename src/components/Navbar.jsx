import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Check, Copy, Menu, X } from 'lucide-react';
import GridContainer from './GridContainer';
import { ENDPOINT_URL } from '../data/switchconvoData';

const SPRING = { type: 'spring', stiffness: 400, damping: 34 };

const PAGE_TABS = [
  { id: 'landing', path: '/', label: 'Overview' },
  { id: 'docs', path: '/docs', label: 'Docs' }
];

const SECTION_LINKS = {
  landing: [
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'token-performance', label: 'Context' },
    { id: 'architecture', label: 'Setup & Stack' },
    { id: 'why-this', label: 'What It Solves' }
  ],
  docs: [
    { id: 'install', label: 'Install' },
    { id: 'auth-flow', label: 'Auth Flow' },
    { id: 'workflow-guide', label: 'Commands' },
    { id: 'docs', label: 'Reference' }
  ]
};

export default function Navbar({ currentPage, onNavigate }) {
  const [activeSection, setActiveSection] = useState(null);
  const [copied, setCopied] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const subLinks = SECTION_LINKS[currentPage] || SECTION_LINKS.landing;

  useEffect(() => {
    setActiveSection(null);
    const sections = subLinks.map((item) => document.getElementById(item.id)).filter(Boolean);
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
      { rootMargin: '-22% 0px -58% 0px', threshold: [0.1, 0.3, 0.6] }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [currentPage]);

  const handleCopyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText(ENDPOINT_URL);
    } catch {
      // ignore fallback
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSectionClick = (sectionId) => {
    setMobileOpen(false);
    const targetPath = currentPage === 'docs' ? '/docs' : '/';
    onNavigate(targetPath, sectionId);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-black/[0.08] bg-[#FAFAF9]/90 backdrop-blur-md">
      <GridContainer>
        <nav className="flex h-16 items-center justify-between gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('/');
            }}
            className="flex items-center gap-2.5 text-left shrink-0 group"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111111] text-white transition-transform group-hover:scale-105">
              <ArrowLeftRight className="h-4 w-4" strokeWidth={2.2} />
            </div>
            <div className="flex flex-col">
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#111111] leading-none">
                SwitchConvo
              </span>
              <span className="text-[10px] font-medium text-[#71717A] tracking-wide uppercase mt-0.5">
                Remote MCP
              </span>
            </div>
          </button>

          {/* Center Navigation */}
          <div className="hidden md:flex items-center gap-7">
            <div className="flex items-center gap-1 rounded-full border border-black/[0.08] bg-white p-1">
              {PAGE_TABS.map((tab) => {
                const isActive = currentPage === tab.id;
                return (
                  <a
                    key={tab.id}
                    href={tab.path}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      onNavigate(tab.path);
                    }}
                    className={`relative rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                      isActive ? 'text-white' : 'text-[#52525B] hover:text-[#111111]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-page-pill"
                        transition={SPRING}
                        className="absolute inset-0 rounded-full bg-[#111111]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </a>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-6">
              {subLinks.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSectionClick(item.id)}
                    className={`text-xs font-medium transition-colors ${
                      active ? 'text-[#2563EB]' : 'text-[#52525B] hover:text-[#111111]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              onClick={handleCopyEndpoint}
              whileTap={{ scale: 0.98 }}
              transition={SPRING}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.10] bg-white hover:border-black/[0.2] px-3.5 py-2 text-xs font-medium text-[#111111] transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Copied URL</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#52525B]" />
                  <span>Copy MCP URL</span>
                </>
              )}
            </motion.button>

            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-black/[0.08] bg-white text-[#111111]"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </nav>

        {/* Mobile Dropdown */}
        {mobileOpen && (
          <div className="border-t border-black/[0.08] py-4 md:hidden space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/[0.04] p-1">
              {PAGE_TABS.map((tab) => {
                const isActive = currentPage === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onNavigate(tab.path);
                    }}
                    className={`rounded-lg py-2 text-xs font-medium ${
                      isActive ? 'bg-[#111111] text-white' : 'text-[#52525B]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col gap-1">
              {subLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionClick(item.id)}
                  className="rounded-lg px-3 py-2 text-left text-xs font-medium text-[#52525B] hover:bg-black/[0.04] hover:text-[#111111]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </GridContainer>
    </header>
  );
}
