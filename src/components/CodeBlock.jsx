import React from 'react';
import CopyButton from './CopyButton';

export default function CodeBlock({ title, language = 'json', code, className = '' }) {
  return (
    <div
      className={`overflow-hidden rounded-2xl bg-[#090A0F]/85 border border-white/12 border-t-white/20 shadow-[0_12px_32px_rgba(0,0,0,0.35)] ${className}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="truncate text-xs font-medium text-[#F5F5F7]/90">{title}</span>
          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#86868B]">
            {language}
          </span>
        </div>
        <CopyButton text={code} label="Copy" copiedLabel="Copied" className="shrink-0 py-1 px-3 text-[11px]" />
      </div>
      <pre className="overflow-x-auto p-4 text-[12.5px] leading-relaxed font-mono text-[#E5E5EA]">
        <code>{code}</code>
      </pre>
    </div>
  );
}
