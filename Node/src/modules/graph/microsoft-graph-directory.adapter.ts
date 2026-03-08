import type pino from 'pino';

import { UpstreamServiceError } from '../../shared/errors/errors';
import type { GraphClient } from './graph-client';
import type {
  AssignUserAppRoleInput,
  GraphAppRoleAssignment,
  GraphDirectoryAdapter,
  GraphInvitationResult,
  GraphServicePrincipal,
  GraphUser,
  InviteGuestInput
} from './graph.types';

const USER_SELECT =
  'id,displayName,mail,userPrincipalName,userType,externalUserState,externalUserStateChangeDateTime,otherMails,identities';

export class MicrosoftGraphDirectoryAdapter implements GraphDirectoryAdapter {
  public constructor(
    private readonly client: GraphClient,
    private readonly logger: pino.Logger
  ) {}

  public async findUserByEmail(
    email: string,
    correlationId: string
  ): Promise<GraphUser | null> {
    const escapedEmail = escapeODataString(email);
    const filters = [
      `mail eq '${escapedEmail}'`,
      `userPrincipalName eq '${escapedEmail}'`,
      `otherMails/any(c:c eq '${escapedEmail}')`,
      `identities/any(c:c/issuerAssignedId eq '${escapedEmail}')`
    ];

    for (const filter of filters) {
      try {
        const response = await this.client.request<{ value: unknown[] }>({
          consistencyLevel: 'eventual',
          correlationId,
          method: 'GET',
          path: `/users?$top=5&$select=${USER_SELECT}&$filter=${encodeURIComponent(filter)}`
        });

        const normalizedUsers = (response.value ?? []).map(normalizeGraphUser);
        const exactMatch =
          normalizedUsers.find((user) => matchesEmail(user, email)) ??
          normalizedUsers[0] ??
          null;

        if (exactMatch) {
          return exactMatch;
        }
      } catch (error) {
        this.logger.warn(
          {
            correlationId,
            email,
            err: error,
            filter
          },
          'Graph duplicate detection filter failed, continuing with fallback strategy'
        );
      }
    }

    return null;
  }

  public async getUserById(
    userId: string,
    correlationId: string
  ): Promise<GraphUser | null> {
    try {
      const response = await this.client.request<unknown>({
        correlationId,
        method: 'GET',
        path: `/users/${userId}?$select=${USER_SELECT}`
      });

      return normalizeGraphUser(response);
    } catch (error) {
      if (
        error instanceof UpstreamServiceError &&
        error.metadata?.statusCode === 404
      ) {
        return null;
      }

      throw error;
    }
  }

  public async createInvitation(
    input: InviteGuestInput,
    correlationId: string
  ): Promise<GraphInvitationResult> {
    const response = await this.client.request<{
      inviteRedeemUrl?: string | null;
      invitedUser?: unknown;
      invitedUserEmailAddress?: string;
    }>({
      body: {
        ...(input.displayName
          ? { invitedUserDisplayName: input.displayName }
          : {}),
        ...(input.invitedUserId
          ? { invitedUser: { id: input.invitedUserId } }
          : {}),
        inviteRedirectUrl: input.redirectUrl,
        invitedUserEmailAddress: input.email,
        resetRedemption: input.resetRedemption ?? false,
        sendInvitationMessage: input.sendInvitationMessage
      },
      correlationId,
      method: 'POST',
      path: '/invitations'
    });

    const invitedUserId =
      typeof response.invitedUser === 'object' &&
      response.invitedUser !== null &&
      'id' in response.invitedUser
        ? String((response.invitedUser as { id: unknown }).id)
        : undefined;

    const user =
      (invitedUserId
        ? await this.getUserById(invitedUserId, correlationId)
        : null) ?? (await this.findUserByEmail(input.email, correlationId));

    if (!user) {
      throw new UpstreamServiceError(
        'Graph invitation succeeded but the invited user could not be resolved.',
        {
          correlationId,
          email: input.email
        }
      );
    }

    return {
      inviteRedeemUrl: response.inviteRedeemUrl ?? null,
      invitedUser: user,
      invitedUserEmailAddress: response.invitedUserEmailAddress ?? input.email
    };
  }

  public async getServicePrincipalById(
    objectId: string,
    correlationId: string
  ): Promise<GraphServicePrincipal> {
    const response = await this.client.request<unknown>({
      correlationId,
      method: 'GET',
      path: `/servicePrincipals/${objectId}?$select=id,appId,displayName,appRoles`
    });

    return normalizeServicePrincipal(response);
  }

