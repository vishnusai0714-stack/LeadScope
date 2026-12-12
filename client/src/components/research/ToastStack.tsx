import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import type { Toast } from '../../hooks/useToast.js';
import { cn } from '../../lib/utils.js';

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[120] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon = toast.variant === 'destructive' ? AlertCircle : CheckCircle2;
        return (
          <div
            key={toast.id}
            className={cn(
              'flex items-start gap-3 rounded-lg border bg-surface p-4 shadow-lg',
              toast.variant === 'destructive'
                ? 'border-danger/40'
                : toast.variant === 'success'
                  ? 'border-accent/40'
                  : 'border-border-strong',
            )}
          >
            <Icon
              className={cn(
                'mt-0.5 h-4 w-4 shrink-0',
                toast.variant === 'destructive'
                  ? 'text-danger'
                  : toast.variant === 'success'
                    ? 'text-accent'
                    : 'text-muted',
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-ink">{toast.title}</p>
              <p className="mt-0.5 text-[13px] leading-5 text-muted">{toast.description}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-full p-1 text-muted transition-colors hover:bg-surface-strong hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
