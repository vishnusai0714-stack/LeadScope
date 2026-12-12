import { useState } from 'react';
import {
  Briefcase,
  PenLine,
  Trash2,
  CheckCircle2,
  CircleDashed,
  Info,
} from 'lucide-react';
import { api, ApiErrorClass } from '../../lib/api.js';
import { Button } from '../ui/button.js';
import { Textarea } from '../ui/textarea.js';
import { Modal } from '../ui/modal.js';
import { EmptyState } from '../ui/empty-state.js';
import { ConfirmDialog } from '../dialog/ConfirmDialog.js';
import { VerificationBadge } from './VerificationBadge.js';
import { SelectField, SectionError, RowSkeletons, FormError } from './ResearchForm.js';
import type { ToastInput } from '../../hooks/useToast.js';
import { cn } from '../../lib/utils.js';
import {
  CONFIDENCE_LEVELS,
  confidenceLabel,
  canManageRecord,
  formatDate,
  type LeadService,
  type ServiceCategory,
  type ServiceConfidence,
  type VerificationStatus,
} from '../../lib/research.js';

interface ServiceFormState {
  serviceCategoryId: string;
  assessment: string;
  confidence: ServiceConfidence;
  verificationStatus: VerificationStatus;
}

function ConfidenceMeter({ level }: { level: ServiceConfidence }) {
  const filled = level === 'HIGH' ? 3 : level === 'MEDIUM' ? 2 : 1;
  return (
    <span
      className="inline-flex items-center gap-2"
      aria-label={`Confidence: ${confidenceLabel(level)}`}
    >
      <span className="flex items-end gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn(
              'w-1 rounded-sm',
              step <= filled ? 'bg-accent' : 'bg-surface-strong',
              step === 1 ? 'h-2' : step === 2 ? 'h-2.5' : 'h-3',
            )}
          />
        ))}
      </span>
      <span className="font-mono text-[11px] text-muted">{confidenceLabel(level)}</span>
    </span>
  );
}

