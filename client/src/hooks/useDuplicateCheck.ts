import { useState, useCallback } from 'react';
import { api } from '../lib/api.js';

export interface DuplicateMatch {
  id: string;
  businessName: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  matchType: 'exact' | 'domain' | 'similar';
  similarity: number;
  reason: string;
}

type DuplicateInfo = DuplicateMatch & {
  type?: string;
  existingBusinessName?: string;
  matchType?: 'exact' | 'domain' | 'similar';
};

function normalizeDuplicate(data: DuplicateInfo): DuplicateMatch {
  return {
    id: data.id ?? '',
    businessName: data.businessName || data.existingBusinessName || '',
    website: data.website ?? null,
    industry: data.industry ?? null,
    location: data.location ?? null,
    matchType: data.matchType ?? (data.type === 'domain' ? 'domain' : data.type === 'approximate' || data.type === 'similar' ? 'similar' : 'exact'),
    similarity: typeof data.similarity === 'number' ? data.similarity : 1,
    reason: data.reason ?? 'Similar business name or website found',
  };
}

interface UseDuplicateCheckOptions {
  businessName: string;
  website: string | undefined;
  userId?: string | undefined;
  leadId?: string | undefined; // For checking duplicates on update (exclude current lead)
  [key: string]: unknown;
}

export function useDuplicateCheck(
  _options: UseDuplicateCheckOptions,
) {
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<DuplicateMatch | null>(null);

  const checkDuplicate = useCallback(async (
    businessName: string,
    website: string | undefined,
    _userId: string | undefined,
    leadId: string | undefined,
  ) => {
    if (!businessName?.trim()) {
      setResult(null);
      return;
    }
    setIsChecking(true);
    setResult(null);

    try {
      const params = new URLSearchParams({ businessName });
      if (website) params.set('website', website);
      if (leadId) params.set('excludeLeadId', leadId);
      const response = await api.get<{ duplicate: DuplicateInfo | null }>(
        `/leads/check-duplicate?${params.toString()}`,
      );

      if (response.data.duplicate) {
        setResult(normalizeDuplicate(response.data.duplicate));
      } else {
        setResult(null);
      }
    } catch (err) {
      // No duplicate found or error - don't show warning
      setResult(null);
    } finally {
      setIsChecking(false);
    }
  }, []);

  const clearResult = useCallback(() => {
    setResult(null);
  }, []);

  return {
    isChecking,
    result,
    checkDuplicate,
    clearResult,
  };
}
