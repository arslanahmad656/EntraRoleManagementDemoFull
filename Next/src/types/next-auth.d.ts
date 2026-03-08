import "next-auth";
import "next-auth/jwt";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      localUserId?: string;
      entraTenantId?: string;
      entraObjectId?: string;
      preferredUsername?: string | null;
      tokenRoles: string[];
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    localUserId?: string;
    entraTenantId?: string;
    entraObjectId?: string;
    preferredUsername?: string | null;
    tokenRoles?: string[];
  }
}
