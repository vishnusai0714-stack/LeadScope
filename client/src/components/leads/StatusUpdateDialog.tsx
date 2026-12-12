import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api, ApiErrorClass } from '../../lib/api.js';
import { Button } from '../ui/button.js';
import { Modal } from '../ui/modal.js';
import { FormError } from '../research/ResearchForm.js';
import type { ToastInput } from '../../hooks/useToast.js';
import { LEAD_STATUS_LABELS } from '../../lib/utils.js';
import { PIPELINE_STATUSES } from '../../lib/pipeline.js';

export function StatusUpdateDialog({
  leadId,
  businessName,
  currentStatus,
  onChanged,
  toast,
}: {
  leadId: string;
  businessName: string;
  currentStatus: string;
  onChanged: () => void;
  toast: (input: ToastInput) => void;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(currentStatus);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openDialog() {
    setStatus(currentStatus);
    setReason('');
    setError(null);
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (status === currentStatus) {
      setError('Choose a different status to record a change.');
      return;
    }
    setSaving(true);
    try {
      await api.patch(`/leads/${leadId}/status`, {
        status,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      toast({
        title: 'Lead status updated',
        description: `${businessName} is now ${LEAD_STATUS_LABELS[status] ?? status}.`,
        variant: 'success',
      });
      setOpen(false);
      onChanged();
    } catch (err: unknown) {
      setError(err instanceof ApiErrorClass ? err.message : 'Could not change the status.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={openDialog}>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        Change status
      </Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Change lead status">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? <FormError message={error} /> : null}

          <div>
            <label
              htmlFor="new-status"
              className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
            >
              New status
            </label>
            <select
              id="new-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              {PIPELINE_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {LEAD_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[12px] text-muted">
              The previous status, your name and the time are saved in the status history.
            </p>
          </div>

          <div>
            <label
              htmlFor="status-reason"
              className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
            >
              Reason (optional)
            </label>
            <textarea
              id="status-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Owner asked for a proposal."
              className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => setOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? 'Saving…' : 'Update status'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
