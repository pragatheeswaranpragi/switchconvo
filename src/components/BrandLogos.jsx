import React from 'react';

export function ClaudeLogo({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <g stroke="#D97757" strokeWidth="2.1" strokeLinecap="round">
        <line x1="12" y1="2.5" x2="12" y2="8.2" />
        <line x1="12" y1="15.8" x2="12" y2="21.5" />
        <line x1="2.5" y1="12" x2="8.2" y2="12" />
        <line x1="15.8" y1="12" x2="21.5" y2="12" />
        <line x1="5.2" y1="5.2" x2="9.2" y2="9.2" />
        <line x1="14.8" y1="14.8" x2="18.8" y2="18.8" />
        <line x1="18.8" y1="5.2" x2="14.8" y2="9.2" />
        <line x1="9.2" y1="14.8" x2="5.2" y2="18.8" />
      </g>
      <circle cx="12" cy="12" r="2.2" fill="#D97757" />
    </svg>
  );
}

export function GeminiLogo({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="geminiGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1A73E8" />
          <stop offset="52%" stopColor="#6E56CF" />
          <stop offset="100%" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C12.6 7.4 16.6 11.4 22 12C16.6 12.6 12.6 16.6 12 22C11.4 16.6 7.4 12.6 2 12C7.4 11.4 11.4 7.4 12 2Z"
        fill="url(#geminiGrad)"
      />
    </svg>
  );
}

export function ChatGPTLogo({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <g stroke="#10A37F" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3.2a4.2 4.2 0 0 1 3.7 2.2l1.8 3.1a4.2 4.2 0 0 1-.8 5.2" />
        <path d="M19.5 7.5a4.2 4.2 0 0 1 0 4.3l-1.8 3.1a4.2 4.2 0 0 1-4.9 1.9" />
        <path d="M19.5 16.5a4.2 4.2 0 0 1-3.7 2.2h-3.6a4.2 4.2 0 0 1-4.1-3.3" />
        <path d="M12 20.8a4.2 4.2 0 0 1-3.7-2.2l-1.8-3.1a4.2 4.2 0 0 1 .8-5.2" />
        <path d="M4.5 16.5a4.2 4.2 0 0 1 0-4.3l1.8-3.1a4.2 4.2 0 0 1 4.9-1.9" />
        <path d="M4.5 7.5a4.2 4.2 0 0 1 3.7-2.2h3.6a4.2 4.2 0 0 1 4.1 3.3" />
      </g>
      <circle cx="12" cy="12" r="2.4" stroke="#10A37F" strokeWidth="1.5" />
    </svg>
  );
}

export function CursorLogo({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cursorTop" x1="4" y1="3" x2="20" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3A3A3C" />
          <stop offset="100%" stopColor="#1D1D1F" />
        </linearGradient>
        <linearGradient id="cursorRight" x1="12" y1="12" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#636366" />
          <stop offset="100%" stopColor="#2C2C2E" />
        </linearGradient>
      </defs>
      <path d="M12 2.5L20.5 7.4V16.6L12 21.5L3.5 16.6V7.4L12 2.5Z" fill="#1D1D1F" />
      <path d="M12 2.5L20.5 7.4L12 12.3L3.5 7.4L12 2.5Z" fill="url(#cursorTop)" />
      <path d="M12 12.3L20.5 7.4V16.6L12 21.5V12.3Z" fill="url(#cursorRight)" />
      <path d="M12 6.8L16.8 14.8L12 13.1L7.2 14.8L12 6.8Z" fill="#FFFFFF" />
    </svg>
  );
}

export function AntigravityLogo({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="agyGrad" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#007AFF" />
          <stop offset="55%" stopColor="#5856D6" />
          <stop offset="100%" stopColor="#34C759" />
        </linearGradient>
      </defs>
      <path
        d="M12 3.2L19.4 18.8C19.8 19.6 19 20.4 18.2 20L12 16.9L5.8 20C5 20.4 4.2 19.6 4.6 18.8L12 3.2Z"
        fill="url(#agyGrad)"
      />
      <ellipse
        cx="12"
        cy="13.2"
        rx="8.2"
        ry="2.6"
        transform="rotate(-14 12 13.2)"
        stroke="#007AFF"
        strokeWidth="1.4"
        strokeOpacity="0.65"
      />
    </svg>
  );
}

export function MobileLogo({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="3" stroke="#007AFF" strokeWidth="1.8" fill="#007AFF" fillOpacity="0.08" />
      <line x1="10" y1="5.5" x2="14" y2="5.5" stroke="#007AFF" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="12" cy="18.2" r="1" fill="#007AFF" />
    </svg>
  );
}

