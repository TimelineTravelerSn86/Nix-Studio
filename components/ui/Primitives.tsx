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
        'bg-brand-fill text-on-brand font-semibold hover:brightness-95 active:scale-[0.99] border border-transparent',
      secondary:
        'bg-surface text-text border border-border-strong hover:bg-raised font-medium',
      quiet:
        'bg-transparent text-muted hover:text-text hover:bg-raised border border-transparent font-medium',
      danger:
        'bg-transparent text-danger border border-danger/60 hover:bg-danger/10 font-medium',
    };

    const sizes: Record<ButtonSize, string> = {
      sm: 'h-8 px-3 text-xs gap-1.5 rounded-[6px]',
      md: 'h-9 px-4 text-sm gap-2 rounded-[6px]',
      lg: 'h-11 px-5 text-sm gap-2 rounded-[6px]',
      icon: 'h-8 w-8 p-0 rounded-[6px] justify-center',
    };

    const Comp = asChild ? Slot : 'button';

    return (
      <Comp
        ref={ref}
        {...(asChild ? {} : { type })}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-[background-color,color,border-color,transform] duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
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
      'h-9 w-full rounded-[6px] border border-border-strong bg-surface px-3 text-sm text-text placeholder:text-muted/80 focus:border-link transition-colors disabled:opacity-50',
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
      'w-full rounded-[6px] border border-border-strong bg-surface px-3 py-2 text-sm text-text placeholder:text-muted/80 focus:border-link transition-colors disabled:opacity-50',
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
    brand: 'text-brand bg-brand/10 border-brand/30',
    link: 'text-link bg-link/10 border-link/30',
    success: 'text-success bg-success/10 border-success/30',
    danger: 'text-danger bg-danger/10 border-danger/30',
    warning: 'text-warning bg-warning/10 border-warning/30',
    teal: 'text-teal bg-teal/10 border-teal/30',
    violet: 'text-violet bg-violet/10 border-violet/30',
    muted: 'text-muted bg-raised border-border',
  };

  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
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
        'flex flex-col items-center justify-center text-center rounded-[14px] border border-border bg-surface px-6 py-12',
        className,
      )}
    >
      <MiniGraph className="mb-4 opacity-90" />
      <h2 className="font-display text-lg font-bold text-text">{title}</h2>
      <p className="mt-1.5 max-w-[44ch] text-sm text-muted">{description}</p>
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div>}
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
        'flex flex-col items-start gap-3 rounded-[10px] border border-danger/50 bg-surface px-5 py-4',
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
