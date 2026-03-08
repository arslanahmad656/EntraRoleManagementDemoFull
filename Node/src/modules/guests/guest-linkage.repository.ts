import type { PrismaClient } from '@prisma/client';

import type { GraphUser } from '../graph/graph.types';

export interface PersistGuestLinkageInput {
  externalEmail: string;
  graphUser: GraphUser;
  invitedUserEmail?: string | null;
  lastInvitationSentAt?: Date;
  lastRedriveAt?: Date;
}

export class GuestLinkageRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async findByEntraUserId(entraUserId: string) {
    return this.prisma.guestLinkage.findUnique({
      where: {
        entraUserId
      }
    });
  }

  public async findByExternalEmail(externalEmail: string) {
    return this.prisma.guestLinkage.findUnique({
      where: {
        externalEmail
      }
    });
  }

  public async upsertFromGraph(input: PersistGuestLinkageInput) {
    return this.prisma.guestLinkage.upsert({
      create: {
        entraUserId: input.graphUser.id,
        externalEmail: input.externalEmail,
        externalUserState: input.graphUser.externalUserState ?? null,
        externalUserStateChangeDateTime: input.graphUser
          .externalUserStateChangeDateTime
          ? new Date(input.graphUser.externalUserStateChangeDateTime)
          : null,
        invitedUserEmail:
          input.invitedUserEmail ?? input.graphUser.mail ?? null,
        lastInvitationSentAt: input.lastInvitationSentAt,
        lastRedriveAt: input.lastRedriveAt,
        userType: input.graphUser.userType ?? null
      },
      update: {
        externalEmail: input.externalEmail,
        externalUserState: input.graphUser.externalUserState ?? null,
        externalUserStateChangeDateTime: input.graphUser
          .externalUserStateChangeDateTime
          ? new Date(input.graphUser.externalUserStateChangeDateTime)
          : null,
        invitedUserEmail:
          input.invitedUserEmail ?? input.graphUser.mail ?? null,
        ...(input.lastInvitationSentAt
          ? { lastInvitationSentAt: input.lastInvitationSentAt }
          : {}),
        ...(input.lastRedriveAt ? { lastRedriveAt: input.lastRedriveAt } : {}),
        userType: input.graphUser.userType ?? null
      },
      where: {
        entraUserId: input.graphUser.id
      }
    });
  }
}
