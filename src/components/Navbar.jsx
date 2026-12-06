import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Check, Copy, Menu, X } from 'lucide-react';
import GridContainer from './GridContainer';
import { APP_VERSION, ENDPOINT_URL } from '../data/switchconvoData';

const SPRING = { type: 'spring', stiffness: 380, damping: 32 };

const PAGE_TABS = [
  { id: 'landing', path: '/', label: 'Product' },
  { id: 'docs', path: '/docs', label: 'Docs & Setup' }
];

const SECTION_LINKS = {
  landing: [
    { id: 'token-performance', label: 'Token Savings' },
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'architecture', label: 'Architecture' },
    { id: 'why-this', label: 'Compare' }
  ],
  docs: [
    { id: 'install', label: 'Install' },
    { id: 'workflow-guide', label: 'Workflows' },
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
    <header className="sticky top-0 z-50 border-b border-black/[0.07] bg-[#F5F5F7]/85 backdrop-blur-xl">
      <GridContainer>
        <nav className="flex h-14 items-center justify-between gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('/');
            }}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D1D1F] text-white">
              <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={2.2} />
            </div>
            <span className="text-sm font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              SwitchConvo
            </span>
            <span className="hidden sm:inline font-mono text-[11px] text-[#86868B]">
              v{APP_VERSION.slice(0, 3)}
            </span>
          </button>

          {/* Center Navigation */}
          <div className="hidden md:flex items-center gap-6">
            <div className="flex items-center gap-0.5 rounded-lg bg-black/[0.05] p-0.5">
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
                    className={`relative rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      isActive ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-page-slider"
                        transition={SPRING}
                        className="absolute inset-0 rounded-md bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </a>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-5">
              {subLinks.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSectionClick(item.id)}
                    className={`text-xs font-medium transition-colors ${
                      active ? 'text-[#007AFF]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Action */}
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              onClick={handleCopyEndpoint}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1D1D1F] hover:bg-[#333336] px-4 py-1.5 text-xs font-medium text-white transition-colors"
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
              className="flex md:hidden h-8 w-8 items-center justify-center rounded-lg bg-black/[0.05] text-[#1D1D1F]"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </nav>

        {/* Mobile Dropdown */}
        {mobileOpen && (
          <div className="border-t border-black/[0.07] py-3 md:hidden space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-black/[0.05] p-1">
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
                    className={`rounded-md py-1.5 text-xs font-medium ${
                      isActive ? 'bg-white text-[#1D1D1F] shadow-sm' : 'text-[#6E6E73]'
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
                  className="rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#6E6E73] hover:text-[#1D1D1F]"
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
