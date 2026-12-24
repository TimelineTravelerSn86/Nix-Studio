import React from 'react';

interface MiniGraphProps {
  broken?: boolean;
  className?: string;
}

export function MiniGraph({ broken = false, className = '' }: MiniGraphProps) {
  if (broken) {
    return (
      <svg
        viewBox="0 0 180 84"
        width={180}
        height={84}
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <line
          x1="28"
          y1="42"
          x2="78"
          y2="24"
          stroke="var(--link)"
          strokeOpacity="0.6"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="42"
          x2="78"
          y2="60"
          stroke="var(--brand)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="78"
          y1="60"
          x2="112"
          y2="48"
          stroke="var(--danger)"
          strokeWidth="2"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <circle cx="28" cy="42" r="7" fill="var(--brand)" />
        <circle cx="78" cy="24" r="5" fill="var(--surface)" stroke="var(--link)" strokeWidth="2" />
        <circle cx="78" cy="60" r="6" fill="var(--brand)" />
        <circle
          cx="148"
          cy="36"
          r="7"
          fill="var(--surface)"
          stroke="var(--danger)"
          strokeWidth="2"
          strokeDasharray="3 3"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 160 64"
      width={160}
      height={64}
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M24 32 L72 16 L128 16"
        fill="none"
        stroke="var(--link)"
        strokeOpacity="0.55"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M24 32 L72 48 L128 48"
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <line
        x1="72"
        y1="16"
        x2="128"
        y2="48"
        stroke="var(--link)"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <circle cx="24" cy="32" r="6" fill="var(--brand)" />
      <circle cx="72" cy="16" r="4.5" fill="var(--surface)" stroke="var(--link)" strokeWidth="1.75" />
      <circle cx="128" cy="16" r="4" fill="var(--surface)" stroke="var(--link)" strokeWidth="1.75" />
      <circle cx="72" cy="48" r="5" fill="var(--brand)" />
      <circle cx="128" cy="48" r="4.5" fill="var(--brand)" />
    </svg>
  );
}
