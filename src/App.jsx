import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';
import LandingPage from './pages/LandingPage';
import DocsPage from './pages/DocsPage';
import ProblemsPage from './pages/ProblemsPage';
import { BASE_URL } from './data/switchconvoData';

function resolvePageFromPath(pathname) {
  if (pathname.startsWith('/docs')) return 'docs';
  if (pathname.startsWith('/problems')) return 'problems';
  return 'landing';
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [currentPage, setCurrentPage] = useState(() =>
    resolvePageFromPath(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  useEffect(() => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let active = true;
    fetch(`${BASE_URL}/api/health`, controller ? { signal: controller.signal } : undefined)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && data.ok) {
          setHealth(data);
        }
      })
      .catch((err) => {
        if (err && err.name === 'AbortError') return;
        // Offline / static preview fallback handled gracefully
      });
    return () => {
      active = false;
      if (controller) controller.abort();
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPage(resolvePageFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Support direct hash links on initial load (e.g. /docs#install)
  useEffect(() => {
    const hash = window.location.hash?.replace(/^#/, '');
    if (hash) {
      setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, []);

  const navigate = useCallback(
    (path, sectionId = null) => {
      const targetPage = resolvePageFromPath(path);
      const nextUrl = sectionId ? `${path}#${sectionId}` : path;

      if (window.location.pathname + window.location.hash !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }

      const pageChanged = targetPage !== currentPage;
      setCurrentPage(targetPage);

      if (sectionId) {
        setTimeout(
          () => {
            const el = document.getElementById(sectionId);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          },
          pageChanged ? 80 : 10
        );
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [currentPage]
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#FAFAF9] text-[#111111] relative selection:bg-[#2563EB]/15 selection:text-[#1D4ED8]">
        <Navbar currentPage={currentPage} onNavigate={navigate} />

        <main>
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {currentPage === 'docs' ? (
              <DocsPage health={health} onNavigate={navigate} />
            ) : currentPage === 'problems' ? (
              <ProblemsPage health={health} onNavigate={navigate} />
            ) : (
              <LandingPage health={health} onNavigate={navigate} />
            )}
          </motion.div>
        </main>

        <Footer onNavigate={navigate} />
      </div>
    </ErrorBoundary>
  );
}
