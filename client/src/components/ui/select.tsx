import * as React from 'react';
import { cn } from '../../lib/utils.js';

interface SelectContextValue {
  value: string | null;
  onValueChange?: (value: string) => void;
  placeholder?: string;
}

const SelectContext = React.createContext<SelectContextValue | null>(null);

export interface SelectProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: string | null;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  asChild?: boolean;
}

export function Select({
  value,
  onValueChange,
  placeholder = '',
  className,
  children,
  ...props
}: SelectProps) {
  const contextValue = React.useMemo(
    () => ({ value: value ?? null, onValueChange, placeholder }),
    [value, onValueChange, placeholder],
  );

  return (
    <SelectContext.Provider value={contextValue}>
      <div className={cn('relative', className)} {...props}>
        {children}
      </div>
    </SelectContext.Provider>
  );
}

export interface SelectTriggerProps extends React.HTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
}

export function SelectTrigger({ className, children, ...props }: SelectTriggerProps) {
  return (
    <button
      type="button"
      className={cn(
        'flex h-11 w-full items-center justify-between gap-2 rounded-[4px] border border-border-strong bg-background px-3.5 py-2 text-[13px] text-ink placeholder-muted/60 outline-none transition-colors focus:border-accent focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
      <svg className="ml-auto h-4 w-4 text-muted shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M12 6v6m0 0v6m0-6h6m-6 0H6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export interface SelectValueProps extends React.HTMLAttributes<HTMLSpanElement> {
  placeholder?: string;
}

export function SelectValue({ className, placeholder = '' }: SelectValueProps) {
  const context = React.useContext(SelectContext);
  if (!context) throw new Error('SelectValue must be used within a Select');

  return (
    <span className={cn('text-ink', !context.value && context.placeholder ? 'text-muted' : '', className)}>
      {context.value || placeholder}
    </span>
  );
}

export interface SelectContentProps extends React.HTMLAttributes<HTMLDivElement> {
  position?: 'top' | 'bottom';
  sideOffset?: number;
}

export function SelectContent({ className, position = 'bottom', sideOffset = 4, children, ...props }: SelectContentProps) {
  return (
    <div
      className={cn(
        'absolute z-50 mt-1 max-h-96 min-w-[8rem] overflow-auto rounded-none border border-border-strong bg-surface',
        position === 'top' ? '-mt-1' : 'mt-1',
        className,
      )}
      style={{ top: position === 'top' ? undefined : sideOffset, bottom: position === 'top' ? sideOffset : undefined }}
      {...props}
    >
      {children}
    </div>
  );
}

export interface SelectItemProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
  disabled?: boolean;
}

export function SelectItem({ className, value, disabled = false, children, ...props }: SelectItemProps) {
  const context = React.useContext(SelectContext);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (context && !disabled) {
      context.onValueChange?.(value);
    }
  };

  return (
    <div
      className={cn(
        'cursor-pointer',
        className,
      )}
      onClick={handleClick}
      role="option"
      aria-selected={false}
      {...props}
    >
      {children}
    </div>
  );
}

export function SelectItemIndicator({ className }: { className?: string }) {
  return (
    <svg className={cn('mr-2 h-4 w-4 shrink-0 text-muted', className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
