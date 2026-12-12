import { cn } from '../../lib/utils.ts';
import { leadStatusLabel, leadStatusClass } from '../../lib/utils.ts';

export function LeadStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        leadStatusClass(status),
      )}
      aria-label={`Status: ${leadStatusLabel(status)}`}
    >
      {leadStatusLabel(status)}
    </span>
  );
}
