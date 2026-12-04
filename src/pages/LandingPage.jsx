import React from 'react';
import VisualHero from '../components/landing/VisualHero';
import RealTimeProblems from '../components/landing/RealTimeProblems';
import HowItWorksVisual from '../components/landing/HowItWorksVisual';
import AdvantagesVisual from '../components/landing/AdvantagesVisual';
import WhySwitchConvo from '../components/landing/WhySwitchConvo';

export default function LandingPage({ health, onNavigate }) {
  return (
    <div>
      <VisualHero health={health} onNavigate={onNavigate} />
      <RealTimeProblems />
      <HowItWorksVisual />
      <AdvantagesVisual />
      <WhySwitchConvo onNavigate={onNavigate} />
    </div>
  );
}
