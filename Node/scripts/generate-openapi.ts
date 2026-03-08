import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { AppConfig } from '../src/config/env';
import { buildApp } from '../src/app/build-app';
import type { JwtTokenVerifier } from '../src/modules/auth/jwt-verifier';
import type { GraphDirectoryAdapter } from '../src/modules/graph/graph.types';

const stubConfig: AppConfig = {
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
  NODE_ENV: 'production',
  ORCHESTRATION_CLIENT_ID: '00000000-0000-0000-0000-000000000000',
  ORCHESTRATION_CLIENT_SECRET: 'stub-secret',
  PORT: 3000,
  TARGET_APP_CLIENT_ID: '11111111-1111-1111-1111-111111111111',
  TARGET_ENTERPRISE_APP_OBJECT_ID: '22222222-2222-2222-2222-222222222222',
  graphBaseUrl: 'https://graph.microsoft.com/v1.0'
};

async function main(): Promise<void> {
  const app = await buildApp({
    checkDatabaseReady: async () => Promise.resolve(),
    config: stubConfig,
    graphDirectory: createGraphStub(),
    repositories: {
      appRoleGrantRepository: {
        findByEntraUserId: async () => [],
        upsertMany: async () => Promise.resolve()
      } as never,
      auditRepository: {
        create: async () => Promise.resolve()
      } as never,
      guestLinkageRepository: {
        findByEntraUserId: async () => null,
        findByExternalEmail: async () => null,
        upsertFromGraph: async () => null
      } as never,
      orchestrationRequestRepository: {
        createPending: async () => ({
          id: 'stub-request'
        }),
        findByIdempotencyKey: async () => null,
        markCompleted: async () => null,
        markPending: async () => ({
          id: 'stub-request'
        }),
        markFailed: async () => null
      } as never
    },
    tokenVerifier: createJwtVerifierStub()
  });

  await app.ready();
  const specification = app.swagger();

  await mkdir(join(process.cwd(), 'openapi'), { recursive: true });
  await writeFile(
    join(process.cwd(), 'openapi', 'openapi.json'),
    JSON.stringify(specification, null, 2)
  );
  await app.close();
}

function createGraphStub(): GraphDirectoryAdapter {
  const notImplemented = async () => {
    throw new Error(
      'Graph stub should not be invoked during OpenAPI generation.'
    );
  };

  return {
    assignUserAppRole: notImplemented,
    createInvitation: notImplemented,
    findUserByEmail: notImplemented,
    getServicePrincipalById: notImplemented,
    getUserById: notImplemented,
    listUserAppRoleAssignments: notImplemented
  };
}

function createJwtVerifierStub(): JwtTokenVerifier {
  return {
    verify: async () => {
      throw new Error(
        'JWT verifier stub should not be invoked during OpenAPI generation.'
      );
    }
  };
}

void main();