export function OpenCodeLogo({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="4" width="19" height="16" rx="4" stroke="#0EA5E9" strokeWidth="1.8" fill="#0EA5E9" fillOpacity="0.08" />
      <path d="M7.5 9.5L10.5 12L7.5 14.5" stroke="#0284C7" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="12.5" y1="14.5" x2="16.5" y2="14.5" stroke="#0284C7" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function SwitchConvoLogo({ className = 'h-6 w-6' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="scLogoGrad" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#007AFF" />
          <stop offset="55%" stopColor="#5856D6" />
          <stop offset="100%" stopColor="#34C759" />
        </linearGradient>
      </defs>
      <rect width="28" height="28" rx="8" fill="url(#scLogoGrad)" />
      <path
        d="M8.5 11.2H19.5M19.5 11.2L16.3 8M19.5 11.2L16.3 14.4"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 17H8.5M8.5 17L11.7 13.8M8.5 17L11.7 20.2"
        stroke="white"
        strokeOpacity="0.85"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const BRAND_META = {
  Claude: {
    Logo: ClaudeLogo,
    color: '#D97757',
    bg: 'bg-[#D97757]/[0.10]',
    ring: 'border-[#D97757]/25',
    glow: 'rgba(217, 119, 87, 0.22)'
  },
  Gemini: {
    Logo: GeminiLogo,
    color: '#4285F4',
    bg: 'bg-[#4285F4]/[0.10]',
    ring: 'border-[#4285F4]/25',
    glow: 'rgba(66, 133, 244, 0.24)'
  },
  ChatGPT: {
    Logo: ChatGPTLogo,
    color: '#10A37F',
    bg: 'bg-[#10A37F]/[0.10]',
    ring: 'border-[#10A37F]/25',
    glow: 'rgba(16, 163, 127, 0.22)'
  },
  Cursor: {
    Logo: CursorLogo,
    color: '#1D1D1F',
    bg: 'bg-black/[0.06]',
    ring: 'border-black/[0.12]',
    glow: 'rgba(29, 29, 31, 0.16)'
  },
  Antigravity: {
    Logo: AntigravityLogo,
    color: '#5856D6',
    bg: 'bg-[#5856D6]/[0.10]',
    ring: 'border-[#5856D6]/25',
    glow: 'rgba(88, 86, 214, 0.24)'
  },
  Mobile: {
    Logo: MobileLogo,
    color: '#007AFF',
    bg: 'bg-[#007AFF]/[0.10]',
    ring: 'border-[#007AFF]/25',
    glow: 'rgba(0, 122, 255, 0.22)'
  },
  'Claude Code': {
    Logo: ClaudeLogo,
    color: '#D97757',
    bg: 'bg-[#D97757]/[0.10]',
    ring: 'border-[#D97757]/25',
    glow: 'rgba(217, 119, 87, 0.22)'
  },
  OpenCode: {
    Logo: OpenCodeLogo,
    color: '#0284C7',
    bg: 'bg-[#0EA5E9]/[0.10]',
    ring: 'border-[#0EA5E9]/25',
    glow: 'rgba(14, 165, 233, 0.22)'
  }
};

export function BrandIcon({ name, className = 'h-4 w-4' }) {
  const meta = BRAND_META[name] || BRAND_META.Claude;
  const Logo = meta.Logo;
  return <Logo className={className} />;
}

export function BrandBadge({ name, size = 'md', active = false }) {
  const meta = BRAND_META[name] || BRAND_META.Claude;
  const Logo = meta.Logo;
  const dims =
    size === 'lg'
      ? 'h-14 w-14 rounded-[18px]'
      : size === 'sm'
        ? 'h-8 w-8 rounded-[10px]'
        : 'h-11 w-11 rounded-[14px]';
  const iconDims =
    size === 'lg' ? 'h-7 w-7' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div
      style={{
        boxShadow: active
          ? `0 12px 30px ${meta.glow}, 0 2px 6px rgba(15,23,42,0.06), inset 0 1px 0 rgba(255,255,255,0.95)`
          : '0 8px 20px rgba(15,23,42,0.06), inset 0 1px 0 rgba(255,255,255,0.95)'
      }}
      className={`flex items-center justify-center bg-white/95 border border-black/[0.07] transition-all duration-500 ${dims}`}
    >
      <Logo className={iconDims} />
    </div>
  );
}
