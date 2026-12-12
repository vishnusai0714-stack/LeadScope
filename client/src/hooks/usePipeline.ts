import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiErrorClass } from '../lib/api.js';
import type {
  FollowUp,
  PipelineData,
  StatusHistoryEntry,
  WorkflowUser,
} from '../lib/pipeline.js';

export function usePipeline() {
  const [data, setData] = useState<PipelineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const loadedOnce = useRef(false);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    if (!loadedOnce.current) setLoading(true);
    setError(null);

    async function load() {
      try {
        const response = await api.get<{ pipeline: PipelineData }>('/pipeline');
        if (cancelled) return;
        setData(response.data.pipeline);
        loadedOnce.current = true;
      } catch (err: unknown) {
        if (cancelled) return;
        setError(err instanceof ApiErrorClass ? err.message : 'Could not load the pipeline.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  return { data, loading, error, reload };
}

export interface LeadWorkflowData {
  followUps: FollowUp[];
  history: StatusHistoryEntry[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useLeadWorkflow(leadId: string | undefined): LeadWorkflowData {
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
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
        const [followUpsResponse, historyResponse] = await Promise.all([
          api.get<{ followUps: FollowUp[] }>(`/leads/${leadId}/follow-ups?includeArchived=true`),
          api.get<{ history: StatusHistoryEntry[] }>(`/leads/${leadId}/status-history`),
        ]);
        if (cancelled) return;
        setFollowUps(followUpsResponse.data.followUps ?? []);
        setHistory(historyResponse.data.history ?? []);
        loadedOnce.current = true;
      } catch (err: unknown) {
        if (cancelled) return;
        setError(err instanceof ApiErrorClass ? err.message : 'Could not load follow-ups.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [leadId, reloadToken]);

  return { followUps, history, loading, error, reload };
}

export function useAssignees() {
  const [assignees, setAssignees] = useState<WorkflowUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await api.get<{ users: WorkflowUser[] }>('/follow-ups/assignees');
        if (!cancelled) setAssignees(response.data.users ?? []);
      } catch {
        if (!cancelled) setAssignees([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { assignees, loading };
}
