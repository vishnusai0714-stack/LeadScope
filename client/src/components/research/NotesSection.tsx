import { useState } from 'react';
import {
  FileText,
  Plus,
  PenLine,
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
  Archive,
} from 'lucide-react';
import { api, ApiErrorClass } from '../../lib/api.js';
import { Button } from '../ui/button.js';
import { Input } from '../ui/input.js';
import { Textarea } from '../ui/textarea.js';
import { Modal } from '../ui/modal.js';
import { EmptyState } from '../ui/empty-state.js';
import { ConfirmDialog } from '../dialog/ConfirmDialog.js';
import { VerificationBadge } from './VerificationBadge.js';
import { SelectField, SectionError, RowSkeletons, FormError } from './ResearchForm.js';
import type { ToastInput } from '../../hooks/useToast.js';
import {
  NOTE_TYPES,
  noteTypeLabel,
  canManageRecord,
  formatDate,
  formatDateTime,
  type NoteType,
  type ResearchNote,
  type VerificationStatus,
} from '../../lib/research.js';

interface NoteFormState {
  title: string;
  noteType: NoteType;
  content: string;
  verificationStatus: VerificationStatus;
}

function blankForm(): NoteFormState {
  return { title: '', noteType: 'GENERAL', content: '', verificationStatus: 'UNVERIFIED' };
}

