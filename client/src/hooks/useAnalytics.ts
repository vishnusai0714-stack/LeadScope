import { useCallback, useEffect, useState } from 'react';
import { api, ApiErrorClass } from '../lib/api.js';
import {
  analyticsQuery,
  type AnalyticsFilterOptions,
  type AnalyticsFilters,
  type FollowUpAnalytics,
  type KpiOverview,
  type LeadAnalytics,
  type PipelineAnalytics,
  type ResearchAnalytics,
} from '../lib/analytics.js';

export interface AnalyticsBundle {
  overview: KpiOverview;
  leads: LeadAnalytics;
  pipeline: PipelineAnalytics;
  followUps: FollowUpAnalytics;
  research: ResearchAnalytics;
}

export function useAnalytics(filters: AnalyticsFilters) {
  const [data, setData] = useState<AnalyticsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    const query = analyticsQuery(filters);
    setLoading(true);
    setError(null);
    setData(null);

    async function load() {
      try {
        const [overview, leads, pipeline, followUps, research] = await Promise.all([
          api.get<KpiOverview>(`/analytics/overview?${query}`),
          api.get<LeadAnalytics>(`/analytics/leads?${query}`),
          api.get<PipelineAnalytics>(`/analytics/pipeline?${query}`),
          api.get<FollowUpAnalytics>(`/analytics/follow-ups?${query}`),
          api.get<ResearchAnalytics>(`/analytics/research?${query}`),
        ]);
        if (cancelled) return;
        setData({
          overview: overview.data,
          leads: leads.data,
          pipeline: pipeline.data,
          followUps: followUps.data,
          research: research.data,
        });
      } catch (err: unknown) {
        if (cancelled) return;
        setError(
          err instanceof ApiErrorClass
            ? err.message
            : 'Could not load analytics. Please try again.',
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [filters, reloadToken]);

  return { data, loading, error, reload };
}

export function useAnalyticsFilterOptions() {
  const [options, setOptions] = useState<AnalyticsFilterOptions | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<AnalyticsFilterOptions>('/analytics/filters')
      .then((response) => {
        if (!cancelled) setOptions(response.data);
      })
      .catch(() => {
        if (!cancelled) setOptions(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return options;
}
