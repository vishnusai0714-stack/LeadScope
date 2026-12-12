import { useEffect, useState } from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { Button } from '../ui/button.js';
import {
  ANALYTICS_RANGES,
  LEAD_STATUS_OPTIONS,
  RANGE_LABELS,
  appliedRangeLabel,
  filterCount,
  statusLabel,
  type AnalyticsFilterOptions,
  type AnalyticsFilters,
  type AnalyticsRange,
} from '../../lib/analytics.js';
import { LEAD_PRIORITIES, FOLLOW_UP_STATUSES, PRIORITY_LABELS, FOLLOW_UP_STATUS_LABELS } from '../../lib/pipeline.js';

const inputClass =
  'h-9 w-full rounded-md border border-border-strong bg-surface px-2.5 text-[12px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';
const labelClass = 'mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-muted';

export function AnalyticsFiltersBar({
  filters,
  options,
  onChange,
}: {
  filters: AnalyticsFilters;
  options: AnalyticsFilterOptions | null;
  onChange: (filters: AnalyticsFilters) => void;
}) {
  const [rangeSelection, setRangeSelection] = useState<AnalyticsRange>(filters.range);
  const [customFrom, setCustomFrom] = useState(filters.from ?? '');
  const [customTo, setCustomTo] = useState(filters.to ?? '');
  const [customError, setCustomError] = useState<string | null>(null);

  useEffect(() => {
    setRangeSelection(filters.range);
    setCustomFrom(filters.from ?? '');
    setCustomTo(filters.to ?? '');
  }, [filters.range, filters.from, filters.to]);

  function selectRange(value: AnalyticsRange) {
    setRangeSelection(value);
    setCustomError(null);
    if (value !== 'custom') {
      onChange({ ...filters, range: value, from: undefined, to: undefined });
    }
  }

  function applyCustomRange() {
    if (!customFrom || !customTo) {
      setCustomError('Choose a start date and an end date.');
      return;
    }
    if (customFrom > customTo) {
      setCustomError('The start date must be before the end date.');
      return;
    }
    setCustomError(null);
    onChange({ ...filters, range: 'custom', from: customFrom, to: customTo });
  }

  function setFilter<K extends keyof AnalyticsFilters>(key: K, value: AnalyticsFilters[K]) {
    onChange({ ...filters, [key]: value || undefined });
  }

  function clear() {
    setRangeSelection('30d');
    setCustomFrom('');
    setCustomTo('');
    setCustomError(null);
    onChange({ range: '30d' });
  }

  const activeCount = filterCount(filters);

  return (
    <section className="rounded-xl border border-border-strong bg-surface p-4" aria-label="Analytics filters">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[12px] text-muted">
          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {appliedRangeLabel(filters)}
            {activeCount > 0 ? ` · ${activeCount} extra filter${activeCount === 1 ? '' : 's'}` : ''}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="px-2 text-[12px]"
          onClick={clear}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="analytics-range" className={labelClass}>
            Date range
          </label>
          <select
            id="analytics-range"
            className={inputClass}
            value={rangeSelection}
            onChange={(event) => selectRange(event.target.value as AnalyticsRange)}
          >
            {ANALYTICS_RANGES.map((range) => (
              <option key={range} value={range}>
                {RANGE_LABELS[range]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="analytics-industry" className={labelClass}>
            Industry
          </label>
          <select
            id="analytics-industry"
            className={inputClass}
            value={filters.industry ?? ''}
            onChange={(event) => setFilter('industry', event.target.value)}
          >
            <option value="">All industries</option>
            {(options?.industries ?? []).map((industry) => (
              <option key={industry} value={industry}>
                {industry}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="analytics-location" className={labelClass}>
            Location
          </label>
          <select
            id="analytics-location"
            className={inputClass}
            value={filters.location ?? ''}
            onChange={(event) => setFilter('location', event.target.value)}
          >
            <option value="">All locations</option>
            {(options?.locations ?? []).map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="analytics-status" className={labelClass}>
            Lead status
          </label>
          <select
            id="analytics-status"
            className={inputClass}
            value={filters.status ?? ''}
            onChange={(event) =>
              setFilter('status', event.target.value as AnalyticsFilters['status'])
            }
          >
            <option value="">All statuses</option>
            {LEAD_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="analytics-priority" className={labelClass}>
            Lead priority
          </label>
          <select
            id="analytics-priority"
            className={inputClass}
            value={filters.priority ?? ''}
            onChange={(event) =>
              setFilter('priority', event.target.value as AnalyticsFilters['priority'])
            }
          >
            <option value="">All priorities</option>
            {LEAD_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="analytics-service" className={labelClass}>
            Service category
          </label>
          <select
            id="analytics-service"
            className={inputClass}
            value={filters.serviceCategoryId ?? ''}
            onChange={(event) => setFilter('serviceCategoryId', event.target.value)}
          >
            <option value="">All categories</option>
            {(options?.serviceCategories ?? []).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="analytics-owner" className={labelClass}>
            Lead owner
          </label>
          <select
            id="analytics-owner"
            className={inputClass}
            value={filters.researcherId ?? ''}
            onChange={(event) => setFilter('researcherId', event.target.value)}
          >
            <option value="">All owners</option>
            {(options?.researchers ?? []).map((researcher) => (
              <option key={researcher.id} value={researcher.id}>
                {researcher.fullName || researcher.email}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="analytics-followup-status" className={labelClass}>
            Follow-up status
          </label>
          <select
            id="analytics-followup-status"
            className={inputClass}
            value={filters.followUpStatus ?? ''}
            onChange={(event) =>
              setFilter(
                'followUpStatus',
                event.target.value as AnalyticsFilters['followUpStatus'],
              )
            }
          >
            <option value="">All follow-up statuses</option>
            {FOLLOW_UP_STATUSES.map((status) => (
              <option key={status} value={status}>
                {FOLLOW_UP_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rangeSelection === 'custom' ? (
        <div className="mt-3 rounded-lg border border-border/70 bg-surface-strong/40 p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="analytics-from" className={labelClass}>
                Start date
              </label>
              <input
                id="analytics-from"
                type="date"
                className={inputClass}
                value={customFrom}
                max={customTo || undefined}
                onChange={(event) => setCustomFrom(event.target.value)}
              />
            </div>
            <div className="flex-1">
              <label htmlFor="analytics-to" className={labelClass}>
                End date
              </label>
              <input
                id="analytics-to"
                type="date"
                className={inputClass}
                value={customTo}
                min={customFrom || undefined}
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </div>
            <Button type="button" size="sm" onClick={applyCustomRange}>
              Apply range
            </Button>
          </div>
          {customError ? (
            <p className="mt-2 text-[12px] text-danger" role="alert">
              {customError}
            </p>
          ) : (
            <p className="mt-2 text-[11px] text-muted">
              Dates use UTC calendar days. The end date is included.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
