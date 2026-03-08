import type { FastifyInstance } from 'fastify';

export async function registerRequestContext(
  app: FastifyInstance<any, any, any, any, any>
): Promise<void> {
  app.addHook('onRequest', async (request, reply) => {
    const incomingCorrelationId = request.headers['x-correlation-id'];

    request.correlationId =
      typeof incomingCorrelationId === 'string' &&
      incomingCorrelationId.trim().length > 0
        ? incomingCorrelationId
        : request.id;

    reply.header('x-correlation-id', request.correlationId);
  });
}
