import React from 'react';
import VisualHero from '../components/landing/VisualHero';
import HowItWorksVisual from '../components/landing/HowItWorksVisual';
import TokenPerformanceComparison from '../components/landing/TokenPerformanceComparison';
import ArchitectureShowcase from '../components/landing/ArchitectureShowcase';
import WhySwitchConvo from '../components/landing/WhySwitchConvo';

export default function LandingPage({ health, onNavigate }) {
  return (
    <div>
      <VisualHero health={health} onNavigate={onNavigate} />
      <HowItWorksVisual />
      <TokenPerformanceComparison />
      <ArchitectureShowcase health={health} />
      <WhySwitchConvo onNavigate={onNavigate} />
    </div>
  );
}
