import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';

import type { GuestsService } from './guests.service';
import {
  getGuestByEmailParamsSchema,
  getGuestByEmailResponseSchema,
  guestErrorResponses,
  inviteGuestBodySchema,
  inviteGuestResponseSchema,
  redriveGuestBodySchema,
  redriveGuestParamsSchema,
  redriveGuestResponseSchema
} from './guests.schemas';

export async function guestsRoutes(
  app: FastifyInstance<any, any, any, any, any>,
  dependencies: {
    authenticate: preHandlerHookHandler;
    authorizeAdmin: preHandlerHookHandler;
    guestsService: GuestsService;
  }
): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.route({
    handler: async (request) =>
      dependencies.guestsService.inviteGuest({
        ...request.body,
        correlationId: request.correlationId,
        requestedBy: request.authContext?.requestedBy ?? 'jwt-client'
      }),
    method: 'POST',
    preHandler: [dependencies.authenticate, dependencies.authorizeAdmin],
    schema: {
      body: inviteGuestBodySchema,
      response: {
        200: inviteGuestResponseSchema,
        ...guestErrorResponses
      },
      security: [{ bearerAuth: [] }],
      summary: 'Invite a guest and ensure target app role assignments.',
      tags: ['Guests']
    },
    url: '/api/guests/invite'
  });

  typedApp.route({
    handler: async (request) =>
      dependencies.guestsService.redriveGuest({
        correlationId: request.correlationId,
        entraUserId: request.params.entraUserId,
        ...request.body,
        requestedBy: request.authContext?.requestedBy ?? 'jwt-client'
      }),
    method: 'POST',
    preHandler: [dependencies.authenticate, dependencies.authorizeAdmin],
    schema: {
      body: redriveGuestBodySchema,
      params: redriveGuestParamsSchema,
      response: {
        200: redriveGuestResponseSchema,
        ...guestErrorResponses
      },
      security: [{ bearerAuth: [] }],
      summary:
        'Reset guest redemption and resend the invitation when appropriate.',
      tags: ['Guests']
    },
    url: '/api/guests/:entraUserId/redrive'
  });

  typedApp.route({
    handler: async (request) =>
      dependencies.guestsService.getGuestByEmail({
        correlationId: request.correlationId,
        email: request.params.email
      }),
    method: 'GET',
    preHandler: [dependencies.authenticate, dependencies.authorizeAdmin],
    schema: {
      params: getGuestByEmailParamsSchema,
      response: {
        200: getGuestByEmailResponseSchema,
        ...guestErrorResponses
      },
      security: [{ bearerAuth: [] }],
      summary:
        'Return the Graph-backed guest view and local operational metadata by email.',
      tags: ['Guests']
    },
    url: '/api/guests/by-email/:email'
  });
}
