import {
  type ButtonHTMLAttributes,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn } from '../../lib/utils.js';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  asChild?: boolean;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  disabled,
  asChild,
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium text-sm leading-6 rounded-full transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none';

  const variants: Record<string, string> = {
    primary: 'bg-accent text-stone-900 hover:bg-accent-hover shadow-sm',
    secondary: 'border border-border-strong bg-surface hover:bg-surface-strong',
    ghost: 'hover:bg-surface-strong text-muted hover:text-ink',
    danger: 'border border-danger/30 bg-danger/10 text-danger hover:bg-danger/20',
  };

  const sizes: Record<string, string> = {
    sm: 'px-3 py-1.5 gap-1.5',
    md: 'px-5 py-2.5 gap-2',
    lg: 'px-7 py-3 gap-2.5',
  };

  if (asChild && isValidElement(children)) {
    const child = children as ReactElement;
    return cloneElement(child, {
      className: cn(
        base,
        variants[variant],
        sizes[size],
        (child.props as { className?: string }).className,
        className,
      ),
      ...props,
    } as never);
  }

  return (
    <button
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}
