'use client';

import { useId } from 'react';

/** VisitBuddy logo: a clipboard (the visit checklist) holding a heart with a tick (the family's health, sorted). */
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  // Each logo needs its own gradient id: a page can hold several, and one inside a
  // hidden panel would otherwise blank out the others.
  const gradient = `vb-logo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14B8A6" />
          <stop offset="1" stopColor="#0F766E" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradient})`} />
      <rect x="16" y="13" width="32" height="40" rx="7" fill="#fff" />
      <rect x="24" y="8.5" width="16" height="9" rx="3.5" fill="#CCFBF1" stroke="#0F766E" strokeWidth="2.5" />
      <path
        transform="translate(20.6 21) scale(.95)"
        d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
        fill="#F43F5E"
      />
      <path
        d="M27.6 31.4l3.1 3.1 5.8-5.9"
        fill="none"
        stroke="#fff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={size === 'lg' ? 'h-12 w-12' : 'h-9 w-9'} />
      <span className={`font-bold tracking-tight ${size === 'lg' ? 'text-2xl' : 'text-lg'}`}>
        <span className="text-slate-900">Visit</span>
        <span className="text-teal-700">Buddy</span>
      </span>
    </span>
  );
}
