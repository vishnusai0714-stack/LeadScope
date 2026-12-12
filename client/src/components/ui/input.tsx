import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/utils.js';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({
  className,
  label,
  error,
  id,
  ...props
}: InputProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  const isPassword = props.type === 'password';
  const [showPassword, setShowPassword] = useState(false);
  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={inputId}
          className="flex items-center gap-2 mb-2 font-mono text-[11px] font-semibold tracking-[1.1px] text-muted uppercase"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        <input
          id={inputId}
          className={cn(
            'block h-12 w-full rounded-[4px] border border-border-strong bg-background px-4 py-3.5 text-[14px] text-ink placeholder-muted/60 transition-colors focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent',
            isPassword ? 'pr-12' : '',
            error ? 'border-danger' : 'border-border-strong',
            className,
          )}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
          type={isPassword && showPassword ? 'text' : props.type}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            className="absolute inset-y-0 right-2 flex items-center rounded-none px-2 text-muted transition-colors hover:text-ink focus:outline-none focus-visible:ring-1 focus-visible:ring-accent"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            title={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 font-mono text-[11px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
