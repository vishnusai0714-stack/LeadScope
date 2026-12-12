import type { ClassValue } from 'clsx';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Return a safe http(s) URL, or undefined for unsafe or malformed values. */
export function safeExternalUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export const LEAD_STATUS_LABELS: Record<string, string> = {
  NEW: 'New',
  RESEARCHING: 'Researching',
  REVIEWED: 'Reviewed',
  CONTACTED: 'Contacted',
  FOLLOW_UP_REQUIRED: 'Follow-up Required',
  CONVERTED: 'Converted',
  NOT_RELEVANT: 'Not Relevant',
};

export function leadStatusLabel(status: string): string {
  return LEAD_STATUS_LABELS[status] ?? status;
}

export function leadStatusClass(status: string): string {
  switch (status) {
    case 'NEW':
      return 'bg-status-new/10 text-status-new border-status-new/30';
    case 'RESEARCHING':
      return 'bg-status-researching/10 text-status-researching border-status-researching/30';
    case 'REVIEWED':
      return 'bg-status-reviewed/10 text-status-reviewed border-status-reviewed/30';
    case 'CONTACTED':
      return 'bg-status-contacted/10 text-status-contacted border-status-contacted/30';
    case 'FOLLOW_UP_REQUIRED':
      return 'bg-status-follow-up/10 text-status-follow-up border-status-follow-up/30';
    case 'CONVERTED':
      return 'bg-status-converted/10 text-status-converted border-status-converted/30';
    case 'NOT_RELEVANT':
      return 'bg-status-not-relevant/10 text-status-not-relevant border-status-not-relevant/30';
    default:
      return 'text-muted border-border-strong';
  }
}
