import { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';
import { Card } from '../components/ui/card.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../components/ui/select.js';
import { Textarea } from '../components/ui/textarea.js';
import { useNavigate, useParams } from 'react-router-dom';
import { useToast } from '../hooks/useToast.js';
import { useDuplicateCheck } from '../hooks/useDuplicateCheck.js';
import { Users, Globe, CheckCircle, Clock, Loader2, Info, AlertTriangle } from 'lucide-react';
import { leadStatusLabel, safeExternalUrl } from '../lib/utils.ts';

interface EditLeadForm {
  businessName: string;
  website: string;
  industry: string;
  location: string;
  description: string;
  status: string;
}

interface DuplicateMatch {
  id: string;
  businessName: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  matchType: 'exact' | 'domain' | 'similar';
  similarity: number;
  reason: string;
}

export default function LeadEdit() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [form, setForm] = useState<EditLeadForm>({
    businessName: '',
    website: '',
    industry: '',
    location: '',
    description: '',
    status: 'NEW',
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDuplicateWarning, setShowDuplicateWarning] = useState(false);
  const [duplicateMatch, setDuplicateMatch] = useState<DuplicateMatch | null>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [duplicateVisible, setDuplicateVisible] = useState(false);

  const { toast } = useToast();

  // Fetch existing lead data
  useEffect(() => {
    if (!id) {
      navigate('/leads');
      return;
    }

    api.get<{ lead: any }>(`/leads/${id}`).then(
      (response) => {
        const lead = response.data.lead;
        setForm({
          businessName: lead.businessName,
          website: lead.website || '',
          industry: lead.industry || '',
          location: lead.location || '',
          description: lead.description || '',
          status: lead.status || 'NEW',
        });
        setIsLoading(false);
      },
      (err: any) => {
        setError(err.message || 'Failed to load lead');
        toast({
          title: 'Error loading lead',
          description: err.message || 'Please try again.',
          variant: 'destructive',
        });
        setIsLoading(false);
      },
    );
  }, [id]);

  // Duplicate detection hook
  const {
    isChecking,
    result,
    checkDuplicate,
    clearResult,
  } = useDuplicateCheck(
    {
      businessName: form.businessName,
      website: form.website,
      userId: user?.id,
      leadId: id,
    },
  );

  const checkDup = useCallback(async (businessName: string, website: string | undefined, _userId: string | undefined, leadId?: string) => {
    await checkDuplicate(businessName, website, _userId, leadId);
  }, [checkDuplicate]);

  useEffect(() => {
    setIsCheckingDuplicate(isChecking);
    if (result && !isChecking) {
      setDuplicateMatch(result);
      setDuplicateVisible(true);
    } else if (!isChecking) {
      setDuplicateVisible(false);
    }
  }, [isChecking, result]);

  // Re-initialize the check when form values change
  useEffect(() => {
    checkDup(form.businessName, form.website, user?.id, id);
  }, [form.businessName, form.website, user?.id, id, checkDup]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (name === 'businessName' || name === 'website') {
      setDuplicateMatch(null);
      setDuplicateVisible(false);
      setShowDuplicateWarning(false);
      clearResult();
      const nextName = name === 'businessName' ? value : form.businessName;
      const nextWebsite = name === 'website' ? value : form.website;
      if (nextName.trim()) {
        checkDuplicate(nextName, nextWebsite || undefined, user?.id, id);
      }
    }
  }, [checkDuplicate, clearResult, form.businessName, form.website, user?.id, id]);

  const handleWebsiteChange = useCallback((value: string) => {
    setForm((prev) => ({
      ...prev,
      website: value,
    }));
    setIsCheckingDuplicate(true);
    checkDup(form.businessName, value, user?.id, id);
  }, [checkDup, form.businessName, user?.id, id]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    if (duplicateMatch && duplicateVisible) {
      const proceed = window.confirm(
        `Potential duplicate detected while updating:\n\n` +
        `Existing: ${duplicateMatch.businessName}\n` +
        `Website: ${duplicateMatch.website || 'N/A'}\n` +
        `Match Type: ${duplicateMatch.matchType}\n` +
        `Similarity: ${Math.round(duplicateMatch.similarity * 100)}%\n` +
        `Reason: ${duplicateMatch.reason}\n\n` +
        `Do you want to proceed updating this lead?`
      );
      if (!proceed) {
        setIsSubmitting(false);
        return;
      }
    }

    try {
      const response = await api.patch(`/leads/${id}`, {
        businessName: form.businessName,
        website: form.website || undefined,
        industry: form.industry || undefined,
        location: form.location || undefined,
        description: form.description || undefined,
        status: form.status || 'NEW',
        ...(duplicateMatch && duplicateVisible ? { allowDuplicate: true } : {}),
      });

      toast({
        title: 'Lead updated',
        description: `Lead “${form.businessName}” has been updated.`,
        variant: 'success',
      });

      navigate('/leads');
    } catch (err: any) {
      setError(err.message || 'Failed to update lead');
      toast({
        title: 'Error updating lead',
        description: err.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  }, [form, duplicateMatch, showDuplicateWarning, toast, navigate, id]);

  const isUpdating = isSubmitting;
  const submitButtonText = isUpdating ? 'Updating...' : 'Update Lead';
  const submitButtonClass = 'w-full py-3 px-4 font-display text-[14px] font-medium transition-colors';

  if (!id || isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <h1 className="font-display text-[22px] leading-none text-ink">Edit Lead</h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
                <header className="border-b border-border-strong bg-surface/95">
        <div className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between">
          <h1 className="font-display text-[22px] leading-none text-ink">
            {form.businessName ? `Edit: ${form.businessName}` : 'Edit Lead'}
          </h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-5 md:p-8">
        <Card padding="sm">
          <form onSubmit={handleSubmit} className="p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="businessName" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Business Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="businessName"
                  name="businessName"
                  value={form.businessName}
                  onChange={handleInputChange}
                  placeholder="e.g. ABC Technologies Pvt Ltd"
                  required
                />
                {error?.includes('businessName') && (
                  <p className="mt-2 text-sm text-red-600">Business name is required</p>
                )}
              </div>
              <div>
                <label htmlFor="website" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Website
                </label>
                <Input
                  id="website"
                  name="website"
                  value={form.website}
                  onChange={(e) => {
                    handleWebsiteChange(e.target.value);
                  }}
                  placeholder="e.g. https://abctech.com/"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="industry" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Industry
                </label>
                <Select value={form.industry} onValueChange={(value) => setForm((prev) => ({
                  ...prev,
                  industry: value as string,
                }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select industry" className="text-muted" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Select industry</SelectItem>
                    <SelectItem value="Technology">Technology</SelectItem>
                    <SelectItem value="Finance">Finance</SelectItem>
                    <SelectItem value="Healthcare">Healthcare</SelectItem>
                    <SelectItem value="Manufacturing">Manufacturing</SelectItem>
                    <SelectItem value="Retail">Retail</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label htmlFor="location" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Location
                </label>
                <Select value={form.location} onValueChange={(value) => setForm((prev) => ({
                  ...prev,
                  location: value as string,
                }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select location" className="text-muted" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Select location</SelectItem>
                    <SelectItem value="New York">New York</SelectItem>
                    <SelectItem value="London">London</SelectItem>
                    <SelectItem value="San Francisco">San Francisco</SelectItem>
                    <SelectItem value="Berlin">Berlin</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label htmlFor="description" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                Description
              </label>
              <Textarea
                id="description"
                name="description"
                value={form.description}
                onChange={handleInputChange}
                placeholder="Enter a description of the business..."
              />
            </div>
            <div>
              <label htmlFor="status" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                Status
              </label>
              <Select value={form.status} onValueChange={(value) => setForm((prev) => ({
                ...prev,
                status: value as string,
              }))}>
                <SelectTrigger>
                  <SelectValue placeholder="NEW" className="text-muted" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEW">NEW</SelectItem>
                  <SelectItem value="RESEARCHING">RESEARCHING</SelectItem>
                  <SelectItem value="REVIEWED">REVIEWED</SelectItem>
                  <SelectItem value="CONTACTED">CONTACTED</SelectItem>
                  <SelectItem value="FOLLOW_UP_REQUIRED">FOLLOW_UP_REQUIRED</SelectItem>
                  <SelectItem value="CONVERTED">CONVERTED</SelectItem>
                  <SelectItem value="NOT_RELEVANT">NOT_RELEVANT</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {duplicateVisible && duplicateMatch && (
              <div className="rounded-lg border border-warning/30 bg-warning/10 p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-medium text-warning">Potential duplicate</span>
                      <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning">
                        {duplicateMatch.matchType}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm text-ink">
                        A lead that looks similar to <strong>“{duplicateMatch.businessName}”</strong> already exists.
                      </p>
                      {duplicateMatch.website && (
                        <p className="text-sm text-muted">
                          Website:{' '}
                          {safeExternalUrl(duplicateMatch.website) ? (
                            <a href={safeExternalUrl(duplicateMatch.website)} target="_blank" rel="noopener noreferrer" className="text-primary hover underline">{duplicateMatch.website}</a>
                          ) : (
                            <span>{duplicateMatch.website}</span>
                          )}
                        </p>
                      )}
                      {duplicateMatch.industry && (
                        <p className="text-sm text-muted">Industry: {duplicateMatch.industry}</p>
                      )}
                      {duplicateMatch.location && (
                        <p className="text-sm text-muted">Location: {duplicateMatch.location}</p>
                      )}
                      {duplicateMatch.reason && (
                        <p className="text-sm text-muted">{duplicateMatch.reason}</p>
                      )}
                    </div>
                    <p className="mt-3 text-sm text-muted">
                      If this is a different business, continue. Otherwise close this form and review the existing lead.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || !form.businessName}
              className={submitButtonClass}
            >
              {submitButtonText}
            </button>
          </form>
        </Card>
      </main>
    </div>
  );
}