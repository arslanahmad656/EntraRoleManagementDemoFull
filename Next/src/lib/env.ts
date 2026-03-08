import "server-only";

import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(1),
  AUTH_MICROSOFT_ENTRA_ID_ID: z.string().min(1),
  AUTH_MICROSOFT_ENTRA_ID_SECRET: z.string().min(1),
  AUTH_MICROSOFT_ENTRA_ID_ISSUER: z.string().url(),
  APP_BASE_URL: z.string().url(),
  ORCHESTRATION_API_BASE_URL: z.string().url(),
  ORCHESTRATION_API_AUDIENCE: z.string().min(1),
  REALAPP_TOKEN_TENANT_ID: z.string().min(1),
  REALAPP_TOKEN_CLIENT_ID: z.string().min(1),
  REALAPP_TOKEN_CLIENT_SECRET: z.string().min(1),
});

export const env = envSchema.parse(process.env);

export function getOrchestrationScope() {
  return `${env.ORCHESTRATION_API_AUDIENCE.replace(/\/$/, "")}/.default`;
}
