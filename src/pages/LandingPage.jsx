import React from 'react';
import VisualHero from '../components/landing/VisualHero';
import HowItWorksVisual from '../components/landing/HowItWorksVisual';
import CommandShowcase from '../components/landing/CommandShowcase';
import ProjectGrabShowcase from '../components/landing/ProjectGrabShowcase';
import TeamShareShowcase from '../components/landing/TeamShareShowcase';
import TokenPerformanceComparison from '../components/landing/TokenPerformanceComparison';
import ArchitectureShowcase from '../components/landing/ArchitectureShowcase';
import WhySwitchConvo from '../components/landing/WhySwitchConvo';

export default function LandingPage({ health, onNavigate }) {
  return (
    <div>
      <VisualHero health={health} onNavigate={onNavigate} />
      <HowItWorksVisual />
      <CommandShowcase onNavigate={onNavigate} />
      <ProjectGrabShowcase onNavigate={onNavigate} />
      <TeamShareShowcase onNavigate={onNavigate} />
      <TokenPerformanceComparison />
      <ArchitectureShowcase health={health} />
      <WhySwitchConvo onNavigate={onNavigate} />
    </div>
  );
}
