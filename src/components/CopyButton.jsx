import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { SPRING_PHYSICS } from '../data/switchconvoData';

export default function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  failedLabel = 'Copy failed',
  variant = 'glass',
  className = ''
}) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'copied' | 'failed'
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      let textarea;
      try {
        textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        ok = Boolean(document.execCommand('copy'));
      } catch {
        ok = false;
      } finally {
        if (textarea && textarea.parentNode) {
          textarea.parentNode.removeChild(textarea);
        }
      }
    }

    setStatus(ok ? 'copied' : 'failed');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setStatus('idle'), 1800);
  };

  const styles =
    variant === 'primary'
      ? 'bg-[#007AFF] hover:bg-[#0066D6] text-white shadow-[0_8px_22px_rgba(0,122,255,0.28)] border border-white/25'
      : variant === 'dark'
        ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20 shadow-[0_1px_3px_rgba(0,0,0,0.25)]'
        : 'bg-white/85 hover:bg-white text-[#1D1D1F] border border-black/[0.09] shadow-[0_1px_3px_rgba(15,23,42,0.06)]';

  const copiedColor = variant === 'dark' ? 'text-[#34D399]' : 'text-[#1E7E34]';
  const failedColor = variant === 'dark' ? 'text-[#F87171]' : 'text-[#D70015]';

  return (
    <motion.button
      type="button"
      onClick={handleCopy}
      whileTap={{ scale: 0.96 }}
      transition={SPRING_PHYSICS}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium tracking-tight transition-colors ${styles} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {status === 'copied' ? (
          <motion.span
            key="copied"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={SPRING_PHYSICS}
            className={`inline-flex items-center gap-1.5 ${copiedColor}`}
          >
            <Check className="h-3.5 w-3.5" />
            <span>{copiedLabel}</span>
          </motion.span>
        ) : status === 'failed' ? (
          <motion.span
            key="failed"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={SPRING_PHYSICS}
            className={`inline-flex items-center gap-1.5 ${failedColor}`}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            <span>{failedLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={SPRING_PHYSICS}
            className="inline-flex items-center gap-1.5"
          >
            <Copy className="h-3.5 w-3.5 opacity-70" />
            <span>{label}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
