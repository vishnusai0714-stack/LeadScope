import { useState } from 'react';
import {
  Link2,
  Plus,
  PenLine,
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
  Archive,
  ExternalLink,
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
  SOURCE_TYPES,
  sourceTypeLabel,
  canManageRecord,
  formatDate,
  type LeadSource,
  type SourceType,
  type VerificationStatus,
} from '../../lib/research.js';

interface SourceFormState {
  sourceName: string;
  sourceType: SourceType;
  sourceUrl: string;
  description: string;
  researchedAt: string;
}

function blankForm(): SourceFormState {
  return {
    sourceName: '',
    sourceType: 'COMPANY_WEBSITE',
    sourceUrl: '',
    description: '',
    researchedAt: new Date().toISOString().slice(0, 10),
  };
}

function toDateInput(value: string): string {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function SourcesSection({
  leadId,
  sources,
  loading,
  error,
  onRetry,
  onChanged,
  user,
  toast,
}: {
  leadId: string;
  sources: LeadSource[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  user: { id: string; role: string } | null;
  toast: (input: ToastInput) => void;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadSource | null>(null);
  const [form, setForm] = useState<SourceFormState>(blankForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<LeadSource | null>(null);
  const [archiving, setArchiving] = useState(false);

  function openAdd() {
    setEditing(null);
    setForm(blankForm());
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(source: LeadSource) {
    setEditing(source);
    setForm({
      sourceName: source.sourceName,
      sourceType: source.sourceType,
      sourceUrl: source.sourceUrl ?? '',
      description: source.description ?? '',
      researchedAt: toDateInput(source.researchedAt),
    });
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  }

  function validate(): boolean {
    const errors: Record<string, string[]> = {};
    if (form.sourceName.trim().length < 2) {
      errors.sourceName = ['Enter a source name.'];
    }
    if (form.sourceUrl.trim()) {
      try {
        const url = new URL(form.sourceUrl.trim());
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
          throw new Error('bad protocol');
        }
      } catch {
        errors.sourceUrl = ['Enter a valid http or https URL.'];
      }
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSaving(true);
    const payload = {
      sourceName: form.sourceName.trim(),
      sourceType: form.sourceType,
      sourceUrl: form.sourceUrl.trim() || undefined,
      description: form.description.trim() || undefined,
      researchedAt: form.researchedAt
        ? new Date(`${form.researchedAt}T12:00:00`).toISOString()
        : undefined,
    };

    try {
      if (editing) {
        await api.patch(`/leads/${leadId}/sources/${editing.id}`, payload);
        toast({ title: 'Source updated', description: payload.sourceName, variant: 'success' });
      } else {
        await api.post(`/leads/${leadId}/sources`, payload);
        toast({ title: 'Source added', description: payload.sourceName, variant: 'success' });
      }
      setFormOpen(false);
      onChanged();
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) {
        setFormError(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setFormError('Could not save the source.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function setVerification(source: LeadSource, status: VerificationStatus) {
    setVerifyingId(source.id);
    try {
      await api.patch(`/leads/${leadId}/sources/${source.id}/verification`, {
        verificationStatus: status,
      });
      toast({
        title:
          status === 'VERIFIED'
            ? 'Source verified'
            : status === 'NEEDS_REVIEW'
              ? 'Source marked for review'
              : 'Source returned to unverified',
        description: source.sourceName,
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
      setVerifyingId(null);
    }
  }

  async function handleArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await api.del(`/leads/${leadId}/sources/${archiveTarget.id}`);
      toast({
        title: 'Source archived',
        description: archiveTarget.sourceName,
        variant: 'success',
      });
      setArchiveTarget(null);
      onChanged();
    } catch (err: unknown) {
      toast({
        title: 'Could not archive the source',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setArchiving(false);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="sources-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="sources-heading" className="font-display text-[18px] leading-none text-ink">
            Sources
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            Pages, profiles and articles used to research this business.
          </p>
        </div>
        <Button type="button" size="sm" onClick={openAdd}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add source
        </Button>
      </div>

      {error ? <SectionError message={error} onRetry={onRetry} /> : null}

      {loading ? (
        <RowSkeletons rows={3} />
      ) : sources.length === 0 ? (
        <div className="rounded-xl border border-border-strong bg-surface">
          <EmptyState
            icon={Link2}
            title="No sources yet"
            description="Add the pages, profiles or articles you used. Nothing is marked verified until a person checks it."
            action={
              <Button type="button" variant="secondary" size="sm" onClick={openAdd}>
                Add the first source
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-border/60 rounded-xl border border-border-strong bg-surface">
          {sources.map((source) => {
            const editable = canManageRecord(source, user);
            return (
              <li key={source.id} className="p-4 md:p-5">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[15px] leading-tight text-ink">
                        {source.sourceName}
                      </h3>
                      <VerificationBadge status={source.verificationStatus} />
                    </div>
                    <p className="mt-1.5 font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
                      {sourceTypeLabel(source.sourceType)} · Researched {formatDate(source.researchedAt)}
                    </p>

                    {source.sourceUrl ? (
                      <a
                        href={source.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex max-w-full items-center gap-1.5 text-[13px] text-accent hover:underline"
                      >
                        <span className="truncate">{source.sourceUrl}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : null}

                    {source.description ? (
                      <p className="mt-2 max-w-2xl text-[14px] leading-6 text-muted">
                        {source.description}
                      </p>
                    ) : null}

                    <p className="mt-2 text-[12px] text-muted/80">
                      Added by {source.createdBy.fullName || source.createdBy.email} ·{' '}
                      {formatDate(source.createdAt)}
                      {source.verificationStatus === 'VERIFIED' && source.verifiedBy
                        ? ` · Verified by ${source.verifiedBy.email}`
                        : ''}
                    </p>
                  </div>

                  {editable ? (
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {source.verificationStatus !== 'VERIFIED' ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5 text-accent hover:bg-accent/10"
                          onClick={() => setVerification(source, 'VERIFIED')}
                          disabled={verifyingId === source.id}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Verify
                        </Button>
                      ) : null}
                      {source.verificationStatus !== 'NEEDS_REVIEW' ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5 text-warning hover:bg-warning/10"
                          onClick={() => setVerification(source, 'NEEDS_REVIEW')}
                          disabled={verifyingId === source.id}
                        >
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          Needs review
                        </Button>
                      ) : null}
                      {source.verificationStatus !== 'UNVERIFIED' ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5"
                          onClick={() => setVerification(source, 'UNVERIFIED')}
                          disabled={verifyingId === source.id}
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
                        onClick={() => openEdit(source)}
                      >
                        <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="px-2.5 text-danger/80 hover:bg-danger/10 hover:text-danger"
                        onClick={() => setArchiveTarget(source)}
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Archive
                      </Button>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit source' : 'Add source'}
      >
        <form onSubmit={handleSubmit} className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
          {formError ? <FormError message={formError} /> : null}

          <Input
            label="Source name"
            value={form.sourceName}
            onChange={(event) => setForm((prev) => ({ ...prev, sourceName: event.target.value }))}
            placeholder="e.g. Company about page"
            error={fieldErrors.sourceName?.[0]}
            autoFocus
            required
          />

          <SelectField
            id="source-type"
            label="Source type"
            value={form.sourceType}
            onChange={(value) =>
              setForm((prev) => ({ ...prev, sourceType: value as SourceType }))
            }
          >
            {SOURCE_TYPES.map((type) => (
              <option key={type} value={type}>
                {sourceTypeLabel(type)}
              </option>
            ))}
          </SelectField>

          <Input
            label="Source URL"
            type="url"
            value={form.sourceUrl}
            onChange={(event) => setForm((prev) => ({ ...prev, sourceUrl: event.target.value }))}
            placeholder="https://example.com/about"
            error={fieldErrors.sourceUrl?.[0]}
          />

          <Input
            label="Research date"
            type="date"
            value={form.researchedAt}
            onChange={(event) => setForm((prev) => ({ ...prev, researchedAt: event.target.value }))}
            error={fieldErrors.researchedAt?.[0]}
          />

          <Textarea
            label="Description"
            rows={3}
            value={form.description}
            onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
            placeholder="What did this source show?"
            error={fieldErrors.description?.[0]}
          />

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
              {saving ? 'Saving...' : 'Save source'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={archiveTarget !== null}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive source"
        description={
          archiveTarget
            ? `“${archiveTarget.sourceName}” will leave the sources list but stay in the research history.`
            : undefined
        }
        confirmLabel="Archive"
        destructive
        loading={archiving}
      />
    </section>
  );
}
