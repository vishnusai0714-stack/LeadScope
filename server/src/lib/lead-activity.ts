import type { Prisma } from '../generated/prisma/client.js';

export type LeadActivityKind = 'STATUS' | 'PRIORITY' | 'FOLLOW_UP';

type ActivityDb = Pick<Prisma.TransactionClient, 'auditLog'>;

export interface LeadActivityInput {
  leadId: string;
  userId: string;
  action: string;
  kind: LeadActivityKind;
  label: string;
  detail?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Pipeline events use the existing audit log under the `lead_activity` entity.
 * The Lead Details activity endpoint merges this with `lead_research`.
 */
export async function logLeadActivity(
  db: ActivityDb,
  input: LeadActivityInput,
): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      entity: 'lead_activity',
      entityId: input.leadId,
      metadata: {
        kind: input.kind,
        label: input.label,
        detail: input.detail ?? null,
        ...(input.metadata ?? {}),
      },
    },
  });
}