export function NotesSection({
  leadId,
  notes,
  loading,
  error,
  onRetry,
  onChanged,
  user,
  toast,
}: {
  leadId: string;
  notes: ResearchNote[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  user: { id: string; role: string } | null;
  toast: (input: ToastInput) => void;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ResearchNote | null>(null);
  const [form, setForm] = useState<NoteFormState>(blankForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ResearchNote | null>(null);
  const [archiving, setArchiving] = useState(false);

  function openAdd() {
    setEditing(null);
    setForm(blankForm());
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(note: ResearchNote) {
    setEditing(note);
    setForm({
      title: note.title,
      noteType: note.noteType,
      content: note.content,
      verificationStatus: note.verificationStatus,
    });
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  }

  function validate(): boolean {
    const errors: Record<string, string[]> = {};
    if (form.title.trim().length < 3) errors.title = ['Title must be at least 3 characters.'];
    if (!form.content.trim()) errors.content = ['Note content is required.'];
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/leads/${leadId}/notes/${editing.id}`, {
          title: form.title.trim(),
          content: form.content.trim(),
          noteType: form.noteType,
          verificationStatus: form.verificationStatus,
        });
        toast({ title: 'Note updated', description: form.title.trim(), variant: 'success' });
      } else {
        await api.post(`/leads/${leadId}/notes`, {
          title: form.title.trim(),
          content: form.content.trim(),
          noteType: form.noteType,
        });
        toast({ title: 'Note added', description: form.title.trim(), variant: 'success' });
      }
      setFormOpen(false);
      onChanged();
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) {
        setFormError(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setFormError('Could not save the note.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function setVerification(note: ResearchNote, status: VerificationStatus) {
    setUpdatingId(note.id);
    try {
      await api.patch(`/leads/${leadId}/notes/${note.id}`, { verificationStatus: status });
      toast({
        title:
          status === 'VERIFIED'
            ? 'Note verified'
            : status === 'NEEDS_REVIEW'
              ? 'Note marked for review'
              : 'Note returned to unverified',
        description: note.title,
        variant: 'success',
      });
      onChanged();
    } catch (err: unknown) {
      toast({
        title: 'Could not change verification',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await api.del(`/leads/${leadId}/notes/${archiveTarget.id}`);
      toast({ title: 'Note archived', description: archiveTarget.title, variant: 'success' });
      setArchiveTarget(null);
      onChanged();
    } catch (err: unknown) {
      toast({
        title: 'Could not archive the note',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setArchiving(false);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="notes-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="notes-heading" className="font-display text-[18px] leading-none text-ink">
            Research notes
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            Observations and open questions, in the order they were written.
          </p>
        </div>
        <Button type="button" size="sm" onClick={openAdd}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add note
        </Button>
      </div>

      {error ? <SectionError message={error} onRetry={onRetry} /> : null}

      {loading ? (
        <RowSkeletons rows={3} />
      ) : notes.length === 0 ? (
        <div className="rounded-xl border border-border-strong bg-surface">
          <EmptyState
            icon={FileText}
            title="No research notes yet"
            description="Write what you learned from the website, directories or a conversation."
            action={
              <Button type="button" variant="secondary" size="sm" onClick={openAdd}>
                Write the first note
              </Button>
            }
          />
        </div>
      ) : (
        <ol className="relative space-y-4 border-l border-border-strong pl-5">
          {notes.map((note) => {
            const editable = canManageRecord(note, user);
            return (
              <li key={note.id} className="relative">
                <span
                  className="absolute -left-[25px] top-3 h-2 w-2 rounded-full bg-accent/70"
                  aria-hidden="true"
                />
                <article className="rounded-xl border border-border-strong bg-surface p-4 md:p-5">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-[15px] leading-tight text-ink">
                          {note.title}
                        </h3>
                        <VerificationBadge status={note.verificationStatus} />
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
                        {noteTypeLabel(note.noteType)} · {formatDate(note.createdAt)}
                      </p>

                      <p className="mt-3 whitespace-pre-wrap text-[14px] leading-6 text-ink/90">
                        {note.content}
                      </p>

                      <p className="mt-3 text-[12px] text-muted/80">
                        By {note.createdBy.fullName || note.createdBy.email} ·{' '}
                        {formatDateTime(note.createdAt)}
                        {note.updatedById
                          ? ` · Edited ${formatDateTime(note.updatedAt)}`
                          : ''}
                      </p>
                    </div>

                    {editable ? (
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {note.verificationStatus !== 'VERIFIED' ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="px-2.5 text-accent hover:bg-accent/10"
                            onClick={() => setVerification(note, 'VERIFIED')}
                            disabled={updatingId === note.id}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Verify
                          </Button>
                        ) : null}
                        {note.verificationStatus !== 'NEEDS_REVIEW' ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="px-2.5 text-warning hover:bg-warning/10"
                            onClick={() => setVerification(note, 'NEEDS_REVIEW')}
                            disabled={updatingId === note.id}
                          >
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            Needs review
                          </Button>
                        ) : null}
                        {note.verificationStatus !== 'UNVERIFIED' ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="px-2.5"
                            onClick={() => setVerification(note, 'UNVERIFIED')}
                            disabled={updatingId === note.id}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Reset
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5"
                          onClick={() => openEdit(note)}
                        >
                          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5 text-danger/80 hover:bg-danger/10 hover:text-danger"
                          onClick={() => setArchiveTarget(note)}
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          Archive
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      )}

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit research note' : 'Add research note'}
      >
        <form onSubmit={handleSubmit} className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
          {formError ? <FormError message={formError} /> : null}

          <Input
            label="Title"
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            placeholder="e.g. Homepage has no service list"
            error={fieldErrors.title?.[0]}
            autoFocus
            required
          />

          <SelectField
            id="note-type"
            label="Note type"
            value={form.noteType}
            onChange={(value) => setForm((prev) => ({ ...prev, noteType: value as NoteType }))}
          >
            {NOTE_TYPES.map((type) => (
              <option key={type} value={type}>
                {noteTypeLabel(type)}
              </option>
            ))}
          </SelectField>

          <Textarea
            label="Content"
            rows={6}
            value={form.content}
            onChange={(event) => setForm((prev) => ({ ...prev, content: event.target.value }))}
            placeholder="What did you observe? Note facts separately from assumptions."
            error={fieldErrors.content?.[0]}
            required
          />

          {editing ? (
            <SelectField
              id="note-verification"
              label="Verification"
              value={form.verificationStatus}
              onChange={(value) =>
                setForm((prev) => ({
                  ...prev,
                  verificationStatus: value as VerificationStatus,
                }))
              }
            >
              <option value="UNVERIFIED">Unverified</option>
              <option value="VERIFIED">Verified</option>
              <option value="NEEDS_REVIEW">Needs review</option>
            </SelectField>
          ) : null}

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => setFormOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? 'Saving...' : 'Save note'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={archiveTarget !== null}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive note"
        description={
          archiveTarget
            ? `“${archiveTarget.title}” will leave the notes list but stay in the research history.`
            : undefined
        }
        confirmLabel="Archive"
        destructive
        loading={archiving}
      />
    </section>
  );
}
