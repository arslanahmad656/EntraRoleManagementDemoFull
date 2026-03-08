import "server-only";

import { z } from "zod";

import { env, getOrchestrationScope } from "@/lib/env";
import {
  ensureRoleAssignmentsRequestSchema,
  ensureRoleAssignmentsResponseSchema,
  guestByEmailResponseSchema,
  inviteGuestRequestSchema,
  inviteGuestResponseSchema,
  redriveGuestRequestSchema,
  redriveGuestResponseSchema,
  targetAppRoleSchema,
  type EnsureRoleAssignmentsRequest,
  type EnsureRoleAssignmentsResponse,
  type GuestByEmailResponse,
  type InviteGuestRequest,
  type InviteGuestResponse,
  type RedriveGuestRequest,
  type RedriveGuestResponse,
  type TargetAppRole,
} from "@/lib/orchestration/dto";

const tokenResponseSchema = z.object({
  access_token: z.string(),
  expires_in: z.number(),
});

class OrchestrationApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: unknown,
  ) {
    super(message);
  }
}

let tokenCache:
  | {
      accessToken: string;
      expiresAt: number;
    }
  | undefined;

async function orchestrationFetch<T>(
  path: string,
  init: RequestInit,
  parser: z.ZodType<T>,
) {
  const accessToken = await getAccessTokenForOrchestrationApi();
  const response = await fetch(`${env.ORCHESTRATION_API_BASE_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...init.headers,
    },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new OrchestrationApiError(
      `Orchestration API call to ${path} failed with status ${response.status}.`,
      response.status,
      details,
    );
  }

  if (response.status === 204) {
    return parser.parse({});
  }

  const data = await response.json();
  return parser.parse(data);
}

export async function getAccessTokenForOrchestrationApi() {
  const now = Date.now();

  if (tokenCache && tokenCache.expiresAt - 60_000 > now) {
    return tokenCache.accessToken;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    // These credentials belong to the real app registration acting as the caller.
    client_id: env.REALAPP_TOKEN_CLIENT_ID,
    client_secret: env.REALAPP_TOKEN_CLIENT_SECRET,
    scope: getOrchestrationScope(),
  });

  const response = await fetch(
    `https://login.microsoftonline.com/${env.REALAPP_TOKEN_TENANT_ID}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      cache: "no-store",
    },
  );

  if (!response.ok) {
    const details = await response.text();
    throw new OrchestrationApiError(
      "Failed to obtain an app-only access token for the orchestration API.",
      response.status,
      details,
    );
  }

  const parsed = tokenResponseSchema.parse(await response.json());
  tokenCache = {
    accessToken: parsed.access_token,
    expiresAt: now + parsed.expires_in * 1000,
  };

  return parsed.access_token;
}

export async function inviteGuest(
  payload: InviteGuestRequest,
): Promise<InviteGuestResponse> {
  return orchestrationFetch(
    "/api/guests/invite",
    {
      method: "POST",
      body: JSON.stringify(inviteGuestRequestSchema.parse(payload)),
    },
    inviteGuestResponseSchema,
  );
}

export async function redriveGuest(
  entraUserId: string,
  payload: RedriveGuestRequest,
): Promise<RedriveGuestResponse> {
  return orchestrationFetch(
    `/api/guests/${entraUserId}/redrive`,
    {
      method: "POST",
      body: JSON.stringify(redriveGuestRequestSchema.parse(payload)),
    },
    redriveGuestResponseSchema,
  );
}

export async function getGuestByEmail(
  email: string,
): Promise<GuestByEmailResponse | null> {
  const accessToken = await getAccessTokenForOrchestrationApi();
  const response = await fetch(
    `${env.ORCHESTRATION_API_BASE_URL}/api/guests/by-email/${encodeURIComponent(email)}`,
    {
      method: "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const details = await response.text();
    throw new OrchestrationApiError(
      `Guest lookup for ${email} failed with status ${response.status}.`,
      response.status,
      details,
    );
  }

  return guestByEmailResponseSchema.parse(await response.json());
}

export async function ensureRoleAssignments(
  payload: EnsureRoleAssignmentsRequest,
): Promise<EnsureRoleAssignmentsResponse> {
  return orchestrationFetch(
    "/api/role-assignments/ensure",
    {
      method: "POST",
      body: JSON.stringify(ensureRoleAssignmentsRequestSchema.parse(payload)),
    },
    ensureRoleAssignmentsResponseSchema,
  );
}

export async function getTargetAppRoles(): Promise<TargetAppRole[]> {
  return orchestrationFetch(
    "/api/target-app/roles",
    { method: "GET" },
    z.array(targetAppRoleSchema),
  );
}

export function getOrchestrationErrorMessage(error: unknown) {
  if (error instanceof OrchestrationApiError && typeof error.details === "string") {
    return `${error.message} ${error.details}`.trim();
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected orchestration error occurred.";
}
