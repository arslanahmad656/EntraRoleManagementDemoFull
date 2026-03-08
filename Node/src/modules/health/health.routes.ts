import type { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { ServiceUnavailableError } from '../../shared/errors/errors';
import { asError } from '../../shared/utils';
import type { TargetApplicationsService } from '../targetApplications/target-applications.service';

const healthResponseSchema = z.object({
  status: z.literal('ok'),
  timestamp: z.string().datetime()
});

const readyResponseSchema = z.object({
  status: z.literal('ready'),
  targetAppObjectId: z.string(),
  timestamp: z.string().datetime()
});

export async function healthRoutes(
  app: FastifyInstance<any, any, any, any, any>,
  dependencies: {
    checkDatabaseReady: () => Promise<void>;
    targetAppObjectId: string;
    targetApplicationsService: TargetApplicationsService;
  }
): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.route({
    handler: async () => ({
      status: 'ok' as const,
      timestamp: new Date().toISOString()
    }),
    method: 'GET',
    schema: {
      response: {
        200: healthResponseSchema
      },
      summary: 'Liveness probe.',
      tags: ['Health']
    },
    url: '/api/health'
  });

  typedApp.route({
    handler: async (request) => {
      try {
        await dependencies.checkDatabaseReady();
        await dependencies.targetApplicationsService.verifyTargetConfiguration(
          request.correlationId
        );
      } catch (error) {
        throw new ServiceUnavailableError(
          'One or more readiness checks failed.',
          {
            reason: asError(error).message
          }
        );
      }

      return {
        status: 'ready' as const,
        targetAppObjectId: dependencies.targetAppObjectId,
        timestamp: new Date().toISOString()
      };
    },
    method: 'GET',
    schema: {
      response: {
        200: readyResponseSchema
      },
      summary:
        'Readiness probe covering PostgreSQL and target application resolution.',
      tags: ['Health']
    },
    url: '/api/ready'
  });
}
