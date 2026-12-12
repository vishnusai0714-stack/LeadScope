import { useEffect, useState } from 'react';
import { api, ApiErrorClass } from '../../lib/api.js';
import { Button } from '../ui/button.js';
import { Input } from '../ui/input.js';
import { Modal } from '../ui/modal.js';
import { FormError } from '../research/ResearchForm.js';
import { useAssignees } from '../../hooks/usePipeline.js';
import type { ToastInput } from '../../hooks/useToast.js';
import {
  FOLLOW_UP_PRIORITIES,
  FOLLOW_UP_PRIORITY_LABELS,
  defaultFollowUpDate,
  dueDateInputToIso,
  toDateTimeLocal,
  type FollowUp,
  type FollowUpPriority,
} from '../../lib/pipeline.js';

export interface FollowUpDialogProps {
  isOpen: boolean;
  onClose: () => void;
  leadId?: string;
  leadName?: string;
  leads?: Array<{ id: string; businessName: string }>;
  followUp?: FollowUp | null;
  onSaved: () => void;
  toast: (input: ToastInput) => void;
}

export function FollowUpDialog({
  isOpen,
  onClose,
  leadId,
  leadName,
  leads,
  followUp,
  onSaved,
  toast,
}: FollowUpDialogProps) {
  const { assignees } = useAssignees();
  const [leadValue, setLeadValue] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueAt, setDueAt] = useState(defaultFollowUpDate());
  const [priority, setPriority] = useState<FollowUpPriority>('MEDIUM');
  const [assignedToId, setAssignedToId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLeadValue(leadId ?? followUp?.leadId ?? leads?.[0]?.id ?? '');
    setTitle(followUp?.title ?? '');
    setDescription(followUp?.description ?? '');
    setDueAt(followUp ? toDateTimeLocal(followUp.dueAt) : defaultFollowUpDate());
    setPriority(followUp?.priority ?? 'MEDIUM');
    setAssignedToId(followUp?.assignedToId ?? '');
    setFieldErrors({});
    setFormError(null);
  }, [isOpen, leadId, followUp, leads]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const errors: Record<string, string[]> = {};
    if (title.trim().length < 3) errors.title = ['Title must be at least 3 characters.'];
    if (!dueAt) errors.dueAt = ['Choose a due date and time.'];
    else if (Number.isNaN(new Date(dueAt).getTime())) errors.dueAt = ['Enter a valid due date.'];
    if (!followUp && !leadId && !leadValue) errors.leadId = ['Choose a lead.'];
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const targetLeadId = leadId ?? followUp?.leadId ?? leadValue;
    setSaving(true);
    try {
      if (followUp) {
        await api.patch(`/follow-ups/${followUp.id}`, {
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          dueAt: dueDateInputToIso(dueAt),
          priority,
          assignedToId: assignedToId || null,
        });
        toast({ title: 'Follow-up updated', description: title.trim(), variant: 'success' });
      } else {
        await api.post(`/leads/${targetLeadId}/follow-ups`, {
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          dueAt: dueDateInputToIso(dueAt),
          priority,
          assignedToId: assignedToId || null,
        });
        toast({ title: 'Follow-up created', description: title.trim(), variant: 'success' });
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) {
        setFormError(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setFormError('Could not save the follow-up.');
      }
    } finally {
      setSaving(false);
    }
  }

  const selectClass =
    'h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={followUp ? 'Edit follow-up' : 'New follow-up'}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-h-[70vh] space-y-4 overflow-y-auto pr-1"
      >
        {formError ? <FormError message={formError} /> : null}

        {!leadId && !followUp ? (
          <div>
            <label
              htmlFor="follow-up-lead"
              className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
            >
              Lead
            </label>
            <select
              id="follow-up-lead"
              value={leadValue}
              onChange={(event) => setLeadValue(event.target.value)}
              className={selectClass}
              required
            >
              <option value="">Choose a lead</option>
              {(leads ?? []).map((lead) => (
                <option key={lead.id} value={lead.id}>
                  {lead.businessName}
                </option>
              ))}
            </select>
            {fieldErrors.leadId?.[0] ? (
              <p className="mt-1.5 font-mono text-[11px] text-danger">{fieldErrors.leadId[0]}</p>
            ) : null}
          </div>
        ) : (
          <p className="text-[13px] text-muted">
            Lead: <span className="text-ink">{leadName ?? followUp?.lead.businessName}</span>
          </p>
        )}

        <Input
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="e.g. Call the owner"
          error={fieldErrors.title?.[0]}
          autoFocus
          required
        />

        <div>
          <label
            htmlFor="follow-up-description"
            className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
          >
            Description (optional)
          </label>
          <textarea
            id="follow-up-description"
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What needs to happen?"
            className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Due"
            type="datetime-local"
            value={dueAt}
            onChange={(event) => setDueAt(event.target.value)}
            error={fieldErrors.dueAt?.[0]}
            className="rounded-md"
            required
          />
          <div>
            <label
              htmlFor="follow-up-priority"
              className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
            >
              Priority
            </label>
            <select
              id="follow-up-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as FollowUpPriority)}
              className={selectClass}
            >
              {FOLLOW_UP_PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {FOLLOW_UP_PRIORITY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="follow-up-assignee"
            className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
          >
            Assigned to (optional)
          </label>
          <select
            id="follow-up-assignee"
            value={assignedToId}
            onChange={(event) => setAssignedToId(event.target.value)}
            className={selectClass}
          >
            <option value="">Unassigned</option>
            {assignees.map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName || user.email}
              </option>
            ))}
            {assignedToId && !assignees.some((user) => user.id === assignedToId) ? (
              <option value={assignedToId}>
                {followUp?.assignedTo?.fullName || followUp?.assignedTo?.email || 'Assigned user'}{' '}
                (inactive)
              </option>
            ) : null}
          </select>
        </div>

        <div className="flex gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving…' : followUp ? 'Save changes' : 'Create follow-up'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
