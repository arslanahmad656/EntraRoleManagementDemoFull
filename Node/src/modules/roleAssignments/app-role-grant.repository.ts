import type { PrismaClient } from '@prisma/client';

export interface PersistAppRoleGrantInput {
  entraUserId: string;
  grantedAt: Date;
  lastVerifiedAt: Date;
  targetAppObjectId: string;
  targetAppRoleId: string;
  targetAppRoleValue: string;
}

export class AppRoleGrantRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async findByEntraUserId(entraUserId: string) {
    return this.prisma.appRoleGrant.findMany({
      orderBy: {
        targetAppRoleValue: 'asc'
      },
      where: {
        entraUserId
      }
    });
  }

  public async upsertMany(inputs: PersistAppRoleGrantInput[]): Promise<void> {
    for (const input of inputs) {
      await this.prisma.appRoleGrant.upsert({
        create: input,
        update: {
          lastVerifiedAt: input.lastVerifiedAt,
          targetAppRoleValue: input.targetAppRoleValue
        },
        where: {
          entraUserId_targetAppObjectId_targetAppRoleId: {
            entraUserId: input.entraUserId,
            targetAppObjectId: input.targetAppObjectId,
            targetAppRoleId: input.targetAppRoleId
          }
        }
      });
    }
  }
}