export function ServicesSection({
  leadId,
  services,
  categories,
  loading,
  error,
  onRetry,
  onChanged,
  user,
  toast,
}: {
  leadId: string;
  services: LeadService[];
  categories: ServiceCategory[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  user: { id: string; role: string } | null;
  toast: (input: ToastInput) => void;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadService | null>(null);
  const [form, setForm] = useState<ServiceFormState>({
    serviceCategoryId: '',
    assessment: '',
    confidence: 'LOW',
    verificationStatus: 'UNVERIFIED',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<LeadService | null>(null);
  const [removing, setRemoving] = useState(false);

  const assignedIds = new Set(services.map((service) => service.serviceCategoryId));
  const available = categories.filter((category) => !assignedIds.has(category.id));

  function openAssign(category: ServiceCategory) {
    setEditing(null);
    setForm({
      serviceCategoryId: category.id,
      assessment: '',
      confidence: 'LOW',
      verificationStatus: 'UNVERIFIED',
    });
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(service: LeadService) {
    setEditing(service);
    setForm({
      serviceCategoryId: service.serviceCategoryId,
      assessment: service.assessment ?? '',
      confidence: service.confidence,
      verificationStatus: service.verificationStatus,
    });
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    if (!editing && !form.serviceCategoryId) {
      setFieldErrors({ serviceCategoryId: ['Choose a service category.'] });
      return;
    }
    if (form.assessment.trim().length > 2000) {
      setFieldErrors({ assessment: ['Assessment must be at most 2000 characters.'] });
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/leads/${leadId}/services/${editing.id}`, {
          assessment: form.assessment.trim() || undefined,
          confidence: form.confidence,
          verificationStatus: form.verificationStatus,
        });
        toast({
          title: 'Service updated',
          description: editing.serviceCategory.name,
          variant: 'success',
        });
      } else {
        await api.post(`/leads/${leadId}/services`, {
          serviceCategoryId: form.serviceCategoryId,
          assessment: form.assessment.trim() || undefined,
          confidence: form.confidence,
        });
        toast({
          title: 'Service assigned',
          description: categories.find((c) => c.id === form.serviceCategoryId)?.name ?? 'Category',
          variant: 'success',
        });
      }
      setFormOpen(false);
      onChanged();
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) {
        setFormError(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setFormError('Could not save the service assignment.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await api.del(`/leads/${leadId}/services/${removeTarget.id}`);
      toast({
        title: 'Service removed',
        description: removeTarget.serviceCategory.name,
        variant: 'success',
      });
      setRemoveTarget(null);
      onChanged();
    } catch (err: unknown) {
      toast({
        title: 'Could not remove the service',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setRemoving(false);
    }
  }

  const editingName = editing?.serviceCategory.name ?? '';

  return (
    <section className="space-y-4" aria-labelledby="services-heading">
      <div>
        <h2 id="services-heading" className="font-display text-[18px] leading-none text-ink">
          Service opportunities
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          Categories describe work that may fit this business. They are not confirmed requirements.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border-strong bg-surface px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="text-[13px] leading-5 text-muted">
          A potential opportunity starts unverified. Only a person can mark it as a verified
          requirement after checking the facts.
        </p>
      </div>

      {error ? <SectionError message={error} onRetry={onRetry} /> : null}

      {loading ? (
        <RowSkeletons rows={2} />
      ) : categories.length === 0 ? (
        <div className="rounded-xl border border-border-strong bg-surface">
          <EmptyState
            icon={Briefcase}
            title="No service categories available"
            description="The standard categories could not be loaded. Try again."
            action={
              <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
                Reload
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {categories.map((category) => {
            const assignment = services.find(
              (service) => service.serviceCategoryId === category.id,
            );
            const editable = assignment ? canManageRecord(assignment, user) : true;

            return (
              <article
                key={category.id}
                className={cn(
                  'flex h-full flex-col justify-between rounded-xl border bg-surface p-5',
                  assignment ? 'border-border-strong' : 'border-border/60',
                )}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-display text-[16px] leading-tight text-ink">
                      {category.name}
                    </h3>
                    {assignment ? (
                      <VerificationBadge status={assignment.verificationStatus} />
                    ) : null}
                  </div>

                  <p className="mt-1.5 text-[13px] leading-5 text-muted">
                    {category.description || 'No description.'}
                  </p>

                  {assignment ? (
                    <>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                            assignment.verificationStatus === 'VERIFIED'
                              ? 'border-accent/30 bg-accent/10 text-accent'
                              : 'border-border-strong bg-surface-strong/60 text-muted',
                          )}
                        >
                          {assignment.verificationStatus === 'VERIFIED' ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <CircleDashed className="h-3 w-3" aria-hidden="true" />
                          )}
                          {assignment.verificationStatus === 'VERIFIED'
                            ? 'Verified requirement'
                            : 'Potential opportunity'}
                        </span>
                        <ConfidenceMeter level={assignment.confidence} />
                      </div>

                      {assignment.assessment ? (
                        <p className="mt-3 border-l-2 border-border-strong pl-3 text-[13px] leading-5 text-ink/90">
                          {assignment.assessment}
                        </p>
                      ) : (
                        <p className="mt-3 text-[13px] italic text-muted/70">
                          No assessment yet.
                        </p>
                      )}

                      <p className="mt-3 text-[11px] text-muted/80">
                        Added by {assignment.createdBy.email} · {formatDate(assignment.createdAt)}
                      </p>
                    </>
                  ) : (
                    <p className="mt-3 font-mono text-[11px] tracking-[0.12em] text-muted/70 uppercase">
                      Not assessed
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {assignment ? (
                    editable ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5"
                          onClick={() => openEdit(assignment)}
                        >
                          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5 text-danger/80 hover:bg-danger/10 hover:text-danger"
                          onClick={() => setRemoveTarget(assignment)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </Button>
                      </>
                    ) : null
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openAssign(category)}
                    >
                      Assign
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editingName}` : 'Assign service category'}
      >
        <form onSubmit={handleSubmit} className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
          {formError ? <FormError message={formError} /> : null}

          {editing ? (
            <div>
              <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                Category
              </p>
              <p className="mt-1 text-[15px] text-ink">{editingName}</p>
            </div>
          ) : (
            <SelectField
              id="service-category"
              label="Service category"
              value={form.serviceCategoryId}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, serviceCategoryId: value }))
              }
              error={fieldErrors.serviceCategoryId?.[0]}
            >
              {available.length === 0 ? <option value="">All categories assigned</option> : null}
              {available.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </SelectField>
          )}

          <SelectField
            id="service-confidence"
            label="Confidence"
            value={form.confidence}
            onChange={(value) =>
              setForm((prev) => ({ ...prev, confidence: value as ServiceConfidence }))
            }
          >
            {CONFIDENCE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {confidenceLabel(level)}
              </option>
            ))}
          </SelectField>

          <Textarea
            label="Assessment"
            rows={4}
            value={form.assessment}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, assessment: event.target.value }))
            }
            placeholder="Why might this service fit the business?"
            error={fieldErrors.assessment?.[0]}
          />

          {editing ? (
            <SelectField
              id="service-verification"
              label="Verification"
              value={form.verificationStatus}
              onChange={(value) =>
                setForm((prev) => ({
                  ...prev,
                  verificationStatus: value as VerificationStatus,
                }))
              }
            >
              <option value="UNVERIFIED">Unverified (potential)</option>
              <option value="VERIFIED">Verified requirement</option>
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
            <Button
              type="submit"
              className="w-full"
              disabled={saving || (!editing && available.length === 0)}
            >
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Assign category'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemove}
        title="Remove service"
        description={
          removeTarget
            ? `Remove “${removeTarget.serviceCategory.name}” from this lead? The assignment will be deleted.`
            : undefined
        }
        confirmLabel="Remove"
        destructive
        loading={removing}
      />
    </section>
  );
}
