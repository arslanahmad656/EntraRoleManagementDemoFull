export interface GraphIdentity {
  issuer?: string | null;
  issuerAssignedId?: string | null;
  signInType?: string | null;
}

export interface GraphUser {
  displayName?: string | null;
  externalUserState?: string | null;
  externalUserStateChangeDateTime?: string | null;
  id: string;
  identities: GraphIdentity[];
  mail?: string | null;
  otherMails: string[];
  userPrincipalName?: string | null;
  userType?: string | null;
}

export interface GraphInvitationResult {
  inviteRedeemUrl?: string | null;
  invitedUser: GraphUser;
  invitedUserEmailAddress: string;
}

export interface GraphAppRole {
  allowedMemberTypes: string[];
  description?: string | null;
  displayName?: string | null;
  id: string;
  isEnabled: boolean;
  value?: string | null;
}

export interface GraphServicePrincipal {
  appId: string;
  appRoles: GraphAppRole[];
  displayName?: string | null;
  id: string;
}

export interface GraphAppRoleAssignment {
  appRoleId: string;
  createdDateTime?: string | null;
  id: string;
  principalDisplayName?: string | null;
  principalId: string;
  principalType?: string | null;
  resourceId: string;
}

export interface InviteGuestInput {
  displayName?: string;
  email: string;
  invitedUserId?: string;
  redirectUrl: string;
  resetRedemption?: boolean;
  sendInvitationMessage: boolean;
}

export interface AssignUserAppRoleInput {
  appRoleId: string;
  resourceId: string;
  userId: string;
}

export interface GraphDirectoryAdapter {
  assignUserAppRole(
    input: AssignUserAppRoleInput,
    correlationId: string
  ): Promise<GraphAppRoleAssignment>;
  createInvitation(
    input: InviteGuestInput,
    correlationId: string
  ): Promise<GraphInvitationResult>;
  findUserByEmail(
    email: string,
    correlationId: string
  ): Promise<GraphUser | null>;
  getServicePrincipalById(
    objectId: string,
    correlationId: string
  ): Promise<GraphServicePrincipal>;
  getUserById(userId: string, correlationId: string): Promise<GraphUser | null>;
  listUserAppRoleAssignments(
    userId: string,
    correlationId: string
  ): Promise<GraphAppRoleAssignment[]>;
}
