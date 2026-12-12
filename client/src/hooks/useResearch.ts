import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiErrorClass } from '../lib/api.js';
import {
  sortCategories,
  type LeadService,
  type LeadSource,
  type ResearchActivityItem,
  type ResearchNote,
  type ResearchSummary,
  type ServiceCategory,
} from '../lib/research.js';

export interface ResearchData {
  sources: LeadSource[];
  notes: ResearchNote[];
  services: LeadService[];
  categories: ServiceCategory[];
  summary: ResearchSummary | null;
  activity: ResearchActivityItem[];
}

const EMPTY: ResearchData = {
  sources: [],
  notes: [],
  services: [],
  categories: [],
  summary: null,
  activity: [],
};

export function useResearch(leadId: string | undefined) {
  const [data, setData] = useState<ResearchData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const loadedOnce = useRef(false);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  useEffect(() => {
    if (!leadId) return;
    let cancelled = false;

    if (!loadedOnce.current) setLoading(true);
    setError(null);

    async function load() {
      try {
        const [
          sourcesResponse,
          notesResponse,
          servicesResponse,
          categoriesResponse,
          summaryResponse,
          activityResponse,
        ] = await Promise.all([
          api.get<{ sources: LeadSource[] }>(`/leads/${leadId}/sources`),
          api.get<{ notes: ResearchNote[] }>(`/leads/${leadId}/notes`),
          api.get<{ services: LeadService[] }>(`/leads/${leadId}/services`),
          api.get<{ categories: ServiceCategory[] }>('/service-categories'),
          api.get<{ summary: ResearchSummary }>(`/leads/${leadId}/research-summary`),
          api.get<{ activity: ResearchActivityItem[] }>(`/leads/${leadId}/research-activity`),
        ]);

        if (cancelled) return;

        setData({
          sources: sourcesResponse.data.sources ?? [],
          notes: notesResponse.data.notes ?? [],
          services: servicesResponse.data.services ?? [],
          categories: sortCategories(categoriesResponse.data.categories ?? []),
          summary: summaryResponse.data.summary ?? null,
          activity: activityResponse.data.activity ?? [],
        });
        loadedOnce.current = true;
      } catch (err: unknown) {
        if (cancelled) return;
        setError(
          err instanceof ApiErrorClass
            ? err.message
            : 'Could not load research for this lead.',
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [leadId, reloadToken]);

  return {
    ...data,
    loading,
    error,
    reload,
  };
}
