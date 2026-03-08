import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

import { env } from "@/lib/env";
import { mapEntraProfile } from "@/lib/auth/entra-profile";
import { syncAuthenticatedUser } from "@/lib/auth/sync-user";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    MicrosoftEntraID({
      clientId: env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
      authorization: {
        params: {
          scope: "openid profile email",
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.provider === "microsoft-entra-id" && profile) {
        try {
          const identity = mapEntraProfile(profile);
          const { user } = await syncAuthenticatedUser(identity);

          token.localUserId = user.id;
          token.entraTenantId = identity.tenantId;
          token.entraObjectId = identity.objectId;
          token.preferredUsername = identity.preferredUsername;
          token.tokenRoles = identity.tokenRoles;
          token.email = identity.email;
          token.name = identity.displayName;
        } catch (error) {
          console.error("Failed to sync the authenticated Entra user.", {
            error,
            tenantId:
              typeof profile === "object" && profile && "tid" in profile
                ? profile.tid
                : null,
            objectId:
              typeof profile === "object" && profile && "oid" in profile
                ? profile.oid
                : null,
            preferredUsername:
              typeof profile === "object" &&
              profile &&
              "preferred_username" in profile
                ? profile.preferred_username
                : null,
            email:
              typeof profile === "object" && profile && "email" in profile
                ? profile.email
                : null,
          });
          throw error;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.localUserId = token.localUserId;
        session.user.entraTenantId = token.entraTenantId;
        session.user.entraObjectId = token.entraObjectId;
        session.user.preferredUsername = token.preferredUsername;
        session.user.tokenRoles = token.tokenRoles ?? [];
        session.user.email = token.email ?? session.user.email ?? null;
        session.user.name = token.name ?? session.user.name ?? null;
      }

      return session;
    },
  },
});
