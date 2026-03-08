import pino from 'pino';

import type { AppConfig } from '../../src/config/env';
import type {
  JwtClaims,
  JwtTokenVerifier
} from '../../src/modules/auth/jwt-verifier';
import { AuditService } from '../../src/modules/audit/audit.service';
import type { CreateAuditEventInput } from '../../src/modules/audit/audit.repository';
import type {
  AssignUserAppRoleInput,
  GraphAppRoleAssignment,
  GraphDirectoryAdapter,
  GraphInvitationResult,
  GraphServicePrincipal,
  GraphUser,
  InviteGuestInput
} from '../../src/modules/graph/graph.types';
import { UnauthorizedError } from '../../src/shared/errors/errors';
import { GuestsService } from '../../src/modules/guests/guests.service';
import { RoleAssignmentsService } from '../../src/modules/roleAssignments/role-assignments.service';
import { TargetApplicationsService } from '../../src/modules/targetApplications/target-applications.service';
import { createTargetServicePrincipal } from '../fixtures/graph-fixtures';

export function createTestConfig(): AppConfig {
  return {
    DATABASE_URL:
      'postgresql://postgres:postgres@localhost:5432/entra_orchestration?schema=public',
    ENTRA_TENANT_ID: '00000000-0000-0000-0000-000000000000',
    GRAPH_SCOPE: 'https://graph.microsoft.com/.default',
    INBOUND_JWT_ADMIN_ROLE: 'Orchestration.Admin',
    INBOUND_JWT_AUDIENCE: 'api://entra-graph-orchestration-service',
    INBOUND_JWT_CLOCK_TOLERANCE_SECONDS: 5,
    INBOUND_JWT_ISSUER:
      'https://login.microsoftonline.com/00000000-0000-0000-0000-000000000000/v2.0',
    INBOUND_JWT_JWKS_URI:
      'https://login.microsoftonline.com/00000000-0000-0000-0000-000000000000/discovery/v2.0/keys',
    INBOUND_JWT_ROLE_CLAIM: 'roles',
    INVITE_REDIRECT_URL: 'https://real-app.example.com/post-invite',
    NODE_ENV: 'test',
    ORCHESTRATION_CLIENT_ID: '00000000-0000-0000-0000-000000000000',
    ORCHESTRATION_CLIENT_SECRET: 'test-secret',
    PORT: 3000,
    TARGET_APP_CLIENT_ID: '11111111-1111-1111-1111-111111111111',
    TARGET_ENTERPRISE_APP_OBJECT_ID: '22222222-2222-2222-2222-222222222222',
    graphBaseUrl: 'https://graph.microsoft.com/v1.0'
  };
}

export class FakeJwtTokenVerifier implements JwtTokenVerifier {
  private readonly tokens = new Map<string, JwtClaims>();

  public async verify(token: string): Promise<{ claims: JwtClaims }> {
    const claims = this.tokens.get(token);

    if (!claims) {
      throw new UnauthorizedError('Bearer token validation failed.');
    }

    return {
      claims: structuredClone(claims)
    };
  }

  public setToken(token: string, claims: JwtClaims): FakeJwtTokenVerifier {
    this.tokens.set(token, structuredClone(claims));
    return this;
  }
}

export class InMemoryAuditRepository {
  public readonly events: CreateAuditEventInput[] = [];

  public async create(input: CreateAuditEventInput): Promise<void> {
    this.events.push(input);
  }
}

export class InMemoryGuestLinkageRepository {
  private readonly storeByEmail = new Map<string, StoredGuestLinkage>();
  private readonly storeByUserId = new Map<string, StoredGuestLinkage>();

  public async findByEntraUserId(
    entraUserId: string
  ): Promise<StoredGuestLinkage | null> {
    return this.storeByUserId.get(entraUserId) ?? null;
  }

