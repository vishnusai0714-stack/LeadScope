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
    'inline-flex items-center justify-center gap-2 rounded-none text-[14px] font-bold uppercase leading-none tracking-[1.4px] transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none';

  const variants: Record<string, string> = {
    primary: 'bg-accent text-white hover:bg-accent-hover active:bg-accent-hover',
    secondary: 'border border-white/70 bg-transparent text-ink hover:border-white hover:bg-white/5',
    ghost: 'text-muted hover:text-ink hover:bg-white/5',
    danger: 'border border-danger bg-transparent text-danger hover:bg-danger hover:text-white',
  };

  const sizes: Record<string, string> = {
    sm: 'h-9 px-4 gap-2',
    md: 'h-12 px-8 gap-2',
    lg: 'h-14 px-10 gap-2.5',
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
