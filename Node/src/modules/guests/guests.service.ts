import { OperationType } from '@prisma/client';
import type { Prisma } from '@prisma/client';

import type { AppConfig } from '../../config/env';
import {
  ConflictError,
  NotFoundError,
  RedemptionResetFailedError,
  ValidationError
} from '../../shared/errors/errors';
import {
  asError,
  stableJsonStringify,
  uniqueStrings
} from '../../shared/utils';
import type { AuditService } from '../audit/audit.service';
import type { GraphDirectoryAdapter, GraphUser } from '../graph/graph.types';
import type { OrchestrationRequestRepository } from '../orchestration-requests.repository';
import type { RoleAssignmentsService } from '../roleAssignments/role-assignments.service';
import type { AppRoleGrantRepository } from '../roleAssignments/app-role-grant.repository';
import {
  determineInviteOperation,
  normalizeInvitationStatus
} from './guest-normalizer';
import type { GuestLinkageRepository } from './guest-linkage.repository';
import type {
  GetGuestByEmailResponse,
  InviteGuestRequest,
  InviteGuestResponse,
  RedriveGuestResponse
} from './guests.types';

export class GuestsService {
  public constructor(
    private readonly appRoleGrantRepository: AppRoleGrantRepository,
    private readonly auditService: AuditService,
    private readonly config: AppConfig,
    private readonly graphDirectory: GraphDirectoryAdapter,
    private readonly guestLinkageRepository: GuestLinkageRepository,
    private readonly orchestrationRequestRepository: OrchestrationRequestRepository,
    private readonly roleAssignmentsService: RoleAssignmentsService
  ) {}

  public async inviteGuest(
    input: InviteGuestRequest & {
      correlationId: string;
      requestedBy: string;
    }
  ): Promise<InviteGuestResponse> {
    const payload = {
      displayName: input.displayName?.trim() || undefined,
      email: input.email.trim().toLowerCase(),
      redirectUrl: input.redirectUrl ?? this.config.INVITE_REDIRECT_URL,
      roleValues: uniqueStrings(input.roleValues).sort((left, right) =>
        left.localeCompare(right)
      ),
      sendInvitationMessage: input.sendInvitationMessage
    };

    const trackedOperation = await this.beginTrackedOperation({
      correlationId: input.correlationId,
      idempotencyKey: input.idempotencyKey,
      operationType: OperationType.INVITE_GUEST,
      payload,
      requestedBy: input.requestedBy
    });

    try {
      const existingUser = await this.graphDirectory.findUserByEmail(
        payload.email,
        input.correlationId
      );
      const operationTimestamp = new Date();
      let invitationCreated = false;
      let invitedUserEmail = payload.email;
      let user: GraphUser;

      if (!existingUser) {
        const invitation = await this.graphDirectory.createInvitation(
          {
            displayName: payload.displayName,
            email: payload.email,
            redirectUrl: payload.redirectUrl,
            sendInvitationMessage: payload.sendInvitationMessage
          },
          input.correlationId
        );

        invitationCreated = true;
        invitedUserEmail = invitation.invitedUserEmailAddress;
        user = invitation.invitedUser;
      } else {
        if ((existingUser.userType ?? '').toLowerCase() !== 'guest') {
          throw new ValidationError(
            `Microsoft Entra already contains ${payload.email} as a ${existingUser.userType ?? 'non-guest'} user.`
          );
        }

        user = existingUser;
      }

      const roleAssignments =
        await this.roleAssignmentsService.ensureAssignments({
          correlationId: input.correlationId,
          entraUserId: user.id,
          requestedBy: input.requestedBy,
          roleValues: payload.roleValues
        });

      await this.guestLinkageRepository.upsertFromGraph({
        externalEmail: payload.email,
        graphUser: user,
        invitedUserEmail,
        ...(invitationCreated
          ? { lastInvitationSentAt: operationTimestamp }
          : {})
      });

      const response: InviteGuestResponse = {
        alreadyAssignedRoles: roleAssignments.alreadyAssignedRoles,
        assignedRoles: roleAssignments.addedRoles,
        entraUserId: user.id,
        invitationStatus: normalizeInvitationStatus(user.externalUserState),
        operation: determineInviteOperation({
          addedRoleCount: roleAssignments.addedRoles.length,
          alreadyAssignedRoleCount: roleAssignments.alreadyAssignedRoles.length,
          invitationCreated
        })
      };

      await this.auditService.record({
        correlationId: input.correlationId,
        eventType: 'guest.invite_processed',
        payloadJson: {
          email: payload.email,
          entraUserId: user.id,
          operation: response.operation,
          requestedBy: input.requestedBy,
          roleValues: payload.roleValues
        },
        severity: 'info'
      });

      await trackedOperation.complete(response);
      return response;
    } catch (error) {
      await trackedOperation.fail(error);
      throw error;
    }
  }

