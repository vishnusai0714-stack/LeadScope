import { useState, useEffect, cloneElement, isValidElement, type ReactNode, type ReactElement, type MouseEvent } from 'react';
import type { ComponentPropsWithoutRef } from 'react';
import { ConfirmDialog } from './ConfirmDialog.tsx';

export interface ConfirmDialogTriggerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialogTrigger({
  isOpen: controlledOpen,
  onOpenChange,
  children,
  title,
  description,
  confirmLabel,
  destructive = false,
  onConfirm,
}: ConfirmDialogTriggerProps) {
  const [localOpen, setLocalOpen] = useState(controlledOpen);

  useEffect(() => {
    setLocalOpen(controlledOpen);
  }, [controlledOpen]);

  const handleConfirm = () => {
    onConfirm();
    onOpenChange(false);
  };

  const handleClose = () => {
    setLocalOpen(false);
    onOpenChange(false);
  };

  const child = isValidElement(children) ? (children as ReactElement) : null;

  return (
    <>
      {child ? (
        cloneElement(child, {
          onClick: (e: MouseEvent) => {
            e.stopPropagation();
            setLocalOpen(true);
            onOpenChange(true);
          },
        } as any)
      ) : children}
      <ConfirmDialog
        isOpen={localOpen}
        onClose={handleClose}
        onConfirm={handleConfirm}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        destructive={destructive}
      />
    </>
  );
}
