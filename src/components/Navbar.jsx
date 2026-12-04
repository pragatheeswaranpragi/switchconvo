import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, BookOpen, Check, Copy, Menu, Sparkles, X } from 'lucide-react';
import { ENDPOINT_URL, SPRING_PHYSICS } from '../data/switchconvoData';

const PAGE_TABS = [
  { id: 'landing', path: '/', label: 'Product', icon: Sparkles },
  { id: 'docs', path: '/docs', label: 'Docs & Setup', icon: BookOpen }
];

const SECTION_LINKS = {
  landing: [
    { id: 'problems', label: 'Problems Solved' },
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'advantages', label: 'Advantages' },
    { id: 'why-this', label: 'Why SwitchConvo' }
  ],
  docs: [
    { id: 'install', label: 'Install' },
    { id: 'workflow-guide', label: 'User Workflows' },
    { id: 'docs', label: 'API Reference' }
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
      // ignore fallback in restricted context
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
    <header className="sticky top-4 z-50 mx-auto w-full max-w-6xl px-4">
      <motion.nav
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={SPRING_PHYSICS}
        className="flex items-center justify-between gap-2.5 rounded-full bg-white/80 backdrop-blur-2xl border border-black/[0.08] border-t-white px-3 py-2 shadow-[0_12px_36px_rgba(15,23,42,0.08),0_1px_3px_rgba(15,23,42,0.04)]"
      >
        {/* Brand mark */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onNavigate('/');
          }}
          className="flex items-center gap-2.5 pl-1.5 group text-left shrink-0"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#007AFF] via-[#5856D6] to-[#34C759] shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_6px_14px_rgba(0,122,255,0.28)]">
            <ArrowLeftRight className="h-4 w-4 text-white" strokeWidth={2.2} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              SwitchConvo
            </span>
            <span className="hidden sm:inline-flex items-center rounded-full bg-black/[0.05] border border-black/[0.06] px-2 py-0.5 text-[10px] font-medium text-[#6E6E73]">
              v2.1
            </span>
          </div>
        </button>

        {/* Center: Primary 2-Page Switcher + Contextual Section Quick Links */}
        <div className="hidden md:flex items-center gap-3">
          {/* 2-Page macOS Segmented Control */}
          <div className="flex items-center gap-0.5 rounded-full bg-black/[0.055] p-1 border border-black/[0.06]">
            {PAGE_TABS.map((tab) => {
              const Icon = tab.icon;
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
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="navbar-page-pill"
                      transition={SPRING_PHYSICS}
                      className="absolute inset-0 rounded-full bg-white border border-black/[0.07] shadow-[0_2px_8px_rgba(15,23,42,0.09)]"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-3.5 w-3.5 ${
                      isActive ? 'text-[#007AFF]' : 'text-[#86868B]'
                    }`}
                  />
                  <span className="relative z-10">{tab.label}</span>
                </a>
              );
            })}
          </div>

          <span className="hidden lg:block h-4 w-px bg-black/[0.10]" />

          {/* Section quick-jump links for the active page */}
          <div className="hidden lg:flex items-center gap-1">
            {subLinks.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionClick(item.id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#007AFF]/10 text-[#0066CC]'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.04]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            onClick={handleCopyEndpoint}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            transition={SPRING_PHYSICS}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(0,122,255,0.32)] border border-white/25 transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy MCP URL</span>
              </>
            )}
          </motion.button>

          <button
            type="button"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex md:hidden h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] border border-black/[0.08] text-[#1D1D1F]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </motion.nav>

      {/* Mobile Dropdown */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={SPRING_PHYSICS}
            className="mt-2 rounded-3xl bg-white/95 backdrop-blur-2xl border border-black/[0.08] border-t-white p-3.5 shadow-[0_20px_50px_rgba(15,23,42,0.12)] md:hidden space-y-3"
          >
            {/* 2-page switcher on mobile */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-black/[0.05] p-1">
              {PAGE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = currentPage === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onNavigate(tab.path);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-white text-[#007AFF] shadow-sm border border-black/[0.06]'
                        : 'text-[#6E6E73]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-1 border-t border-black/[0.06] pt-2">
              {subLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionClick(item.id)}
                  className="rounded-xl px-3.5 py-2 text-left text-xs font-medium text-[#6E6E73] hover:bg-black/[0.04] hover:text-[#1D1D1F] transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
