import "server-only";

import type { AuditSeverity, Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type RecordAuditEventInput = {
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  severity?: AuditSeverity;
  metadata?: Prisma.InputJsonValue;
};

export function toAuditMetadata(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function recordAuditEvent(input: RecordAuditEventInput) {
  return prisma.auditEvent.create({
    data: {
      actorUserId: input.actorUserId,
      actorEmail: input.actorEmail,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      severity: input.severity,
      metadata: input.metadata,
    },
  });
}