  public async findByExternalEmail(
    externalEmail: string
  ): Promise<StoredGuestLinkage | null> {
    return this.storeByEmail.get(externalEmail.toLowerCase()) ?? null;
  }

  public async upsertFromGraph(input: {
    externalEmail: string;
    graphUser: GraphUser;
    invitedUserEmail?: string | null;
    lastInvitationSentAt?: Date;
    lastRedriveAt?: Date;
  }): Promise<StoredGuestLinkage> {
    const existing = this.storeByUserId.get(input.graphUser.id);
    const now = new Date();
    const record: StoredGuestLinkage = {
      createdAt: existing?.createdAt ?? now,
      entraUserId: input.graphUser.id,
      externalEmail: input.externalEmail.toLowerCase(),
      externalUserState: input.graphUser.externalUserState ?? null,
      externalUserStateChangeDateTime: input.graphUser
        .externalUserStateChangeDateTime
        ? new Date(input.graphUser.externalUserStateChangeDateTime)
        : null,
      invitedUserEmail: input.invitedUserEmail ?? input.graphUser.mail ?? null,
      lastInvitationSentAt:
        input.lastInvitationSentAt ?? existing?.lastInvitationSentAt ?? null,
      lastRedriveAt: input.lastRedriveAt ?? existing?.lastRedriveAt ?? null,
      updatedAt: now,
      userType: input.graphUser.userType ?? null
    };

    this.storeByEmail.set(record.externalEmail, record);
    this.storeByUserId.set(record.entraUserId, record);
    return record;
  }
}

export class InMemoryAppRoleGrantRepository {
  private readonly grants: StoredAppRoleGrant[] = [];

  public async findByEntraUserId(
    entraUserId: string
  ): Promise<StoredAppRoleGrant[]> {
    return this.grants.filter((grant) => grant.entraUserId === entraUserId);
  }

  public async upsertMany(inputs: StoredAppRoleGrant[]): Promise<void> {
    for (const input of inputs) {
      const existingIndex = this.grants.findIndex(
        (grant) =>
          grant.entraUserId === input.entraUserId &&
          grant.targetAppObjectId === input.targetAppObjectId &&
          grant.targetAppRoleId === input.targetAppRoleId
      );

      if (existingIndex >= 0) {
        const currentGrant = this.grants[existingIndex];

        if (!currentGrant) {
          continue;
        }

        this.grants[existingIndex] = {
          ...currentGrant,
          lastVerifiedAt: input.lastVerifiedAt,
          targetAppRoleValue: input.targetAppRoleValue
        };
        continue;
      }

      this.grants.push(input);
    }
  }
}

export class InMemoryOrchestrationRequestRepository {
  private readonly requests: StoredOrchestrationRequest[] = [];

  public async createPending(input: {
    idempotencyKey?: string;
    operationType: string;
    payloadJson: unknown;
    requestedBy: string;
  }): Promise<StoredOrchestrationRequest> {
    const request: StoredOrchestrationRequest = {
      id: `request-${this.requests.length + 1}`,
      idempotencyKey: input.idempotencyKey ?? null,
      operationType: input.operationType,
      payloadJson: input.payloadJson,
      requestedBy: input.requestedBy,
      resultJson: null,
      status: 'PENDING'
    };

    this.requests.push(request);
    return request;
  }

  public async findByIdempotencyKey(
    idempotencyKey: string,
    operationType: string
  ): Promise<StoredOrchestrationRequest | null> {
    return (
      this.requests.find(
        (request) =>
          request.idempotencyKey === idempotencyKey &&
          request.operationType === operationType
      ) ?? null
    );
  }

  public async markCompleted(id: string, resultJson: unknown): Promise<void> {
    const request = this.requests.find((item) => item.id === id);

    if (request) {
      request.resultJson = resultJson;
      request.status = 'COMPLETED';
    }
  }