  public async redriveGuest(input: {
    correlationId: string;
    entraUserId: string;
    redirectUrl?: string;
    requestedBy: string;
    sendInvitationMessage?: boolean;
  }): Promise<RedriveGuestResponse> {
    const payload = {
      entraUserId: input.entraUserId,
      redirectUrl: input.redirectUrl ?? this.config.INVITE_REDIRECT_URL,
      sendInvitationMessage: input.sendInvitationMessage ?? true
    };

    const trackedOperation = await this.beginTrackedOperation({
      correlationId: input.correlationId,
      operationType: OperationType.REDRIVE_GUEST,
      payload,
      requestedBy: input.requestedBy
    });

    try {
      const user = await this.graphDirectory.getUserById(
        input.entraUserId,
        input.correlationId
      );

      if (!user) {
        throw new NotFoundError(
          `Guest user ${input.entraUserId} was not found in Microsoft Entra.`
        );
      }

      if ((user.userType ?? '').toLowerCase() !== 'guest') {
        throw new ValidationError(
          `User ${input.entraUserId} is not a guest user and cannot be redriven.`
        );
      }

      const externalEmail = resolveGuestEmail(user);
      const redriveTimestamp = new Date();

      let refreshedUser: GraphUser;

      try {
        const invitation = await this.graphDirectory.createInvitation(
          {
            displayName: user.displayName ?? undefined,
            email: externalEmail,
            invitedUserId: user.id,
            redirectUrl: payload.redirectUrl,
            resetRedemption: true,
            sendInvitationMessage: payload.sendInvitationMessage
          },
          input.correlationId
        );

        refreshedUser = invitation.invitedUser;
      } catch (error) {
        throw new RedemptionResetFailedError(
          `Failed to reset guest redemption for ${input.entraUserId}: ${asError(error).message}`,
          {
            entraUserId: input.entraUserId
          }
        );
      }

      await this.guestLinkageRepository.upsertFromGraph({
        externalEmail,
        graphUser: refreshedUser,
        invitedUserEmail: externalEmail,
        lastInvitationSentAt: redriveTimestamp,
        lastRedriveAt: redriveTimestamp
      });

      const response: RedriveGuestResponse = {
        email: externalEmail,
        entraUserId: refreshedUser.id,
        externalUserState: refreshedUser.externalUserState ?? null,
        externalUserStateChangeDateTime:
          refreshedUser.externalUserStateChangeDateTime ?? null,
        invitationStatus: normalizeInvitationStatus(
          refreshedUser.externalUserState
        ),
        redrivenAt: redriveTimestamp.toISOString()
      };

      await this.auditService.record({
        correlationId: input.correlationId,
        eventType: 'guest.redrive_processed',
        payloadJson: {
          email: externalEmail,
          entraUserId: refreshedUser.id,
          requestedBy: input.requestedBy
        },
        severity: 'warn'
      });

      await trackedOperation.complete(response);
      return response;
    } catch (error) {
      await trackedOperation.fail(error);
      throw error;
    }
  }