  public async listUserAppRoleAssignments(
    userId: string,
    correlationId: string
  ): Promise<GraphAppRoleAssignment[]> {
    const assignments = await this.client.listAll<unknown>({
      correlationId,
      method: 'GET',
      path: `/users/${userId}/appRoleAssignments?$select=id,appRoleId,resourceId,principalId,principalDisplayName,principalType,createdDateTime`
    });

    return assignments.map(normalizeAppRoleAssignment);
  }

  public async assignUserAppRole(
    input: AssignUserAppRoleInput,
    correlationId: string
  ): Promise<GraphAppRoleAssignment> {
    const response = await this.client.request<unknown>({
      body: {
        appRoleId: input.appRoleId,
        principalId: input.userId,
        resourceId: input.resourceId
      },
      correlationId,
      method: 'POST',
      path: `/users/${input.userId}/appRoleAssignments`
    });

    return normalizeAppRoleAssignment(response);
  }
}

function normalizeGraphUser(raw: unknown): GraphUser {
  const candidate = ensureObject(raw);

  return {
    displayName: getOptionalString(candidate.displayName),
    externalUserState: getOptionalString(candidate.externalUserState),
    externalUserStateChangeDateTime: getOptionalString(
      candidate.externalUserStateChangeDateTime
    ),
    id: getRequiredString(candidate.id, 'id'),
    identities: Array.isArray(candidate.identities)
      ? candidate.identities.map((identity) => {
          const normalized = ensureObject(identity);
          return {
            issuer: getOptionalString(normalized.issuer),
            issuerAssignedId: getOptionalString(normalized.issuerAssignedId),
            signInType: getOptionalString(normalized.signInType)
          };
        })
      : [],
    mail: getOptionalString(candidate.mail),
    otherMails: Array.isArray(candidate.otherMails)
      ? candidate.otherMails.filter(
          (value): value is string => typeof value === 'string'
        )
      : [],
    userPrincipalName: getOptionalString(candidate.userPrincipalName),
    userType: getOptionalString(candidate.userType)
  };
}

function normalizeServicePrincipal(raw: unknown): GraphServicePrincipal {
  const candidate = ensureObject(raw);
  const appRoles = Array.isArray(candidate.appRoles) ? candidate.appRoles : [];

  return {
    appId: getRequiredString(candidate.appId, 'appId'),
    appRoles: appRoles.map((role) => {
      const normalizedRole = ensureObject(role);
      return {
        allowedMemberTypes: Array.isArray(normalizedRole.allowedMemberTypes)
          ? normalizedRole.allowedMemberTypes.filter(
              (value): value is string => typeof value === 'string'
            )
          : [],
        description: getOptionalString(normalizedRole.description),
        displayName: getOptionalString(normalizedRole.displayName),
        id: getRequiredString(normalizedRole.id, 'id'),
        isEnabled: Boolean(normalizedRole.isEnabled),
        value: getOptionalString(normalizedRole.value)
      };
    }),
    displayName: getOptionalString(candidate.displayName),
    id: getRequiredString(candidate.id, 'id')
  };
}

function normalizeAppRoleAssignment(raw: unknown): GraphAppRoleAssignment {
  const candidate = ensureObject(raw);

  return {
    appRoleId: getRequiredString(candidate.appRoleId, 'appRoleId'),
    createdDateTime: getOptionalString(candidate.createdDateTime),
    id: getRequiredString(candidate.id, 'id'),
    principalDisplayName: getOptionalString(candidate.principalDisplayName),
    principalId: getRequiredString(candidate.principalId, 'principalId'),
    principalType: getOptionalString(candidate.principalType),
    resourceId: getRequiredString(candidate.resourceId, 'resourceId')
  };
}

function matchesEmail(user: GraphUser, email: string): boolean {
  const normalizedEmail = email.toLowerCase();
  const candidateEmails = [
    user.mail,
    user.userPrincipalName,
    ...user.otherMails,
    ...user.identities.map((identity) => identity.issuerAssignedId)
  ].filter((value): value is string => typeof value === 'string');

  return candidateEmails.some(
    (candidate) => candidate.toLowerCase() === normalizedEmail
  );
}

function ensureObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    throw new UpstreamServiceError(
      'Graph returned an unexpected payload shape.'
    );
  }

  return value as Record<string, unknown>;
}

function getRequiredString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new UpstreamServiceError(
      `Graph payload did not include a valid ${fieldName}.`
    );
  }

  return value;
}

function getOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function escapeODataString(value: string): string {
  return value.replaceAll("'", "''");
}
