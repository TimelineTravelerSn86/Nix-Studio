'use client';

import React, { useState } from 'react';
import { Check, Copy, AlertTriangle, RefreshCw } from 'lucide-react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';
import { MiniGraph } from '@/components/brand/MiniGraph';
import { Slot } from '@radix-ui/react-slot';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', type = 'button', asChild = false, ...props }, ref) => {
    const variants: Record<ButtonVariant, string> = {
      primary:
        'bg-brand-fill text-on-brand font-semibold hover:brightness-95 active:scale-[0.985] border border-transparent shadow-[inset_0_1px_0_var(--panel-highlight)]',
      secondary:
        'bg-surface text-text border border-border hover:border-border-strong hover:bg-raised font-medium',
      quiet:
        'bg-transparent text-muted hover:text-text hover:bg-raised/80 border border-transparent font-medium',
      danger:
        'bg-transparent text-danger border border-danger/45 hover:bg-danger/10 hover:border-danger/70 font-medium',
    };

    const sizes: Record<ButtonSize, string> = {
      sm: 'h-8 px-3 text-xs gap-1.5 rounded-[6px]',
      md: 'h-9 px-4 text-sm gap-2 rounded-[6px]',
      lg: 'h-11 px-5 text-sm gap-2 rounded-[7px]',
      icon: 'h-8 w-8 p-0 rounded-[6px] justify-center',
    };

    const Comp = asChild ? Slot : 'button';

    return (
      <Comp
        ref={ref}
        {...(asChild ? {} : { type })}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-[background-color,color,border-color,transform,filter] duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-sm text-text placeholder:text-muted/75 hover:border-border-strong focus:border-link transition-colors disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-[6px] border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-muted/75 hover:border-border-strong focus:border-link transition-colors disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export function HintTooltip({
  content,
  children,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          className="z-50 max-w-[260px] rounded-[6px] border border-border bg-raised px-2.5 py-1.5 text-xs text-text shadow-lg leading-snug"
        >
          {content}
          <Tooltip.Arrow className="fill-raised" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function StatusChip({
  tone = 'muted',
  icon,
  children,
  title,
  className,
}: {
  tone?: 'brand' | 'link' | 'success' | 'danger' | 'warning' | 'teal' | 'violet' | 'muted';
  icon?: React.ReactNode;
  children: React.ReactNode;
  title?: string;
  className?: string;
}) {
  const tones: Record<string, string> = {
    brand: 'text-brand bg-brand/12',
    link: 'text-link bg-link/12',
    success: 'text-success bg-success/12',
    danger: 'text-danger bg-danger/12',
    warning: 'text-warning bg-warning/12',
    teal: 'text-teal bg-teal/12',
    violet: 'text-violet bg-violet/12',
    muted: 'text-muted bg-raised',
  };

  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 leading-tight',
        tones[tone],
        className,
      )}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}

export function CopyButton({
  value,
  label = 'Copy',
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.pointerEvents = 'none';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(ok);
        if (ok) {
          setTimeout(() => setCopied(false), 1800);
        }
      } catch {
        setCopied(false);
      }
    }
  };

  return (
    <Button
      variant="quiet"
      size="sm"
      onClick={handleCopy}
      aria-label={copied ? 'Copied' : label}
      title={copied ? 'Copied' : label}
      className={className}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-success" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      <span>{copied ? 'Copied' : label}</span>
    </Button>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-[6px] bg-raised', className)}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-[12px] bg-surface/80 px-6 py-14 panel-surface',
        className,
      )}
    >
      <MiniGraph className="mb-5 opacity-85" />
      <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-text">{title}</h2>
      <p className="mt-1.5 max-w-[44ch] text-sm text-muted leading-relaxed">{description}</p>
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  action,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-3 rounded-[10px] border border-danger/30 bg-danger/[0.06] px-4 py-3.5',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="h-5 w-5 text-danger shrink-0 mt-0.5" />
        <div>
          <h2 className="font-display text-base font-bold text-text">{title}</h2>
          <p className="mt-1 text-sm text-muted">{message}</p>
        </div>
      </div>
      {(onRetry || action) && (
        <div className="flex flex-wrap items-center gap-2 ps-7">
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
