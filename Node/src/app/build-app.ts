import { ClientSecretCredential } from '@azure/identity';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { PrismaClient } from '@prisma/client';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  ZodTypeProvider,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler
} from 'fastify-type-provider-zod';
import type pino from 'pino';

import { requireInternalAdmin } from '../modules/auth/admin-guard';
import { AuditRepository } from '../modules/audit/audit.repository';
import { AuditService } from '../modules/audit/audit.service';
import { MicrosoftGraphDirectoryAdapter } from '../modules/graph/microsoft-graph-directory.adapter';
import { MicrosoftGraphClient } from '../modules/graph/microsoft-graph.client';
import type { GraphClient } from '../modules/graph/graph-client';
import type { GraphDirectoryAdapter } from '../modules/graph/graph.types';
import { GuestsService } from '../modules/guests/guests.service';
import { guestsRoutes } from '../modules/guests/guests.routes';
import { GuestLinkageRepository } from '../modules/guests/guest-linkage.repository';
import { healthRoutes } from '../modules/health/health.routes';
import { OrchestrationRequestRepository } from '../modules/orchestration-requests.repository';
import { AppRoleGrantRepository } from '../modules/roleAssignments/app-role-grant.repository';
import { roleAssignmentsRoutes } from '../modules/roleAssignments/role-assignments.routes';
import { RoleAssignmentsService } from '../modules/roleAssignments/role-assignments.service';
import { targetApplicationsRoutes } from '../modules/targetApplications/target-applications.routes';
import { TargetApplicationsService } from '../modules/targetApplications/target-applications.service';
import { buildJwtAuth } from '../modules/auth/jwt-auth';
import {
  JoseJwtTokenVerifier,
  type JwtTokenVerifier
} from '../modules/auth/jwt-verifier';
import type { AppConfig } from '../config/env';
import { loadConfig } from '../config/env';
import { checkDatabaseReady, createPrismaClient } from '../infra/db/prisma';
import { registerProblemDetails } from '../infra/http/problem-details';
import { registerRequestContext } from '../infra/http/request-context';
import { createLogger } from '../infra/logging/logger';

export interface BuildAppOptions {
  checkDatabaseReady?: () => Promise<void>;
  config?: AppConfig;
  graphClient?: GraphClient;
  graphDirectory?: GraphDirectoryAdapter;
  logger?: pino.Logger;
  prisma?: PrismaClient;
  tokenVerifier?: JwtTokenVerifier;
  repositories?: Partial<{
    appRoleGrantRepository: AppRoleGrantRepository;
    auditRepository: AuditRepository;
    guestLinkageRepository: GuestLinkageRepository;
    orchestrationRequestRepository: OrchestrationRequestRepository;
  }>;
}

