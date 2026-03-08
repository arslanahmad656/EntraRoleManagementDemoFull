import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import type { TargetApplicationsService } from './target-applications.service';
import {
  targetApplicationErrorResponses,
  targetApplicationRoleSchema
} from './target-applications.schemas';

export async function targetApplicationsRoutes(
  app: FastifyInstance<any, any, any, any, any>,
  dependencies: {
    authenticate: preHandlerHookHandler;
    authorizeAdmin: preHandlerHookHandler;
    targetApplicationsService: TargetApplicationsService;
  }
): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.route({
    handler: async (request) =>
      dependencies.targetApplicationsService.getRoleCatalog(
        request.correlationId
      ),
    method: 'GET',
    preHandler: [dependencies.authenticate, dependencies.authorizeAdmin],
    schema: {
      response: {
        200: z.array(targetApplicationRoleSchema),
        ...targetApplicationErrorResponses
      },
      security: [{ bearerAuth: [] }],
      summary:
        'Return the app role catalog from the configured target application.',
      tags: ['Target Application']
    },
    url: '/api/target-app/roles'
  });
}
