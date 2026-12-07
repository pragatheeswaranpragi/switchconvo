import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import LandingPage from './pages/LandingPage';
import DocsPage from './pages/DocsPage';
import { BASE_URL } from './data/switchconvoData';

function resolvePageFromPath(pathname) {
  return pathname.startsWith('/docs') ? 'docs' : 'landing';
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [currentPage, setCurrentPage] = useState(() =>
    resolvePageFromPath(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  useEffect(() => {
    let cancelled = false;
    fetch(`${BASE_URL}/api/health`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.ok) {
          setHealth(data);
        }
      })
      .catch(() => {
        // Offline / static preview fallback handled gracefully
      });
    return () => {
      cancelled = true;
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
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] relative selection:bg-[#007AFF]/15 selection:text-[#0066D6]">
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
          ) : (
            <LandingPage health={health} onNavigate={navigate} />
          )}
        </motion.div>
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
