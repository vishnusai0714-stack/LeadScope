import { ShieldCheck, ShieldAlert, CircleDashed } from 'lucide-react';
import { cn } from '../../lib/utils.js';
import { verificationLabel, type VerificationStatus } from '../../lib/research.js';

const STYLES: Record<VerificationStatus, string> = {
  VERIFIED: 'border-accent/30 bg-accent/10 text-accent',
  NEEDS_REVIEW: 'border-warning/30 bg-warning/10 text-warning',
  UNVERIFIED: 'border-border-strong bg-surface-strong/60 text-muted',
};

const ICONS = {
  VERIFIED: ShieldCheck,
  NEEDS_REVIEW: ShieldAlert,
  UNVERIFIED: CircleDashed,
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const Icon = ICONS[status] ?? ICONS.UNVERIFIED;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        STYLES[status] ?? STYLES.UNVERIFIED,
      )}
      aria-label={`Verification: ${verificationLabel(status)}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {verificationLabel(status)}
    </span>
  );
}
