import { describe, expect, it } from 'vitest';

import { createGuestUser } from '../fixtures/graph-fixtures';
import { createServiceHarness } from '../helpers/test-harness';

describe('RoleAssignmentsService', () => {
  it('adds only missing app role assignments', async () => {
    const guestUser = createGuestUser();
    const harness = createServiceHarness({
      assignmentsByUserId: {
        [guestUser.id]: [
          {
            appRoleId: 'role-dispatcher',
            id: 'assignment-existing',
            principalId: guestUser.id,
            resourceId: harnesslessTargetAppId()
          }
        ]
      },
      users: [guestUser]
    });

    const result = await harness.roleAssignmentsService.ensureAssignments({
      correlationId: 'corr-assign',
      entraUserId: guestUser.id,
      requestedBy: 'test-suite',
      roleValues: ['RealApp.Dispatcher', 'RealApp.Admin']
    });

    expect(result.addedRoles.map((role) => role.value)).toEqual([
      'RealApp.Admin'
    ]);
    expect(result.alreadyAssignedRoles.map((role) => role.value)).toEqual([
      'RealApp.Dispatcher'
    ]);
    expect(harness.graphDirectory.assignUserAppRoleCalls).toHaveLength(1);
    expect(harness.graphDirectory.assignUserAppRoleCalls[0]?.appRoleId).toBe(
      'role-admin'
    );
  });
});

function harnesslessTargetAppId(): string {
  return '22222222-2222-2222-2222-222222222222';
}
