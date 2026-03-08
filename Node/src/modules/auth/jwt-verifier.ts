import type { JWTPayload } from 'jose';
import { createRemoteJWKSet, jwtVerify } from 'jose';

import type { AppConfig } from '../../config/env';
import { UnauthorizedError } from '../../shared/errors/errors';

export type JwtClaims = JWTPayload & Record<string, unknown>;

export interface JwtTokenVerifier {
  verify(token: string): Promise<{ claims: JwtClaims }>;
}

export class JoseJwtTokenVerifier implements JwtTokenVerifier {
  private readonly jwks;

  public constructor(
    private readonly config: Pick<
      AppConfig,
      | 'INBOUND_JWT_AUDIENCE'
      | 'INBOUND_JWT_CLOCK_TOLERANCE_SECONDS'
      | 'INBOUND_JWT_ISSUER'
      | 'INBOUND_JWT_JWKS_URI'
    >
  ) {
    this.jwks = createRemoteJWKSet(new URL(config.INBOUND_JWT_JWKS_URI));
  }

  public async verify(token: string): Promise<{ claims: JwtClaims }> {
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        audience: this.config.INBOUND_JWT_AUDIENCE,
        clockTolerance: this.config.INBOUND_JWT_CLOCK_TOLERANCE_SECONDS,
        issuer: this.config.INBOUND_JWT_ISSUER
      });

      return {
        claims: payload as JwtClaims
      };
    } catch {
      throw new UnauthorizedError('Bearer token validation failed.');
    }
  }
}
