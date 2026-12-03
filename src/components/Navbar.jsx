import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, Check, Copy, Menu, X } from 'lucide-react';
import { ENDPOINT_URL, SPRING_PHYSICS } from '../data/switchconvoData';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', href: '#overview' },
  { id: 'features', label: 'Features', href: '#features' },
  { id: 'showcase', label: 'Workflow', href: '#showcase' },
  { id: 'install', label: 'Install', href: '#install' },
  { id: 'docs', label: 'Docs', href: '#docs' }
];

export default function Navbar() {
  const [activeId, setActiveId] = useState('overview');
  const [hoveredId, setHoveredId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(Boolean);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.3, 0.6] }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const handleCopyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText(ENDPOINT_URL);
    } catch {
      // ignore fallback in restricted iframe
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const pillTarget = hoveredId || activeId;

  return (
    <header className="sticky top-4 z-50 mx-auto w-full max-w-5xl px-4">
      <motion.nav
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={SPRING_PHYSICS}
        className="flex items-center justify-between gap-3 rounded-full bg-neutral-900/60 backdrop-blur-xl border border-white/15 border-t-white/25 px-3 py-2 shadow-[0_16px_40px_rgba(0,0,0,0.48)]"
      >
        {/* Brand mark */}
        <a href="#overview" className="flex items-center gap-2.5 pl-1.5 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#0A84FF] via-[#5E5CE6] to-[#30D158]/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_6px_16px_rgba(10,132,255,0.35)]">
            <ArrowLeftRight className="h-4 w-4 text-white" strokeWidth={2.2} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tracking-[-0.02em] text-[#F5F5F7]">
              SwitchConvo
            </span>
            <span className="hidden sm:inline-flex items-center rounded-full bg-white/[0.08] border border-white/10 px-2 py-0.5 text-[10px] font-medium text-[#86868B]">
              v2.1
            </span>
          </div>
        </a>

        {/* Desktop links with shared Framer Motion layoutId pill */}
        <div
          className="hidden md:flex items-center gap-0.5 rounded-full bg-white/[0.04] p-1 border border-white/[0.06]"
          onMouseLeave={() => setHoveredId(null)}
        >
          {NAV_ITEMS.map((item) => {
            const isHighlighted = pillTarget === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onMouseEnter={() => setHoveredId(item.id)}
                onClick={() => setActiveId(item.id)}
                className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  isHighlighted ? 'text-white' : 'text-[#86868B] hover:text-[#F5F5F7]'
                }`}
              >
                {isHighlighted && (
                  <motion.span
                    layoutId="navbar-active-pill"
                    transition={SPRING_PHYSICS}
                    className="absolute inset-0 rounded-full bg-white/[0.12] border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </a>
            );
          })}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            onClick={handleCopyEndpoint}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            transition={SPRING_PHYSICS}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0A84FF] hover:bg-[#1E90FF] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(10,132,255,0.42)] border border-white/20 transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Endpoint Copied</span>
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
            className="flex md:hidden h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] border border-white/15 text-[#F5F5F7]"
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
            className="mt-2 rounded-3xl bg-neutral-900/90 backdrop-blur-2xl border border-white/15 border-t-white/25 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.6)] md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => {
                    setActiveId(item.id);
                    setMobileOpen(false);
                  }}
                  className={`rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors ${
                    activeId === item.id
                      ? 'bg-[#0A84FF]/20 text-white border border-[#0A84FF]/30'
                      : 'text-[#86868B] hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
