import { describe, expect, it } from 'vitest';

import { buildApp } from '../../src/app/build-app';
import { createGuestUser } from '../fixtures/graph-fixtures';
import {
  createTestConfig,
  FakeJwtTokenVerifier,
  FakeGraphDirectoryAdapter,
  InMemoryAppRoleGrantRepository,
  InMemoryAuditRepository,
  InMemoryGuestLinkageRepository,
  InMemoryOrchestrationRequestRepository
} from '../helpers/test-harness';

describe('HTTP integration', () => {
  it('handles guest invite orchestration through the API with a mocked Graph adapter', async () => {
    const config = createTestConfig();
    const graphDirectory = new FakeGraphDirectoryAdapter();
    const tokenVerifier = new FakeJwtTokenVerifier().setToken('admin-token', {
      azp: 'integration-suite',
      roles: [config.INBOUND_JWT_ADMIN_ROLE],
      sub: 'integration-suite'
    });
    const app = await buildApp({
      checkDatabaseReady: async () => Promise.resolve(),
      config,
      graphDirectory,
      repositories: {
        appRoleGrantRepository: new InMemoryAppRoleGrantRepository() as never,
        auditRepository: new InMemoryAuditRepository() as never,
        guestLinkageRepository: new InMemoryGuestLinkageRepository() as never,
        orchestrationRequestRepository:
          new InMemoryOrchestrationRequestRepository() as never
      },
      tokenVerifier
    });

    const response = await app.inject({
      headers: {
        authorization: 'Bearer admin-token'
      },
      method: 'POST',
      payload: {
        displayName: 'Partner User',
        email: 'partner.user@example.com',
        roleValues: ['RealApp.Dispatcher'],
        sendInvitationMessage: true
      },
      url: '/api/guests/invite'
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      assignedRoles: [
        {
          value: 'RealApp.Dispatcher'
        }
      ],
      invitationStatus: 'PendingAcceptance',
      operation: 'InvitedAndAssigned'
    });

    await app.close();
  });

  it('returns the target app role catalog through the API with a mocked Graph adapter', async () => {
    const config = createTestConfig();
    const graphDirectory = new FakeGraphDirectoryAdapter({
      users: [createGuestUser()]
    });
    const tokenVerifier = new FakeJwtTokenVerifier().setToken('admin-token', {
      appid: 'role-catalog-suite',
      roles: [config.INBOUND_JWT_ADMIN_ROLE],
      sub: 'role-catalog-suite'
    });
    const app = await buildApp({
      checkDatabaseReady: async () => Promise.resolve(),
      config,
      graphDirectory,
      repositories: {
        appRoleGrantRepository: new InMemoryAppRoleGrantRepository() as never,
        auditRepository: new InMemoryAuditRepository() as never,
        guestLinkageRepository: new InMemoryGuestLinkageRepository() as never,
        orchestrationRequestRepository:
          new InMemoryOrchestrationRequestRepository() as never
      },
      tokenVerifier
    });

    const response = await app.inject({
      headers: {
        authorization: 'Bearer admin-token'
      },
      method: 'GET',
      url: '/api/target-app/roles'
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveLength(2);

    await app.close();
  });

  it('rejects tokens that do not carry the configured admin role', async () => {
    const config = createTestConfig();
    const graphDirectory = new FakeGraphDirectoryAdapter();
    const tokenVerifier = new FakeJwtTokenVerifier()
      .setToken('admin-token', {
        azp: 'dispatch-service',
        roles: [config.INBOUND_JWT_ADMIN_ROLE],
        sub: 'dispatch-service'
      })
      .setToken('reader-token', {
        azp: 'dispatch-service',
        roles: ['Orchestration.Reader'],
        sub: 'dispatch-service'
      });
    const app = await buildApp({
      checkDatabaseReady: async () => Promise.resolve(),
      config,
      graphDirectory,
      repositories: {
        appRoleGrantRepository: new InMemoryAppRoleGrantRepository() as never,
        auditRepository: new InMemoryAuditRepository() as never,
        guestLinkageRepository: new InMemoryGuestLinkageRepository() as never,
        orchestrationRequestRepository:
          new InMemoryOrchestrationRequestRepository() as never
      },
      tokenVerifier
    });

    const adminResponse = await app.inject({
      headers: {
        authorization: 'Bearer admin-token'
      },
      method: 'GET',
      url: '/api/target-app/roles'
    });

    const forbiddenResponse = await app.inject({
      headers: {
        authorization: 'Bearer reader-token'
      },
      method: 'GET',
      url: '/api/target-app/roles'
    });

    expect(adminResponse.statusCode).toBe(200);
    expect(forbiddenResponse.statusCode).toBe(403);
    expect(forbiddenResponse.json()).toMatchObject({
      detail: `This operation requires the ${config.INBOUND_JWT_ADMIN_ROLE} role.`,
      title: 'Forbidden'
    });

    await app.close();
  });
});
