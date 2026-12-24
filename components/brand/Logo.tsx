import React from 'react';

interface LogoProps {
  variant?: 'mark' | 'lockup';
  size?: number;
  className?: string;
}

export function Logo({ variant = 'lockup', size = 28, className = '' }: LogoProps) {
  const isSmall = size < 24;

  const mark = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      role={variant === 'mark' ? 'img' : undefined}
      aria-label={variant === 'mark' ? 'Nix Studio' : undefined}
      aria-hidden={variant === 'lockup' ? true : undefined}
      className="shrink-0"
    >
      <rect width="48" height="48" rx="11" fill="#15213A" />
      <path
        d="M35 35V13"
        fill="none"
        stroke="#7FB8FF"
        strokeOpacity={isSmall ? '.7' : '.6'}
        strokeWidth={isSmall ? '3.8' : '3'}
        strokeLinecap="round"
      />
      <path
        d="M13 35V13L35 35"
        fill="none"
        stroke="#F5B84B"
        strokeWidth={isSmall ? '4.4' : '3.6'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g fill="#F5B84B">
        <circle cx="13" cy="35" r={isSmall ? '6.1' : '5.6'} />
        <circle cx="13" cy="13" r={isSmall ? '4.9' : '4.4'} />
        <circle cx="35" cy="35" r={isSmall ? '4.5' : '4'} />
      </g>
      <circle
        cx="35"
        cy="13"
        r={isSmall ? '4' : '3.6'}
        fill="#15213A"
        stroke="#7FB8FF"
        strokeWidth={isSmall ? '2.4' : '2'}
      />
    </svg>
  );

  if (variant === 'mark') {
    return <span className={`inline-flex items-center shrink-0 ${className}`}>{mark}</span>;
  }

  return (
    <span
      className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 min-w-[110px] ${className}`}
    >
      {mark}
      <span
        className="font-display font-bold tracking-[-0.02em] text-text leading-none"
        style={{ fontSize: Math.max(15, Math.round(size * 0.62)) }}
      >
        Nix Studio
      </span>
    </span>
  );
}
