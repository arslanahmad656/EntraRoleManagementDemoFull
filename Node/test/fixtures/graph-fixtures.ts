import type {
  GraphAppRole,
  GraphServicePrincipal,
  GraphUser
} from '../../src/modules/graph/graph.types';

export const targetAppRoles: GraphAppRole[] = [
  {
    allowedMemberTypes: ['User'],
    description: 'Administrative access',
    displayName: 'RealApp Admin',
    id: 'role-admin',
    isEnabled: true,
    value: 'RealApp.Admin'
  },
  {
    allowedMemberTypes: ['User'],
    description: 'Dispatch access',
    displayName: 'RealApp Dispatcher',
    id: 'role-dispatcher',
    isEnabled: true,
    value: 'RealApp.Dispatcher'
  }
];

export function createTargetServicePrincipal(options?: {
  appId?: string;
  objectId?: string;
  roles?: GraphAppRole[];
}): GraphServicePrincipal {
  return {
    appId: options?.appId ?? '11111111-1111-1111-1111-111111111111',
    appRoles: options?.roles ?? targetAppRoles,
    displayName: 'Real App',
    id: options?.objectId ?? '22222222-2222-2222-2222-222222222222'
  };
}

export function createGuestUser(overrides: Partial<GraphUser> = {}): GraphUser {
  return {
    displayName: 'Partner User',
    externalUserState: 'PendingAcceptance',
    externalUserStateChangeDateTime: '2025-01-01T00:00:00.000Z',
    id: overrides.id ?? 'guest-user-1',
    identities: [
      {
        issuerAssignedId: overrides.mail ?? 'partner.user@example.com',
        signInType: 'emailAddress'
      }
    ],
    mail: 'partner.user@example.com',
    otherMails: ['partner.user@example.com'],
    userPrincipalName: 'partner.user_example.com#EXT#@contoso.onmicrosoft.com',
    userType: 'Guest',
    ...overrides
  };
}
