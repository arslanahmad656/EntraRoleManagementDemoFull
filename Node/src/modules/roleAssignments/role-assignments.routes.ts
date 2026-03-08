import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';

import type { RoleAssignmentsService } from './role-assignments.service';
import {
  ensureRoleAssignmentsBodySchema,
  ensureRoleAssignmentsResponseSchema,
  roleAssignmentErrorResponses
} from './role-assignments.schemas';

export async function roleAssignmentsRoutes(
  app: FastifyInstance<any, any, any, any, any>,
  dependencies: {
    authenticate: preHandlerHookHandler;
    authorizeAdmin: preHandlerHookHandler;
    roleAssignmentsService: RoleAssignmentsService;
  }
): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.route({
    handler: async (request) =>
      dependencies.roleAssignmentsService.ensureAssignments({
        ...request.body,
        correlationId: request.correlationId,
        requestedBy: request.authContext?.requestedBy ?? 'jwt-client'
      }),
    method: 'POST',
    preHandler: [dependencies.authenticate, dependencies.authorizeAdmin],
    schema: {
      body: ensureRoleAssignmentsBodySchema,
      response: {
        200: ensureRoleAssignmentsResponseSchema,
        ...roleAssignmentErrorResponses
      },
      security: [{ bearerAuth: [] }],
      summary:
        'Resolve target application role values and add only missing assignments.',
      tags: ['Role Assignments']
    },
    url: '/api/role-assignments/ensure'
  });
}
