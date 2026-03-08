import { Prisma } from '@prisma/client';
import type { OperationType, PrismaClient } from '@prisma/client';

export class OrchestrationRequestRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async createPending(input: {
    idempotencyKey?: string;
    operationType: OperationType;
    payloadJson: Prisma.InputJsonValue;
    requestedBy: string;
  }) {
    return this.prisma.orchestrationRequest.create({
      data: {
        idempotencyKey: input.idempotencyKey ?? null,
        operationType: input.operationType,
        payloadJson: input.payloadJson,
        requestedBy: input.requestedBy,
        status: 'PENDING'
      }
    });
  }

  public async findByIdempotencyKey(
    idempotencyKey: string,
    operationType: OperationType
  ) {
    return this.prisma.orchestrationRequest.findFirst({
      where: {
        idempotencyKey,
        operationType
      }
    });
  }

  public async markCompleted(id: string, resultJson: Prisma.InputJsonValue) {
    return this.prisma.orchestrationRequest.update({
      data: {
        resultJson,
        status: 'COMPLETED'
      },
      where: {
        id
      }
    });
  }

  public async markPending(id: string) {
    return this.prisma.orchestrationRequest.update({
      data: {
        resultJson: Prisma.DbNull,
        status: 'PENDING'
      },
      where: {
        id
      }
    });
  }

  public async markFailed(id: string, resultJson: Prisma.InputJsonValue) {
    return this.prisma.orchestrationRequest.update({
      data: {
        resultJson,
        status: 'FAILED'
      },
      where: {
        id
      }
    });
  }
}
