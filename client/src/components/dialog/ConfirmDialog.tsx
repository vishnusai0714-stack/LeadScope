import { Modal } from '../ui/modal.tsx';
import { Button } from '../ui/button.tsx';
import { Loader2 } from 'lucide-react';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  destructive = false,
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="space-y-4">
        {description ? (
          <p className="text-[14px] text-muted leading-relaxed">{description}</p>
        ) : null}
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={onClose} className="w-full">
            Cancel
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={onConfirm}
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {confirmLabel ?? 'Confirm'}
              </span>
            ) : (
              confirmLabel ?? 'Confirm'
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
