import React from 'react';
import VisualHero from '../components/landing/VisualHero';
import TokenPerformanceComparison from '../components/landing/TokenPerformanceComparison';
import HowItWorksVisual from '../components/landing/HowItWorksVisual';
import ArchitectureShowcase from '../components/landing/ArchitectureShowcase';
import WhySwitchConvo from '../components/landing/WhySwitchConvo';

export default function LandingPage({ health, onNavigate }) {
  return (
    <div>
      <VisualHero health={health} onNavigate={onNavigate} />
      <TokenPerformanceComparison />
      <HowItWorksVisual />
      <ArchitectureShowcase health={health} />
      <WhySwitchConvo onNavigate={onNavigate} />
    </div>
  );
}
