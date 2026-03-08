import type { RoleSummary } from '../guests/guests.types';

export interface TargetApplicationRole extends RoleSummary {
  allowedMemberTypes: string[];
  isEnabled: boolean;
}
