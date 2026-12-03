import React, { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import BentoGrid from './components/BentoGrid';
import TabbedShowcase from './components/TabbedShowcase';
import InstallationGuide from './components/InstallationGuide';
import DocumentationHub from './components/DocumentationHub';
import Footer from './components/Footer';

export default function App() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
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

  return (
    <div className="min-h-screen bg-[#0D0E12] text-[#F5F5F7] relative selection:bg-[#0A84FF]/30 selection:text-white">
      <Navbar />
      <main>
        <Hero health={health} />
        <BentoGrid />
        <TabbedShowcase />
        <InstallationGuide health={health} />
        <DocumentationHub />
      </main>
      <Footer />
    </div>
  );
}
