import { z } from "zod";

const entraProfileSchema = z
  .object({
    tid: z.string().min(1),
    oid: z.string().min(1),
    preferred_username: z.string().optional(),
    email: z.string().optional(),
    upn: z.string().optional(),
    name: z.string().optional(),
    roles: z.array(z.string()).optional(),
  })
  .passthrough();

export type EntraIdentity = {
  tenantId: string;
  objectId: string;
  email: string;
  preferredUsername: string;
  displayName: string;
  tokenRoles: string[];
};

export function mapEntraProfile(rawProfile: unknown): EntraIdentity {
  const profile = entraProfileSchema.parse(rawProfile);

  const email =
    profile.email ?? profile.preferred_username ?? profile.upn ?? null;

  if (!email) {
    throw new Error("Microsoft Entra profile did not include an email identity.");
  }

  return {
    tenantId: profile.tid,
    objectId: profile.oid,
    email,
    preferredUsername: profile.preferred_username ?? email,
    displayName: profile.name ?? profile.preferred_username ?? email,
    tokenRoles: [...new Set(profile.roles ?? [])].sort(),
  };
}
