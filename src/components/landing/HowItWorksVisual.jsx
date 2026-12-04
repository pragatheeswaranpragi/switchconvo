import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Zap
} from 'lucide-react';
import SpotlightCard from '../SpotlightCard';
import { BRAND_META, BrandBadge, BrandIcon, SwitchConvoLogo } from '../BrandLogos';
import { VIEWPORT_CONFIG } from '../../data/switchconvoData';

const SILKY_EASE = [0.22, 1, 0.36, 1];

const SOURCES = ['Claude', 'Gemini', 'Cursor', 'ChatGPT'];
const TARGETS = ['Gemini', 'Claude', 'Antigravity', 'Mobile'];

const STEPS = [
  { id: 0, label: '1. Grab', subtitle: '“Brainer grab this”', color: '#D97757' },
  { id: 1, label: '2. Encrypt Vault', subtitle: 'AES-256-GCM · HKDF', color: '#34C759' },
  { id: 2, label: '3. Continue', subtitle: '“Brainer continue”', color: '#007AFF' }
];

export default function HowItWorksVisual() {
  const [sourceAi, setSourceAi] = useState('Claude');
  const [targetAi, setTargetAi] = useState('Gemini');
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => {
      setStep((s) => (s + 1) % 3);
    }, 2800);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const srcMeta = BRAND_META[sourceAi] || BRAND_META.Claude;
  const dstMeta = BRAND_META[targetAi] || BRAND_META.Gemini;

  const triggerReplay = () => {
    setStep(0);
    setIsPlaying(true);
  };

  return (
    <section id="how-it-works" className="relative py-16 sm:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-12 -z-10 flex justify-center">
        <div className="h-[340px] w-[660px] rounded-full bg-[#007AFF]/[0.08] blur-[145px]" />
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={{ duration: 0.55, ease: SILKY_EASE }}
          className="text-center max-w-2xl mx-auto"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-black/[0.06] px-3.5 py-1 text-xs font-semibold text-[#0066CC] shadow-[0_4px_12px_rgba(15,23,42,0.04)]">
            <Cpu className="h-3.5 w-3.5" />
            <span>How It Works</span>
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#1D1D1F] sm:text-5xl">
            One command in. Instant continuity out.
          </h2>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_CONFIG}
          transition={{ duration: 0.55, ease: SILKY_EASE }}
          className="mt-10"
        >
          <SpotlightCard hoverLift={false} className="p-5 sm:p-8 space-y-6 border-black/[0.06]">
            {/* Top Route Picker with Brand Logos & Play Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-full bg-black/[0.04] p-1">
                  {SOURCES.map((ai) => (
                    <button
                      key={ai}
                      type="button"
                      onClick={() => {
                        setSourceAi(ai);
                        setStep(0);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                        sourceAi === ai
                          ? 'bg-white text-[#1D1D1F] shadow-sm'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      <BrandIcon name={ai} className="h-3.5 w-3.5" />
                      <span>{ai}</span>
                    </button>
                  ))}
                </div>

                <ArrowRight className="h-4 w-4 text-[#86868B]" />

                <div className="flex items-center gap-1 rounded-full bg-black/[0.04] p-1">
                  {TARGETS.map((ai) => (
                    <button
                      key={ai}
                      type="button"
                      onClick={() => {
                        setTargetAi(ai);
                        setStep(2);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                        targetAi === ai
                          ? 'bg-[#007AFF] text-white shadow-sm'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      <BrandIcon name={ai} className="h-3.5 w-3.5" />
                      <span>{ai}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.045] hover:bg-black/[0.08] px-3.5 py-1.5 text-xs font-semibold text-[#1D1D1F] transition-colors"
                >
                  <Play className="h-3.5 w-3.5 text-[#007AFF]" />
                  <span>{isPlaying ? 'Auto-Playing' : 'Paused'}</span>
                </button>
                <button
                  type="button"
                  onClick={triggerReplay}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(0,122,255,0.26)] transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Replay</span>
                </button>
              </div>
            </div>

            {/* 3-Node Smooth Pipeline */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-11 lg:items-stretch">
              {/* NODE 1: SOURCE AI GRAB */}
              <motion.div
                onClick={() => {
                  setIsPlaying(false);
                  setStep(0);
                }}
                animate={{
                  y: step === 0 ? -3 : 0,
                  opacity: step === 0 ? 1 : 0.78
                }}
                transition={{ duration: 0.45, ease: SILKY_EASE }}
                style={{
                  boxShadow:
                    step === 0
                      ? `0 20px 44px ${srcMeta.glow}`
                      : '0 6px 18px rgba(15,23,42,0.03)'
                }}
                className="lg:col-span-4 cursor-pointer rounded-[26px] border border-black/[0.06] bg-gradient-to-b from-white to-[#FBFBFD] p-5 flex flex-col justify-between gap-4 transition-shadow"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <BrandBadge name={sourceAi} size="sm" active={step === 0} />
                    <span className="text-sm font-semibold text-[#1D1D1F]">{sourceAi}</span>
                  </div>
                  <span className="rounded-full bg-black/[0.045] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#6E6E73]">
                    grab_conversation
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="rounded-2xl bg-[#FBFBFD] border border-black/[0.06] px-3.5 py-2.5 text-xs font-semibold text-[#1D1D1F]">
                    “Brainer grab this as{' '}
                    <span className="text-[#0066CC] font-mono">auth-flow</span>”
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: '6 Turns', tone: 'bg-[#D97757]/10 text-[#B45309]' },
                      { label: 'token.js', tone: 'bg-[#007AFF]/10 text-[#0066CC]' },
                      { label: '2 Decisions', tone: 'bg-[#5856D6]/10 text-[#5856D6]' }
                    ].map((chip) => (
                      <div
                        key={chip.label}
                        className={`rounded-xl px-2 py-2 text-center font-mono text-[10px] font-semibold ${chip.tone}`}
                      >
                        {chip.label}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#6E6E73]">
                  <span>Current thread only</span>
                  <Sparkles className="h-3.5 w-3.5 text-[#D97757]" />
                </div>
              </motion.div>

              {/* NODE 2: BREATHING VAULT CORE */}
              <motion.div
                onClick={() => {
                  setIsPlaying(false);
                  setStep(1);
                }}
                animate={{
                  y: step === 1 ? -3 : 0,
                  opacity: step === 1 ? 1 : 0.78
                }}
                transition={{ duration: 0.45, ease: SILKY_EASE }}
                style={{
                  boxShadow:
                    step === 1
                      ? '0 20px 44px rgba(52, 199, 89, 0.16)'
                      : '0 6px 18px rgba(15,23,42,0.03)'
                }}
                className="lg:col-span-3 cursor-pointer rounded-[26px] border border-black/[0.06] bg-gradient-to-b from-white to-[#F4FBF7] p-5 flex flex-col items-center justify-between text-center gap-4 transition-shadow"
              >
                <span className="rounded-full bg-[#34C759]/12 px-3 py-0.5 text-[10px] font-semibold text-[#1E7E34]">
                  2 · Encrypted Vault
                </span>

                <div className="relative flex h-24 w-24 items-center justify-center">
                  <motion.div
                    animate={
                      step === 1
                        ? { scale: [1, 1.24, 1], opacity: [0.5, 0.08, 0.5] }
                        : { scale: 1, opacity: 0.16 }
                    }
                    transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute inset-0 rounded-full border border-[#34C759]"
                  />
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-2 rounded-full border border-dashed border-[#007AFF]/35"
                  />
                  <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-[18px] bg-white border border-black/[0.06] shadow-[0_12px_28px_rgba(52,199,89,0.18)]">
                    <SwitchConvoLogo className="h-8 w-8" />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1 rounded-full bg-white border border-black/[0.06] px-2.5 py-1 font-mono text-[10px] font-medium text-[#1D1D1F]">
                    <KeyRound className="h-3 w-3 text-[#007AFF]" />
                    <span>HKDF · AES-256-GCM</span>
                  </div>
                  <div className="font-mono text-[10px] text-[#6E6E73]">Upstash KV · 18ms</div>
                </div>
              </motion.div>

              {/* NODE 3: TARGET AI CONTINUE */}
              <motion.div
                onClick={() => {
                  setIsPlaying(false);
                  setStep(2);
                }}
                animate={{
                  y: step === 2 ? -3 : 0,
                  opacity: step === 2 ? 1 : 0.78
                }}
                transition={{ duration: 0.45, ease: SILKY_EASE }}
                style={{
                  boxShadow:
                    step === 2
                      ? `0 20px 44px ${dstMeta.glow}`
                      : '0 6px 18px rgba(15,23,42,0.03)'
                }}
                className="lg:col-span-4 cursor-pointer rounded-[26px] border border-black/[0.06] bg-gradient-to-b from-white to-[#FBFBFD] p-5 flex flex-col justify-between gap-4 transition-shadow"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <BrandBadge name={targetAi} size="sm" active={step === 2} />
                    <span className="text-sm font-semibold text-[#1D1D1F]">{targetAi}</span>
                  </div>
                  <span className="rounded-full bg-[#007AFF]/[0.08] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#0066CC]">
                    continue_conversation
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="rounded-2xl bg-[#FBFBFD] border border-black/[0.06] px-3.5 py-2.5 text-xs font-semibold text-[#1D1D1F]">
                    “Brainer continue{' '}
                    <span className="text-[#0066CC] font-mono">auth-flow</span>”
                  </div>

                  <motion.div
                    key={`${targetAi}-${step === 2}`}
                    initial={{ opacity: 0.65, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: SILKY_EASE }}
                    className="rounded-2xl bg-[#007AFF]/[0.05] border border-[#007AFF]/14 px-3 py-2 font-mono text-[11px] text-[#1D1D1F]"
                  >
                    <div className="flex items-center justify-between text-[10px] font-sans font-semibold text-[#0066CC] mb-1">
                      <span className="inline-flex items-center gap-1">
                        <Code2 className="h-3 w-3" /> token.js restored
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#1E7E34]">
                        <CheckCircle2 className="h-3 w-3" /> 0 bleed
                      </span>
                    </div>
                    <span className="text-[#0066CC]">export const</span> ACCESS_TTL = 900;
                  </motion.div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#1E7E34] font-medium">
                  <span>Ready to continue instantly</span>
                  <Zap className="h-3.5 w-3.5" />
                </div>
              </motion.div>
            </div>

            {/* Bottom Step Progress Scrubber */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {STEPS.map((s) => {
                const active = step === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setStep(s.id);
                    }}
                    className={`rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                      active
                        ? 'bg-white border-black/[0.09] shadow-[0_4px_14px_rgba(15,23,42,0.05)]'
                        : 'bg-black/[0.02] border-transparent hover:bg-black/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1D1D1F]">{s.label}</span>
                      <span
                        className="h-2 w-2 rounded-full transition-transform duration-300"
                        style={{
                          backgroundColor: active ? s.color : 'rgba(0,0,0,0.14)',
                          transform: active ? 'scale(1.25)' : 'scale(1)'
                        }}
                      />
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[#6E6E73] truncate">
                      {s.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  );
}