export async function buildApp(
  options: BuildAppOptions = {}
): Promise<FastifyInstance<any, any, any, any, any>> {
  const config = options.config ?? loadConfig();
  const logger = options.logger ?? createLogger(config.NODE_ENV);
  const app = Fastify({
    loggerInstance: logger,
    trustProxy: true
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cors, {
    origin: false
  });
  await app.register(helmet, {
    contentSecurityPolicy: false
  });
  await app.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute'
  });
  await app.register(swagger, {
    openapi: {
      components: {
        securitySchemes: {
          bearerAuth: {
            description:
              'Protected routes require a Bearer JWT whose issuer, audience, and signature validate successfully and whose role claim includes the configured admin role.',
            bearerFormat: 'JWT',
            scheme: 'bearer',
            type: 'http'
          }
        }
      },
      info: {
        title: 'Entra Graph Orchestration Service',
        version: '1.0.0'
      },
      openapi: '3.0.3',
      tags: [
        { name: 'Health' },
        { name: 'Guests' },
        { name: 'Role Assignments' },
        { name: 'Target Application' }
      ]
    },
    transform: jsonSchemaTransform
  });
  await app.register(swaggerUi, {
    routePrefix: '/docs'
  });
  await registerRequestContext(app);
  await registerProblemDetails(app);

  const ownsPrisma =
    !options.prisma && !hasAllRepositories(options.repositories);
  const prisma =
    options.prisma ?? (ownsPrisma ? createPrismaClient(logger) : undefined);
  const repositories = resolveRepositories(prisma, options.repositories);
  const graphClient =
    options.graphClient ??
    new MicrosoftGraphClient({
      baseUrl: config.graphBaseUrl,
      credential: new ClientSecretCredential(
        config.ENTRA_TENANT_ID,
        config.ORCHESTRATION_CLIENT_ID,
        config.ORCHESTRATION_CLIENT_SECRET
      ),
      logger: logger.child({ component: 'graph-client' }),
      scope: config.GRAPH_SCOPE
    });
  const graphDirectory =
    options.graphDirectory ??
    new MicrosoftGraphDirectoryAdapter(
      graphClient,
      logger.child({ component: 'graph-directory' })
    );
  const tokenVerifier =
    options.tokenVerifier ?? new JoseJwtTokenVerifier(config);
  const auditService = new AuditService(
    repositories.auditRepository,
    logger.child({ component: 'audit' })
  );
  const targetApplicationsService = new TargetApplicationsService(
    config,
    graphDirectory
  );
  const roleAssignmentsService = new RoleAssignmentsService(
    repositories.appRoleGrantRepository,
    auditService,
    config,
    graphDirectory,
    targetApplicationsService
  );
  const guestsService = new GuestsService(
    repositories.appRoleGrantRepository,
    auditService,
    config,
    graphDirectory,
    repositories.guestLinkageRepository,
    repositories.orchestrationRequestRepository,
    roleAssignmentsService
  );
  const authenticate = buildJwtAuth(config, tokenVerifier);
  const authorizeAdmin = requireInternalAdmin(config);

  await healthRoutes(app, {
    checkDatabaseReady:
      options.checkDatabaseReady ??
      (prisma ? async () => checkDatabaseReady(prisma) : async () => {}),
    targetAppObjectId: config.TARGET_ENTERPRISE_APP_OBJECT_ID,
    targetApplicationsService
  });
  await guestsRoutes(app, {
    authenticate,
    authorizeAdmin,
    guestsService
  });
  await roleAssignmentsRoutes(app, {
    authenticate,
    authorizeAdmin,
    roleAssignmentsService
  });
  await targetApplicationsRoutes(app, {
    authenticate,
    authorizeAdmin,
    targetApplicationsService
  });

  app.addHook('onClose', async () => {
    if (ownsPrisma && prisma) {
      await prisma.$disconnect();
    }
  });

  return app;
}

function hasAllRepositories(
  repositories: BuildAppOptions['repositories']
): boolean {
  return Boolean(
    repositories?.appRoleGrantRepository &&
    repositories.auditRepository &&
    repositories.guestLinkageRepository &&
    repositories.orchestrationRequestRepository
  );
}

function resolveRepositories(
  prisma: PrismaClient | undefined,
  overrides: BuildAppOptions['repositories']
): {
  appRoleGrantRepository: AppRoleGrantRepository;
  auditRepository: AuditRepository;
  guestLinkageRepository: GuestLinkageRepository;
  orchestrationRequestRepository: OrchestrationRequestRepository;
} {
  if (!prisma && !hasAllRepositories(overrides)) {
    throw new Error(
      'A Prisma client or a complete repository override set must be provided.'
    );
  }

  return {
    appRoleGrantRepository:
      overrides?.appRoleGrantRepository ??
      new AppRoleGrantRepository(prisma as PrismaClient),
    auditRepository:
      overrides?.auditRepository ?? new AuditRepository(prisma as PrismaClient),
    guestLinkageRepository:
      overrides?.guestLinkageRepository ??
      new GuestLinkageRepository(prisma as PrismaClient),
    orchestrationRequestRepository:
      overrides?.orchestrationRequestRepository ??
      new OrchestrationRequestRepository(prisma as PrismaClient)
  };
}
