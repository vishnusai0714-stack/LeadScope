export type SourceType =
  | 'COMPANY_WEBSITE'
  | 'LINKEDIN'
  | 'BUSINESS_DIRECTORY'
  | 'SEARCH_ENGINE'
  | 'SOCIAL_MEDIA'
  | 'NEWS_ARTICLE'
  | 'REFERRAL'
  | 'OTHER';

export type VerificationStatus = 'UNVERIFIED' | 'VERIFIED' | 'NEEDS_REVIEW';

export type NoteType =
  | 'GENERAL'
  | 'BUSINESS_OVERVIEW'
  | 'WEBSITE_OBSERVATION'
  | 'TECHNOLOGY_OBSERVATION'
  | 'SERVICE_OPPORTUNITY'
  | 'VERIFICATION_REQUIRED';

export type ServiceConfidence = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ResearchUser {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'RESEARCHER';
}

export interface LeadSource {
  id: string;
  leadId: string;
  sourceName: string;
  sourceType: SourceType;
  sourceUrl: string | null;
  description: string | null;
  researchedAt: string;
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  verifiedById: string | null;
  createdById: string;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: ResearchUser;
  verifiedBy: ResearchUser | null;
}

export interface ResearchNote {
  id: string;
  leadId: string;
  title: string;
  content: string;
  noteType: NoteType;
  verificationStatus: VerificationStatus;
  createdById: string;
  updatedById: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: ResearchUser;
  updatedBy: ResearchUser | null;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeadService {
  id: string;
  leadId: string;
  serviceCategoryId: string;
  assessment: string | null;
  confidence: ServiceConfidence;
  verificationStatus: VerificationStatus;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  createdBy: ResearchUser;
  serviceCategory: ServiceCategory;
}

export interface ResearchSummary {
  leadId: string;
  totalSources: number;
  verifiedSources: number;
  unverifiedSources: number;
  sourcesNeedingReview: number;
  totalNotes: number;
  notesRequiringVerification: number;
  assignedServiceCategories: number;
  verifiedServiceCategories: number;
  lastResearchActivity: string | null;
}

export type ResearchActivityAction =
  | 'SOURCE_CREATED'
  | 'SOURCE_UPDATED'
  | 'SOURCE_VERIFIED'
  | 'SOURCE_ARCHIVED'
  | 'NOTE_CREATED'
  | 'NOTE_UPDATED'
  | 'NOTE_ARCHIVED'
  | 'SERVICE_ASSIGNED'
  | 'SERVICE_UPDATED'
  | 'SERVICE_REMOVED'
  | 'STATUS_CHANGED'
  | 'PRIORITY_CHANGED'
  | 'FOLLOW_UP_CREATED'
  | 'FOLLOW_UP_UPDATED'
  | 'FOLLOW_UP_COMPLETED'
  | 'FOLLOW_UP_CANCELLED'
  | 'FOLLOW_UP_ARCHIVED'
  | 'FOLLOW_UP_RESTORED';

export interface ResearchActivityItem {
  id: string;
  kind: 'SOURCE' | 'NOTE' | 'SERVICE' | 'STATUS' | 'PRIORITY' | 'FOLLOW_UP';
  action: ResearchActivityAction;
  label: string;
  detail: string | null;
  actorEmail: string | null;
  occurredAt: string;
}

export const SOURCE_TYPES: SourceType[] = [
  'COMPANY_WEBSITE',
  'LINKEDIN',
  'BUSINESS_DIRECTORY',
  'SEARCH_ENGINE',
  'SOCIAL_MEDIA',
  'NEWS_ARTICLE',
  'REFERRAL',
  'OTHER',
];

export const NOTE_TYPES: NoteType[] = [
  'GENERAL',
  'BUSINESS_OVERVIEW',
  'WEBSITE_OBSERVATION',
  'TECHNOLOGY_OBSERVATION',
  'SERVICE_OPPORTUNITY',
  'VERIFICATION_REQUIRED',
];

export const CONFIDENCE_LEVELS: ServiceConfidence[] = ['LOW', 'MEDIUM', 'HIGH'];

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  COMPANY_WEBSITE: 'Company website',
  LINKEDIN: 'LinkedIn',
  BUSINESS_DIRECTORY: 'Business directory',
  SEARCH_ENGINE: 'Search engine',
  SOCIAL_MEDIA: 'Social media',
  NEWS_ARTICLE: 'News article',
  REFERRAL: 'Referral',
  OTHER: 'Other',
};

export const NOTE_TYPE_LABELS: Record<NoteType, string> = {
  GENERAL: 'General',
  BUSINESS_OVERVIEW: 'Business overview',
  WEBSITE_OBSERVATION: 'Website observation',
  TECHNOLOGY_OBSERVATION: 'Technology observation',
  SERVICE_OPPORTUNITY: 'Service opportunity',
  VERIFICATION_REQUIRED: 'Verification required',
};

export const CONFIDENCE_LABELS: Record<ServiceConfidence, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  UNVERIFIED: 'Unverified',
  VERIFIED: 'Verified',
  NEEDS_REVIEW: 'Needs review',
};

export function verificationLabel(status: VerificationStatus | string): string {
  return VERIFICATION_LABELS[status as VerificationStatus] ?? String(status);
}

export function sourceTypeLabel(type: SourceType | string): string {
  return SOURCE_TYPE_LABELS[type as SourceType] ?? String(type);
}

export function noteTypeLabel(type: NoteType | string): string {
  return NOTE_TYPE_LABELS[type as NoteType] ?? String(type);
}

export function confidenceLabel(confidence: ServiceConfidence | string): string {
  return CONFIDENCE_LABELS[confidence as ServiceConfidence] ?? String(confidence);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "Today", "Yesterday" or a short date, based on the user's local day. */
export function formatActivityDate(value: string): string {
  const date = new Date(value);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  if (startOfDate === startOfToday) return 'Today';
  if (startOfDate === startOfToday - dayMs) return 'Yesterday';
  return formatDate(date);
}

export function canManageRecord(
  record: { createdById: string },
  user: { id: string; role: string } | null,
): boolean {
  if (!user) return false;
  return user.role === 'ADMIN' || record.createdById === user.id;
}

/** Standard categories keep a stable order in the UI. */
export const CATEGORY_SLUGS = [
  'website-development',
  'ui-ux-design',
  'software-development',
  'ai-solutions',
];

export function sortCategories(categories: ServiceCategory[]): ServiceCategory[] {
  return [...categories].sort(
    (a, b) => CATEGORY_SLUGS.indexOf(a.slug) - CATEGORY_SLUGS.indexOf(b.slug),
  );
}
