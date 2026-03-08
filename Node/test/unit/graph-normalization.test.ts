import { describe, expect, it } from 'vitest';

import { MicrosoftGraphDirectoryAdapter } from '../../src/modules/graph/microsoft-graph-directory.adapter';

describe('MicrosoftGraphDirectoryAdapter', () => {
  it('normalizes raw Graph invitation payloads into the internal shape', async () => {
    const adapter = new MicrosoftGraphDirectoryAdapter(
      {
        listAll: async () => [],
        request: async <T>(options: { method: string; path: string }) => {
          if (options.method === 'POST' && options.path === '/invitations') {
            return {
              inviteRedeemUrl: 'https://example.com/redeem',
              invitedUser: {
                id: 'guest-1'
              },
              invitedUserEmailAddress: 'partner.user@example.com'
            } as T;
          }

          return {
            displayName: 'Partner User',
            externalUserState: 'PendingAcceptance',
            externalUserStateChangeDateTime: '2025-01-01T00:00:00.000Z',
            id: 'guest-1',
            identities: [
              {
                issuerAssignedId: 'partner.user@example.com',
                signInType: 'emailAddress'
              }
            ],
            mail: 'partner.user@example.com',
            otherMails: ['partner.user@example.com'],
            userPrincipalName:
              'partner.user_example.com#EXT#@contoso.onmicrosoft.com',
            userType: 'Guest'
          } as T;
        }
      },
      {
        child: () => ({
          warn: () => undefined
        })
      } as never
    );

    const result = await adapter.createInvitation(
      {
        email: 'partner.user@example.com',
        redirectUrl: 'https://real-app.example.com/post-invite',
        sendInvitationMessage: true
      },
      'corr-graph-normalization'
    );

    expect(result.invitedUser.id).toBe('guest-1');
    expect(result.invitedUser.otherMails).toEqual(['partner.user@example.com']);
    expect(result.invitedUser.identities[0]?.issuerAssignedId).toBe(
      'partner.user@example.com'
    );
    expect(result.invitedUserEmailAddress).toBe('partner.user@example.com');
  });
});
