import { describe, expect, it } from 'vitest';

import { RoleNotFoundError } from '../../src/shared/errors/errors';
import { createServiceHarness } from '../helpers/test-harness';

describe('TargetApplicationsService', () => {
  it('resolves app roles by value from the target application', async () => {
    const harness = createServiceHarness();

    const result = await harness.targetApplicationsService.resolveRoleValues(
      ['RealApp.Dispatcher'],
      'corr-role-resolution'
    );

    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('role-dispatcher');
  });

  it('throws when a requested role value does not exist', async () => {
    const harness = createServiceHarness();

    await expect(
      harness.targetApplicationsService.resolveRoleValues(
        ['Missing.Role'],
        'corr-role-missing'
      )
    ).rejects.toBeInstanceOf(RoleNotFoundError);
  });
});
