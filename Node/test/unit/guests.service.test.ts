import { describe, expect, it } from 'vitest';

import { ValidationError } from '../../src/shared/errors/errors';
import { createGuestUser } from '../fixtures/graph-fixtures';
import { createServiceHarness } from '../helpers/test-harness';

describe('GuestsService', () => {
  it('avoids duplicate invites when the guest already exists in Entra', async () => {
    const existingGuest = createGuestUser();
    const harness = createServiceHarness({
      users: [existingGuest]
    });

    const result = await harness.guestsService.inviteGuest({
      correlationId: 'corr-1',
      displayName: 'Partner User',
      email: existingGuest.mail ?? 'partner.user@example.com',
      requestedBy: 'test-suite',
      roleValues: [],
      sendInvitationMessage: true
    });

    expect(result.operation).toBe('AlreadyExists');
    expect(result.entraUserId).toBe(existingGuest.id);
    expect(harness.graphDirectory.createInvitationCalls).toHaveLength(0);
  });

  it('replays idempotent requests through Graph instead of returning a cached DB result', async () => {
    const harness = createServiceHarness();

    const firstResult = await harness.guestsService.inviteGuest({
      correlationId: 'corr-first',
      displayName: 'Partner User',
      email: 'partner.user@example.com',
      idempotencyKey: 'invite-001',
      requestedBy: 'test-suite',
      roleValues: ['RealApp.Dispatcher'],
      sendInvitationMessage: true
    });

    expect(firstResult.operation).toBe('InvitedAndAssigned');

    harness.graphDirectory.setGraphUser(
      createGuestUser({
        externalUserState: 'Accepted',
        id: firstResult.entraUserId
      })
    );

    const secondResult = await harness.guestsService.inviteGuest({
      correlationId: 'corr-second',
      displayName: 'Partner User',
      email: 'partner.user@example.com',
      idempotencyKey: 'invite-001',
      requestedBy: 'test-suite',
      roleValues: ['RealApp.Dispatcher'],
      sendInvitationMessage: true
    });

    expect(secondResult.operation).toBe('AlreadyAssigned');
    expect(secondResult.invitationStatus).toBe('Accepted');
    expect(harness.graphDirectory.createInvitationCalls).toHaveLength(1);
  });

  it('fails redrive when Graph no longer exposes an external email, even if the DB has an old cached value', async () => {
    const guestUser = createGuestUser({
      identities: [],
      mail: null,
      otherMails: []
    });
    const harness = createServiceHarness({
      users: [guestUser]
    });

    await harness.repositories.guestLinkageRepository.upsertFromGraph({
      externalEmail: 'stale.cached@example.com',
      graphUser: {
        ...guestUser,
        identities: [
          {
            issuerAssignedId: 'stale.cached@example.com',
            signInType: 'emailAddress'
          }
        ]
      }
    });

    await expect(
      harness.guestsService.redriveGuest({
        correlationId: 'corr-redrive',
        entraUserId: guestUser.id,
        requestedBy: 'test-suite'
      })
    ).rejects.toBeInstanceOf(ValidationError);

    expect(harness.graphDirectory.createInvitationCalls).toHaveLength(0);
  });
});
