import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';

import { DomainError } from '../../shared/errors/domain-error';
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError
} from '../../shared/errors/errors';

export async function registerProblemDetails(
  app: FastifyInstance<any, any, any, any, any>
): Promise<void> {
  app.setNotFoundHandler((request, reply) => {
    const error = new NotFoundError(
      `Route ${request.method} ${request.url} was not found.`
    );
    reply
      .status(error.statusCode)
      .send(toProblemDetails(error, request.correlationId, request.url));
  });

  app.setErrorHandler((error, request, reply) => {
    const normalizedError = normalizeError(error);
    const logMethod = normalizedError.statusCode >= 500 ? 'error' : 'warn';

    request.log[logMethod](
      {
        code: normalizedError.code,
        correlationId: request.correlationId,
        err: error,
        metadata: normalizedError.metadata
      },
      normalizedError.message
    );

    reply
      .status(normalizedError.statusCode)
      .send(
        toProblemDetails(normalizedError, request.correlationId, request.url)
      );
  });
}

function normalizeError(error: unknown): DomainError {
  if (error instanceof DomainError) {
    return error;
  }

  if (error instanceof ZodError) {
    return new ValidationError('Request validation failed.', {
      issues: error.flatten()
    });
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'validation' in error &&
    Array.isArray((error as { validation: unknown[] }).validation)
  ) {
    return new ValidationError('Request validation failed.', {
      issues: (error as { validation: unknown[] }).validation
    });
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'statusCode' in error &&
    (error as { statusCode?: number }).statusCode === 401
  ) {
    return new UnauthorizedError();
  }

  return new DomainError({
    code: 'internal_server_error',
    detail: 'The service encountered an unexpected error.',
    message: 'Internal Server Error',
    statusCode: 500,
    title: 'Internal Server Error'
  });
}

function toProblemDetails(
  error: DomainError,
  correlationId: string,
  instance: string
): Record<string, unknown> {
  return {
    code: error.code,
    correlationId,
    detail: error.detail ?? error.message,
    instance,
    ...(error.metadata ? { metadata: error.metadata } : {}),
    status: error.statusCode,
    title: error.title,
    type: error.type
  };
}
