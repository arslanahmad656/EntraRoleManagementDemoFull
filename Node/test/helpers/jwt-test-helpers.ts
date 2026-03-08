import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';

type GeneratedKeyPair = Awaited<ReturnType<typeof generateKeyPair>>;

export interface JwtTestIssuer {
  audience: string;
  close(): Promise<void>;
  issuer: string;
  jwksUri: string;
  signToken(options?: {
    audience?: string;
    callerId?: string;
    issuer?: string;
    roleClaimName?: string;
    roles?: string[];
  }): Promise<string>;
  signTokenWithUntrustedKey(options?: {
    audience?: string;
    callerId?: string;
    issuer?: string;
    roleClaimName?: string;
    roles?: string[];
  }): Promise<string>;
}

export async function createJwtTestIssuer(options?: {
  audience?: string;
  issuer?: string;
}): Promise<JwtTestIssuer> {
  const issuer = options?.issuer ?? 'https://issuer.example.test/tenant/v2.0';
  const audience =
    options?.audience ?? 'api://entra-graph-orchestration-service';
  const trustedKeyPair = await generateKeyPair('RS256');
  const untrustedKeyPair = await generateKeyPair('RS256');
  const trustedJwk = await exportPublicJwk(trustedKeyPair.publicKey, 'trusted');
  const server = createServer((request, response) => {
    if (request.url !== '/jwks.json') {
      response.writeHead(404).end();
      return;
    }

    response
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ keys: [trustedJwk] }));
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const { port } = server.address() as AddressInfo;

  return {
    audience,
    close: async () => {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });
    },
    issuer,
    jwksUri: `http://127.0.0.1:${port}/jwks.json`,
    signToken: async (tokenOptions) =>
      signAccessToken({
        audience: tokenOptions?.audience ?? audience,
        callerId: tokenOptions?.callerId,
        issuer: tokenOptions?.issuer ?? issuer,
        keyId: 'trusted',
        privateKey: trustedKeyPair.privateKey,
        roleClaimName: tokenOptions?.roleClaimName,
        roles: tokenOptions?.roles
      }),
    signTokenWithUntrustedKey: async (tokenOptions) =>
      signAccessToken({
        audience: tokenOptions?.audience ?? audience,
        callerId: tokenOptions?.callerId,
        issuer: tokenOptions?.issuer ?? issuer,
        keyId: 'untrusted',
        privateKey: untrustedKeyPair.privateKey,
        roleClaimName: tokenOptions?.roleClaimName,
        roles: tokenOptions?.roles
      })
  };
}

async function exportPublicJwk(
  publicKey: GeneratedKeyPair['publicKey'],
  keyId: string
): Promise<JWK> {
  const jwk = await exportJWK(publicKey);

  return {
    ...jwk,
    alg: 'RS256',
    kid: keyId,
    use: 'sig'
  };
}

async function signAccessToken(options: {
  audience: string;
  callerId?: string;
  issuer: string;
  keyId: string;
  privateKey: GeneratedKeyPair['privateKey'];
  roleClaimName?: string;
  roles?: string[];
}): Promise<string> {
  const roleClaimName = options.roleClaimName ?? 'roles';
  const callerId = options.callerId ?? 'dispatch-service';

  return new SignJWT({
    [roleClaimName]: options.roles ?? [],
    azp: callerId,
    sub: callerId
  })
    .setProtectedHeader({
      alg: 'RS256',
      kid: options.keyId,
      typ: 'JWT'
    })
    .setIssuedAt()
    .setExpirationTime('5m')
    .setIssuer(options.issuer)
    .setAudience(options.audience)
    .sign(options.privateKey);
}
