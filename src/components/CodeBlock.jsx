import React from 'react';
import CopyButton from './CopyButton';

export default function CodeBlock({ title, language = 'json', code, className = '' }) {
  return (
    <div
      className={`overflow-hidden rounded-2xl bg-[#FBFBFD] border border-black/[0.08] shadow-[0_8px_24px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] ${className}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] bg-black/[0.025] px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="truncate text-xs font-medium text-[#1D1D1F]">{title}</span>
          <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#6E6E73]">
            {language}
          </span>
        </div>
        <CopyButton text={code} label="Copy" copiedLabel="Copied" className="shrink-0 py-1 px-3 text-[11px]" />
      </div>
      <pre className="overflow-x-auto p-4 text-[12.5px] leading-relaxed font-mono text-[#1D1D1F]">
        <code>{code}</code>
      </pre>
    </div>
  );
}
