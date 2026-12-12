import { Flag } from 'lucide-react';
import { cn } from '../../lib/utils.js';
import { priorityLabel, priorityPillClass } from '../../lib/pipeline.js';

export function PriorityBadge({
  priority,
  className,
}: {
  priority: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        priorityPillClass(priority),
        className,
      )}
      aria-label={`Priority: ${priorityLabel(priority)}`}
    >
      <Flag className="h-3 w-3" aria-hidden="true" />
      {priorityLabel(priority)}
    </span>
  );
}
