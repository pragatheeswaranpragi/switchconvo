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
          ? 'border-slate-800 bg-[#0B0F19] text-slate-100 shadow-[0_8px_24px_rgba(15,23,42,0.12)]'
          : 'border-slate-200 bg-[#F8FAFC] text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
      } ${className}`}
    >
      <div
        className={`flex items-center justify-between gap-3 border-b px-4 py-2.5 ${
          isDark
            ? 'border-white/[0.08] bg-white/[0.03]'
            : 'border-slate-200/70 bg-black/[0.02]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Terminal
            className={`h-3.5 w-3.5 shrink-0 ${isDark ? 'text-[#64748B]' : 'text-[#64748B]'}`}
          />
          <span
            className={`truncate text-xs font-medium ${
              isDark ? 'text-[#E2E8F0]' : 'text-[#0F172A]'
            }`}
          >
            {title}
          </span>
          <span
            className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider shrink-0 ${
              isDark
                ? 'bg-white/[0.08] text-[#94A3B8]'
                : 'bg-slate-100 text-[#475569]'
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
          isDark ? 'text-[#E2E8F0]' : 'text-[#0F172A]'
        }`}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