  public async markPending(id: string): Promise<StoredOrchestrationRequest> {
    const request = this.requests.find((item) => item.id === id);

    if (!request) {
      throw new Error(`Request ${id} was not found.`);
    }

    request.resultJson = null;
    request.status = 'PENDING';
    return request;
  }

  public async markFailed(id: string, resultJson: unknown): Promise<void> {
    const request = this.requests.find((item) => item.id === id);

    if (request) {
      request.resultJson = resultJson;
      request.status = 'FAILED';
    }
  }
}

export class FakeGraphDirectoryAdapter implements GraphDirectoryAdapter {
  public readonly assignUserAppRoleCalls: AssignUserAppRoleInput[] = [];
  public readonly createInvitationCalls: InviteGuestInput[] = [];
  private readonly assignmentsByUserId: Map<string, GraphAppRoleAssignment[]>;
  private readonly servicePrincipal: GraphServicePrincipal;
  private readonly usersByEmail: Map<string, GraphUser>;
  private readonly usersById: Map<string, GraphUser>;

  public constructor(
    options: {
      assignmentsByUserId?: Record<string, GraphAppRoleAssignment[]>;
      servicePrincipal?: GraphServicePrincipal;
      users?: GraphUser[];
    } = {}
  ) {
    this.assignmentsByUserId = new Map(
      Object.entries(options.assignmentsByUserId ?? {})
    );
    this.servicePrincipal =
      options.servicePrincipal ?? createTargetServicePrincipal();
    this.usersByEmail = new Map();
    this.usersById = new Map();

    for (const user of options.users ?? []) {
      this.setUser(user);
    }
  }

  public async assignUserAppRole(
    input: AssignUserAppRoleInput,
    _correlationId: string
  ): Promise<GraphAppRoleAssignment> {
    this.assignUserAppRoleCalls.push(input);

    const assignments = this.assignmentsByUserId.get(input.userId) ?? [];
    const existingAssignment = assignments.find(
      (assignment) =>
        assignment.appRoleId === input.appRoleId &&
        assignment.resourceId === input.resourceId
    );

    if (existingAssignment) {
      return structuredClone(existingAssignment);
    }

    const createdAssignment: GraphAppRoleAssignment = {
      appRoleId: input.appRoleId,
      createdDateTime: new Date().toISOString(),
      id: `assignment-${assignments.length + 1}`,
      principalId: input.userId,
      resourceId: input.resourceId
    };

    assignments.push(createdAssignment);
    this.assignmentsByUserId.set(input.userId, assignments);
    return structuredClone(createdAssignment);
  }

  public async createInvitation(
    input: InviteGuestInput,
    _correlationId: string
  ): Promise<GraphInvitationResult> {
    this.createInvitationCalls.push(input);

    const existingUser =
      (input.invitedUserId
        ? this.usersById.get(input.invitedUserId)
        : undefined) ?? this.usersByEmail.get(input.email.toLowerCase());

    const user: GraphUser = existingUser
      ? {
          ...existingUser,
          displayName: input.displayName ?? existingUser.displayName,
          externalUserState: 'PendingAcceptance',
          externalUserStateChangeDateTime: new Date().toISOString()
        }
      : {
          displayName: input.displayName ?? 'Partner User',
          externalUserState: 'PendingAcceptance',
          externalUserStateChangeDateTime: new Date().toISOString(),
          id: `guest-${this.usersById.size + 1}`,
          identities: [
            {
              issuerAssignedId: input.email,
              signInType: 'emailAddress'
            }
          ],
          mail: input.email,
          otherMails: [input.email],
          userPrincipalName: `${input.email.replace('@', '_')}#EXT#@contoso.onmicrosoft.com`,
          userType: 'Guest'
        };

    this.setUser(user);

    return {
      inviteRedeemUrl: 'https://example.com/redeem',
      invitedUser: structuredClone(user),
      invitedUserEmailAddress: input.email
    };
  }

