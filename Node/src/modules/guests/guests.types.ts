import type { GraphUser } from '../graph/graph.types';

export interface InviteGuestRequest {
  displayName?: string;
  email: string;
  idempotencyKey?: string;
  redirectUrl?: string;
  roleValues: string[];
  sendInvitationMessage: boolean;
}

export interface RoleSummary {
  description?: string | null;
  displayName?: string | null;
  id: string;
  value: string;
}

export interface InviteGuestResponse {
  alreadyAssignedRoles: RoleSummary[];
  assignedRoles: RoleSummary[];
  entraUserId: string;
  invitationStatus: 'Accepted' | 'PendingAcceptance' | 'Unknown';
  operation:
    | 'AlreadyAssigned'
    | 'AlreadyExists'
    | 'Invited'
    | 'InvitedAndAssigned'
    | 'Updated';
}

export interface GetGuestByEmailResponse {
  currentRoleAssignments: RoleSummary[];
  guest: GraphUser;
  invitationStatus: 'Accepted' | 'PendingAcceptance' | 'Unknown';
  localMetadata: {
    cachedRoleGrants: Array<{
      grantedAt: string;
      lastVerifiedAt: string;
      targetAppObjectId: string;
      targetAppRoleId: string;
      targetAppRoleValue: string;
    }>;
    linkage: {
      createdAt: string;
      externalEmail: string;
      lastInvitationSentAt?: string | null;
      lastRedriveAt?: string | null;
      updatedAt: string;
    } | null;
  };
}

export interface RedriveGuestResponse {
  email: string;
  entraUserId: string;
  externalUserState?: string | null;
  externalUserStateChangeDateTime?: string | null;
  invitationStatus: 'Accepted' | 'PendingAcceptance' | 'Unknown';
  redrivenAt: string;
}
