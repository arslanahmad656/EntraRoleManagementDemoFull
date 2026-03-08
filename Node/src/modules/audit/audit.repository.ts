import type { Prisma, PrismaClient } from '@prisma/client';

export interface CreateAuditEventInput {
  correlationId: string;
  eventType: string;
  payloadJson: Prisma.InputJsonValue;
  severity: 'info' | 'warn' | 'error';
}

export class AuditRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async create(input: CreateAuditEventInput): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        correlationId: input.correlationId,
        eventType: input.eventType,
        payloadJson: input.payloadJson,
        severity: input.severity
      }
    });
  }
}
