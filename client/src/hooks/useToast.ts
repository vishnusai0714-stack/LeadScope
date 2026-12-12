import { useState } from 'react';

export interface ToastInput {
  title: string;
  description: string;
  variant: 'default' | 'success' | 'destructive';
}

export interface Toast extends ToastInput {
  id: string;
}

const toastTimeouts = new Map<string, NodeJS.Timeout>();

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = (params: ToastInput) => {
    const id = Math.random().toString(36).substr(2, 9);
    const newToast: Toast = { id, ...params };
    setToasts((prev) => [...prev, newToast]);

    // Auto-remove after 5 seconds
    const timeout = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);

    toastTimeouts.set(id, timeout);
    return id;
  };

  const dismiss = (id: string) => {
    if (toastTimeouts.has(id)) {
      clearTimeout(toastTimeouts.get(id)!);
      toastTimeouts.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return { toast, dismiss, toasts };
}