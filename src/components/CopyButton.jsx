import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { SPRING_PHYSICS } from '../data/switchconvoData';

export default function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  variant = 'glass',
  className = ''
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const styles =
    variant === 'primary'
      ? 'bg-[#007AFF] hover:bg-[#0066D6] text-white shadow-[0_8px_22px_rgba(0,122,255,0.28)] border border-white/25'
      : 'bg-white/85 hover:bg-white text-[#1D1D1F] border border-black/[0.09] shadow-[0_1px_3px_rgba(15,23,42,0.06)]';

  return (
    <motion.button
      type="button"
      onClick={handleCopy}
      whileTap={{ scale: 0.96 }}
      transition={SPRING_PHYSICS}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium tracking-tight transition-colors ${styles} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="copied"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={SPRING_PHYSICS}
            className="inline-flex items-center gap-1.5 text-[#1E7E34]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{copiedLabel}</span>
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