  public async findUserByEmail(
    email: string,
    _correlationId: string
  ): Promise<GraphUser | null> {
    return structuredClone(this.usersByEmail.get(email.toLowerCase()) ?? null);
  }

  public async getServicePrincipalById(
    _objectId: string,
    _correlationId: string
  ): Promise<GraphServicePrincipal> {
    return structuredClone(this.servicePrincipal);
  }

  public async getUserById(
    userId: string,
    _correlationId: string
  ): Promise<GraphUser | null> {
    return structuredClone(this.usersById.get(userId) ?? null);
  }

  public async listUserAppRoleAssignments(
    userId: string,
    _correlationId: string
  ): Promise<GraphAppRoleAssignment[]> {
    return structuredClone(this.assignmentsByUserId.get(userId) ?? []);
  }

  public setGraphUser(user: GraphUser): void {
    this.setUser(user);
  }

  private setUser(user: GraphUser): void {
    this.usersById.set(user.id, structuredClone(user));

    const emails = [
      user.mail,
      ...user.otherMails,
      ...user.identities.map((identity) => identity.issuerAssignedId)
    ]
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.toLowerCase());

    for (const email of emails) {
      this.usersByEmail.set(email, structuredClone(user));
    }
  }
}

export function createServiceHarness(
  options: {
    assignmentsByUserId?: Record<string, GraphAppRoleAssignment[]>;
    servicePrincipal?: GraphServicePrincipal;
    users?: GraphUser[];
  } = {}
) {
  const config = createTestConfig();
  const logger = pino({ enabled: false });
  const repositories = {
    appRoleGrantRepository: new InMemoryAppRoleGrantRepository(),
    auditRepository: new InMemoryAuditRepository(),
    guestLinkageRepository: new InMemoryGuestLinkageRepository(),
    orchestrationRequestRepository: new InMemoryOrchestrationRequestRepository()
  };
  const graphDirectory = new FakeGraphDirectoryAdapter({
    assignmentsByUserId: options.assignmentsByUserId,
    servicePrincipal:
      options.servicePrincipal ??
      createTargetServicePrincipal({
        appId: config.TARGET_APP_CLIENT_ID,
        objectId: config.TARGET_ENTERPRISE_APP_OBJECT_ID
      }),
    users: options.users
  });
  const auditService = new AuditService(
    repositories.auditRepository as never,
    logger
  );
  const targetApplicationsService = new TargetApplicationsService(
    config,
    graphDirectory
  );
  const roleAssignmentsService = new RoleAssignmentsService(
    repositories.appRoleGrantRepository as never,
    auditService,
    config,
    graphDirectory,
    targetApplicationsService
  );
  const guestsService = new GuestsService(
    repositories.appRoleGrantRepository as never,
    auditService,
    config,
    graphDirectory,
    repositories.guestLinkageRepository as never,
    repositories.orchestrationRequestRepository as never,
    roleAssignmentsService
  );

  return {
    auditService,
    config,
    graphDirectory,
    guestsService,
    repositories,
    roleAssignmentsService,
    targetApplicationsService
  };
}

interface StoredGuestLinkage {
  createdAt: Date;
  entraUserId: string;
  externalEmail: string;
  externalUserState: string | null;
  externalUserStateChangeDateTime: Date | null;
  invitedUserEmail: string | null;
  lastInvitationSentAt: Date | null;
  lastRedriveAt: Date | null;
  updatedAt: Date;
  userType: string | null;
}

interface StoredAppRoleGrant {
  entraUserId: string;
  grantedAt: Date;
  lastVerifiedAt: Date;
  targetAppObjectId: string;
  targetAppRoleId: string;
  targetAppRoleValue: string;
}

interface StoredOrchestrationRequest {
  id: string;
  idempotencyKey: string | null;
  operationType: string;
  payloadJson: unknown;
  requestedBy: string;
  resultJson: unknown;
  status: 'COMPLETED' | 'FAILED' | 'PENDING';
}
