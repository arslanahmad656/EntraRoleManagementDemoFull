import type { InviteGuestResponse } from './guests.types';

export function normalizeInvitationStatus(
  externalUserState?: string | null
): InviteGuestResponse['invitationStatus'] {
  if (externalUserState === 'PendingAcceptance') {
    return 'PendingAcceptance';
  }

  if (externalUserState === 'Accepted') {
    return 'Accepted';
  }

  return 'Unknown';
}

export function determineInviteOperation(options: {
  addedRoleCount: number;
  alreadyAssignedRoleCount: number;
  invitationCreated: boolean;
}): InviteGuestResponse['operation'] {
  if (options.invitationCreated && options.addedRoleCount > 0) {
    return 'InvitedAndAssigned';
  }

  if (options.invitationCreated) {
    return 'Invited';
  }

  if (options.addedRoleCount > 0) {
    return 'Updated';
  }

  if (options.alreadyAssignedRoleCount > 0) {
    return 'AlreadyAssigned';
  }

  return 'AlreadyExists';
}
