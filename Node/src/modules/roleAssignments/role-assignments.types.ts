import type { RoleSummary } from '../guests/guests.types';

export interface EnsureRoleAssignmentsRequest {
  entraUserId: string;
  roleValues: string[];
}

export interface EnsureRoleAssignmentsResponse {
  addedRoles: RoleSummary[];
  alreadyAssignedRoles: RoleSummary[];
  entraUserId: string;
  targetAppObjectId: string;
}
