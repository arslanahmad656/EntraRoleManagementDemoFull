import type { preHandlerHookHandler } from 'fastify';

import type { AppConfig } from '../../config/env';
import type { JwtClaims, JwtTokenVerifier } from './jwt-verifier';
import { UnauthorizedError } from '../../shared/errors/errors';

export function buildJwtAuth(
  config: Pick<AppConfig, 'INBOUND_JWT_ROLE_CLAIM'>,
  tokenVerifier: JwtTokenVerifier
): preHandlerHookHandler {
  return async (request) => {
    const authorizationHeader = request.headers.authorization;

    if (typeof authorizationHeader !== 'string') {
      throw new UnauthorizedError('Authorization bearer token is required.');
    }

    const token = extractBearerToken(authorizationHeader);
    const { claims } = await tokenVerifier.verify(token);
    const roles = extractClaimValues(claims, config.INBOUND_JWT_ROLE_CLAIM);
    const callerId = resolveCallerId(claims);

    if (!callerId) {
      throw new UnauthorizedError(
        'Bearer token is missing a usable caller identity claim.'
      );
    }

    request.authContext = {
      callerId,
      requestedBy: callerId,
      roles
    };
  };
}

export function extractClaimValues(
  claims: JwtClaims,
  claimName: string
): string[] {
  const claimValue = claims[claimName];

  if (typeof claimValue === 'string') {
    return claimValue
      .split(' ')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  }

  if (Array.isArray(claimValue)) {
    return claimValue
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  }

  return [];
}

function extractBearerToken(authorizationHeader: string): string {
  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);

  if (!match?.[1]) {
    throw new UnauthorizedError(
      'Authorization header must use the Bearer scheme.'
    );
  }

  return match[1].trim();
}

function resolveCallerId(claims: JwtClaims): string | null {
  for (const claimName of ['appid', 'azp', 'oid', 'sub']) {
    const claimValue = claims[claimName];

    if (typeof claimValue === 'string' && claimValue.trim().length > 0) {
      return claimValue.trim();
    }
  }

  return null;
}
