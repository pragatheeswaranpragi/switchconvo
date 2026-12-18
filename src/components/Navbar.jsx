import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Copy, Menu, X } from 'lucide-react';
import GridContainer from './GridContainer';
import { ENDPOINT_URL } from '../data/switchconvoData';

const SPRING = { type: 'spring', stiffness: 400, damping: 34 };

const PAGE_TABS = [
  { id: 'landing', path: '/', label: 'Overview' },
  { id: 'problems', path: '/problems', label: 'Why SwitchConvo' },
  { id: 'docs', path: '/docs', label: 'Docs' }
];

const SECTION_LINKS = {
  landing: [
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'commands', label: 'Commands' },
    { id: 'project-grab', label: 'Project Grab' },
    { id: 'team-share', label: 'Team Share' },
    { id: 'architecture', label: 'Architecture' }
  ],
  problems: [
    { id: 'before-after', label: 'With vs Without' },
    { id: 'story-silos', label: 'Context Silos' },
    { id: 'story-project', label: 'Project Grab' },
    { id: 'story-team', label: 'Team Share' }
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
  const [scrolled, setScrolled] = useState(false);

  const subLinks = SECTION_LINKS[currentPage] || SECTION_LINKS.landing;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    const targetPath = currentPage === 'docs' ? '/docs' : currentPage === 'problems' ? '/problems' : '/';
    onNavigate(targetPath, sectionId);
  };

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-200 ${
        scrolled
          ? 'border-slate-200 bg-white/95 backdrop-blur-xl shadow-[0_1px_3px_rgba(15,23,42,0.05)]'
          : 'border-slate-200/80 bg-white/90 backdrop-blur-md'
      }`}
    >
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
            <img
              src="/switchconvo-logo.jpg"
              alt="SwitchConvo"
              className="h-8 w-8 rounded-lg object-cover shadow-sm transition-transform group-hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-slate-900 leading-none">
                SwitchConvo
              </span>
              <span className="text-[10px] font-medium text-slate-500 tracking-[0.08em] uppercase mt-1">
                Remote MCP
              </span>
            </div>
          </button>

          {/* Center Navigation */}
          <div className="hidden md:flex items-center gap-5 min-w-0">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 shrink-0">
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
                    className={`relative whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium leading-none transition-colors ${
                      isActive ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-page-pill"
                        transition={SPRING}
                        className="absolute inset-0 rounded-md bg-slate-900"
                      />
                    )}
                    <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
                  </a>
                );
              })}
            </div>

            <div className="hidden xl:flex items-center gap-6">
              {subLinks.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSectionClick(item.id)}
                    className={`whitespace-nowrap shrink-0 text-xs font-medium leading-none transition-colors ${
                      active ? 'text-[#1D4ED8]' : 'text-slate-500 hover:text-slate-900'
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
              className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 px-3 py-2 text-xs font-medium leading-none text-slate-900 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>Copied URL</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Copy MCP URL</span>
                  <span className="sm:hidden">Copy URL</span>
                </>
              )}
            </motion.button>

            <motion.a
              href="/docs#install"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                setMobileOpen(false);
                onNavigate('/docs', 'install');
              }}
              whileHover={{ y: -0.5 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING}
              className="hidden sm:inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-medium leading-none text-white transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.10)]"
            >
              <span>Connect</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </motion.a>

            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-[#0F172A]"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </nav>

        {/* Mobile Dropdown */}
        {mobileOpen && (
          <div className="border-t border-slate-200/90 py-4 md:hidden space-y-3">
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100/80 p-1">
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
                      isActive ? 'bg-[#0F172A] text-white' : 'text-[#475569]'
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
                  className="rounded-lg px-3 py-2 text-left text-xs font-medium text-[#475569] hover:bg-slate-100/80 hover:text-[#0F172A]"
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
