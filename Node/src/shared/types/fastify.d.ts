import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    authContext?: {
      callerId: string;
      roles: string[];
      requestedBy: string;
    };
    correlationId: string;
  }
}
