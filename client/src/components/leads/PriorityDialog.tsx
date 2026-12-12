import { useState } from 'react';
import { Flag } from 'lucide-react';
import { api, ApiErrorClass } from '../../lib/api.js';
import { Button } from '../ui/button.js';
import { Modal } from '../ui/modal.js';
import { FormError } from '../research/ResearchForm.js';
import type { ToastInput } from '../../hooks/useToast.js';
import {
  LEAD_PRIORITIES,
  PRIORITY_LABELS,
  type LeadPriority,
} from '../../lib/pipeline.js';

export function PriorityDialog({
  leadId,
  businessName,
  currentPriority,
  currentReason,
  onChanged,
  toast,
}: {
  leadId: string;
  businessName: string;
  currentPriority: string;
  currentReason: string | null;
  onChanged: () => void;
  toast: (input: ToastInput) => void;
}) {
  const [open, setOpen] = useState(false);
  const [priority, setPriority] = useState<string>(currentPriority);
  const [reason, setReason] = useState(currentReason ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openDialog() {
    setPriority(currentPriority);
    setReason(currentReason ?? '');
    setError(null);
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.patch(`/leads/${leadId}/priority`, {
        priority,
        reason: reason.trim() ? reason.trim() : null,
      });
      toast({
        title: 'Priority updated',
        description: `${businessName} is now ${PRIORITY_LABELS[priority as LeadPriority] ?? priority} priority.`,
        variant: 'success',
      });
      setOpen(false);
      onChanged();
    } catch (err: unknown) {
      setError(err instanceof ApiErrorClass ? err.message : 'Could not change the priority.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={openDialog}>
        <Flag className="h-3.5 w-3.5" aria-hidden="true" />
        Change priority
      </Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Set lead priority">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? <FormError message={error} /> : null}

          <div>
            <label
              htmlFor="lead-priority"
              className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
            >
              Priority
            </label>
            <select
              id="lead-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              className="h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              {LEAD_PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {PRIORITY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="priority-reason"
              className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
            >
              Reason (optional)
            </label>
            <textarea
              id="priority-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. They have a launch deadline this month."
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
              {saving ? 'Saving…' : 'Update priority'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