  public async getGuestByEmail(input: {
    correlationId: string;
    email: string;
  }): Promise<GetGuestByEmailResponse> {
    const email = input.email.trim().toLowerCase();
    const user = await this.graphDirectory.findUserByEmail(
      email,
      input.correlationId
    );

    if (!user) {
      throw new NotFoundError(
        `Guest user ${email} was not found in Microsoft Entra.`
      );
    }

    const linkage = await this.guestLinkageRepository.upsertFromGraph({
      externalEmail: email,
      graphUser: user
    });
    const [cachedRoleGrants, currentRoleAssignments] = await Promise.all([
      this.appRoleGrantRepository.findByEntraUserId(user.id),
      this.roleAssignmentsService.listCurrentAssignments(
        user.id,
        input.correlationId
      )
    ]);

    return {
      currentRoleAssignments,
      guest: user,
      invitationStatus: normalizeInvitationStatus(user.externalUserState),
      localMetadata: {
        cachedRoleGrants: cachedRoleGrants.map((grant) => ({
          grantedAt: grant.grantedAt.toISOString(),
          lastVerifiedAt: grant.lastVerifiedAt.toISOString(),
          targetAppObjectId: grant.targetAppObjectId,
          targetAppRoleId: grant.targetAppRoleId,
          targetAppRoleValue: grant.targetAppRoleValue
        })),
        linkage: linkage
          ? {
              createdAt: linkage.createdAt.toISOString(),
              externalEmail: linkage.externalEmail,
              lastInvitationSentAt:
                linkage.lastInvitationSentAt?.toISOString() ?? null,
              lastRedriveAt: linkage.lastRedriveAt?.toISOString() ?? null,
              updatedAt: linkage.updatedAt.toISOString()
            }
          : null
      }
    };
  }

  private async beginTrackedOperation(input: {
    correlationId: string;
    idempotencyKey?: string;
    operationType: OperationType;
    payload: Record<string, unknown>;
    requestedBy: string;
  }): Promise<{
    complete: (result: unknown) => Promise<void>;
    fail: (error: unknown) => Promise<void>;
  }> {
    let requestRecord;

    if (input.idempotencyKey) {
      const existingRequest =
        await this.orchestrationRequestRepository.findByIdempotencyKey(
          input.idempotencyKey,
          input.operationType
        );

      if (existingRequest) {
        if (
          stableJsonStringify(existingRequest.payloadJson) !==
          stableJsonStringify(input.payload)
        ) {
          throw new ConflictError(
            'The provided idempotency key was already used with a different payload.'
          );
        }

        if (existingRequest.status === 'PENDING') {
          throw new ConflictError(
            'The provided idempotency key is already in progress.'
          );
        }

        requestRecord = await this.orchestrationRequestRepository.markPending(
          existingRequest.id
        );
      }
    }

    if (!requestRecord) {
      requestRecord = await this.orchestrationRequestRepository.createPending({
        idempotencyKey: input.idempotencyKey,
        operationType: input.operationType,
        payloadJson: input.payload as Prisma.InputJsonValue,
        requestedBy: input.requestedBy
      });
    }

    return {
      complete: async (result) => {
        await this.orchestrationRequestRepository.markCompleted(
          requestRecord.id,
          result as Prisma.InputJsonValue
        );
      },
      fail: async (error) => {
        const errorCode =
          typeof (error as { code?: unknown })?.code === 'string'
            ? (error as { code: string }).code
            : 'operation_failed';
        await this.orchestrationRequestRepository.markFailed(requestRecord.id, {
          code: errorCode,
          correlationId: input.correlationId,
          message: asError(error).message
        } as Prisma.InputJsonValue);
      }
    };
  }
}

function resolveGuestEmail(user: GraphUser): string {
  const email =
    user.mail ??
    user.otherMails[0] ??
    user.identities.find(
      (identity) => typeof identity.issuerAssignedId === 'string'
    )?.issuerAssignedId ??
    null;

  if (!email) {
    throw new ValidationError(
      `Unable to determine an external email address for guest ${user.id}.`
    );
  }

  return email.toLowerCase();
}
