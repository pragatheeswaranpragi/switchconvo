import React from 'react';
import { Terminal } from 'lucide-react';
import CopyButton from './CopyButton';

export default function CodeBlock({
  title,
  language = 'json',
  code,
  variant = 'dark',
  className = ''
}) {
  const isDark = variant === 'dark';

  return (
    <div
      className={`overflow-hidden rounded-xl border ${
        isDark
          ? 'border-black/[0.14] bg-[#111215] text-[#F4F4F5] shadow-[0_10px_28px_rgba(17,17,17,0.10)]'
          : 'border-black/[0.08] bg-[#FAFAF9] text-[#111111] shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
      } ${className}`}
    >
      <div
        className={`flex items-center justify-between gap-3 border-b px-4 py-2.5 ${
          isDark
            ? 'border-white/[0.08] bg-white/[0.03]'
            : 'border-black/[0.06] bg-black/[0.02]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Terminal
            className={`h-3.5 w-3.5 shrink-0 ${isDark ? 'text-[#71717A]' : 'text-[#71717A]'}`}
          />
          <span
            className={`truncate text-xs font-medium ${
              isDark ? 'text-[#E4E4E7]' : 'text-[#111111]'
            }`}
          >
            {title}
          </span>
          <span
            className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider shrink-0 ${
              isDark
                ? 'bg-white/[0.08] text-[#A1A1AA]'
                : 'bg-black/[0.06] text-[#52525B]'
            }`}
          >
            {language}
          </span>
        </div>
        <CopyButton
          text={code}
          label="Copy"
          copiedLabel="Copied"
          variant={isDark ? 'dark' : 'glass'}
          className="shrink-0 py-1 px-2.5 text-[11px]"
        />
      </div>
      <pre
        className={`overflow-x-auto p-4 text-[12.5px] leading-relaxed font-mono ${
          isDark ? 'text-[#E4E4E7]' : 'text-[#111111]'
        }`}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
