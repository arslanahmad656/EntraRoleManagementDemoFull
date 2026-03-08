import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../../src/app/build-app';
import {
  createJwtTestIssuer,
  type JwtTestIssuer
} from '../helpers/jwt-test-helpers';
import {
  createTestConfig,
  FakeGraphDirectoryAdapter,
  InMemoryAppRoleGrantRepository,
  InMemoryAuditRepository,
  InMemoryGuestLinkageRepository,
  InMemoryOrchestrationRequestRepository
} from '../helpers/test-harness';

describe('JWT auth integration', () => {
  let jwtIssuer: JwtTestIssuer;

  beforeAll(async () => {
    jwtIssuer = await createJwtTestIssuer();
  });

  afterAll(async () => {
    await jwtIssuer.close();
  });

  it('returns 401 when the bearer token is missing', async () => {
    const app = await createJwtProtectedApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/target-app/roles'
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      detail: 'Authorization bearer token is required.',
      title: 'Unauthorized'
    });

    await app.close();
  });

  it('returns 401 when the JWT signature is invalid', async () => {
    const app = await createJwtProtectedApp();
    const token = await jwtIssuer.signTokenWithUntrustedKey({
      roles: ['Orchestration.Admin']
    });

    const response = await app.inject({
      headers: {
        authorization: `Bearer ${token}`
      },
      method: 'GET',
      url: '/api/target-app/roles'
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      detail: 'Bearer token validation failed.',
      title: 'Unauthorized'
    });

    await app.close();
  });

  it('returns 401 when the JWT issuer is wrong', async () => {
    const app = await createJwtProtectedApp();
    const token = await jwtIssuer.signToken({
      issuer: 'https://issuer.example.test/other-tenant/v2.0',
      roles: ['Orchestration.Admin']
    });

    const response = await app.inject({
      headers: {
        authorization: `Bearer ${token}`
      },
      method: 'GET',
      url: '/api/target-app/roles'
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      detail: 'Bearer token validation failed.',
      title: 'Unauthorized'
    });

    await app.close();
  });

  it('returns 401 when the JWT audience is wrong', async () => {
    const app = await createJwtProtectedApp();
    const token = await jwtIssuer.signToken({
      audience: 'api://different-orchestration-service',
      roles: ['Orchestration.Admin']
    });

    const response = await app.inject({
      headers: {
        authorization: `Bearer ${token}`
      },
      method: 'GET',
      url: '/api/target-app/roles'
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      detail: 'Bearer token validation failed.',
      title: 'Unauthorized'
    });

    await app.close();
  });

  it('returns 403 when the configured admin role is missing', async () => {
    const app = await createJwtProtectedApp();
    const token = await jwtIssuer.signToken({
      roles: ['Orchestration.Reader']
    });

    const response = await app.inject({
      headers: {
        authorization: `Bearer ${token}`
      },
      method: 'GET',
      url: '/api/target-app/roles'
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      detail: 'This operation requires the Orchestration.Admin role.',
      title: 'Forbidden'
    });

    await app.close();
  });

  it('returns 200 for a valid token carrying the required role', async () => {
    const app = await createJwtProtectedApp();
    const token = await jwtIssuer.signToken({
      roles: ['Orchestration.Admin']
    });

    const response = await app.inject({
      headers: {
        authorization: `Bearer ${token}`
      },
      method: 'GET',
      url: '/api/target-app/roles'
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveLength(2);

    await app.close();
  });

  it('keeps health and readiness unprotected', async () => {
    const app = await createJwtProtectedApp();

    const healthResponse = await app.inject({
      method: 'GET',
      url: '/api/health'
    });
    const readyResponse = await app.inject({
      method: 'GET',
      url: '/api/ready'
    });

    expect(healthResponse.statusCode).toBe(200);
    expect(readyResponse.statusCode).toBe(200);

    await app.close();
  });

  async function createJwtProtectedApp() {
    const baseConfig = createTestConfig();
    const config = {
      ...baseConfig,
      INBOUND_JWT_ADMIN_ROLE: 'Orchestration.Admin',
      INBOUND_JWT_AUDIENCE: jwtIssuer.audience,
      INBOUND_JWT_ISSUER: jwtIssuer.issuer,
      INBOUND_JWT_JWKS_URI: jwtIssuer.jwksUri
    };

    return buildApp({
      checkDatabaseReady: async () => Promise.resolve(),
      config,
      graphDirectory: new FakeGraphDirectoryAdapter(),
      repositories: {
        appRoleGrantRepository: new InMemoryAppRoleGrantRepository() as never,
        auditRepository: new InMemoryAuditRepository() as never,
        guestLinkageRepository: new InMemoryGuestLinkageRepository() as never,
        orchestrationRequestRepository:
          new InMemoryOrchestrationRequestRepository() as never
      }
    });
  }
});
