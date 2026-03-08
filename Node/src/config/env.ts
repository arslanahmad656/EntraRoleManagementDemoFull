import { z } from 'zod';

import { ConfigurationError } from '../shared/errors/errors';

const environmentSchema = z.object({
  DATABASE_URL: z.string().url(),
  ENTRA_TENANT_ID: z.string().uuid(),
  GRAPH_SCOPE: z.string().default('https://graph.microsoft.com/.default'),
  INBOUND_JWT_ADMIN_ROLE: z.string().trim().min(1),
  INBOUND_JWT_AUDIENCE: z.string().trim().min(1),
  INBOUND_JWT_CLOCK_TOLERANCE_SECONDS: z.coerce
    .number()
    .int()
    .min(0)
    .max(300)
    .default(5),
  INBOUND_JWT_ISSUER: z.string().url(),
  INBOUND_JWT_JWKS_URI: z.string().url(),
  INBOUND_JWT_ROLE_CLAIM: z.string().trim().min(1).default('roles'),
  INVITE_REDIRECT_URL: z.string().url(),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  ORCHESTRATION_CLIENT_ID: z.string().uuid(),
  ORCHESTRATION_CLIENT_SECRET: z.string().min(1),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  TARGET_APP_CLIENT_ID: z.string().uuid(),
  TARGET_ENTERPRISE_APP_OBJECT_ID: z.string().uuid()
});

export type AppConfig = z.infer<typeof environmentSchema> & {
  graphBaseUrl: string;
};

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = environmentSchema.safeParse(source);

  if (!parsed.success) {
    throw new ConfigurationError('Environment validation failed.', {
      issues: parsed.error.flatten()
    });
  }

  return {
    ...parsed.data,
    graphBaseUrl: 'https://graph.microsoft.com/v1.0'
  };
}
