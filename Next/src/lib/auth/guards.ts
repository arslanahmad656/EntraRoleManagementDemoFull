import "server-only";

import { UserStatus } from "@prisma/client";
import { cache } from "react";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import type { EntraIdentity } from "@/lib/auth/entra-profile";
import { refreshUserLifecycleFromAppState } from "@/lib/auth/refresh-user-lifecycle";
import { syncAuthenticatedUser } from "@/lib/auth/sync-user";
import { prisma } from "@/lib/prisma";

type SessionIdentity = EntraIdentity & {
  localUserId?: string;
};

async function resolveLocalUser(identity: SessionIdentity) {
  const existingUser =
    (identity.localUserId
      ? await prisma.user.findUnique({ where: { id: identity.localUserId } })
      : null) ??
    (await prisma.user.findFirst({
      where: {
        OR: [
          {
            entraTenantId: identity.tenantId,
            entraObjectId: identity.objectId,
          },
          { email: identity.email },
        ],
      },
    }));

  const user = existingUser ?? (await syncAuthenticatedUser(identity)).user;

  return refreshUserLifecycleFromAppState(identity, user);
}

export const getOptionalCurrentUserContext = cache(async () => {
  const session = await auth();

  if (!session?.user?.email || !session.user.entraTenantId || !session.user.entraObjectId) {
    return null;
  }

  const user = await resolveLocalUser({
    localUserId: session.user.localUserId,
    tenantId: session.user.entraTenantId,
    objectId: session.user.entraObjectId,
    email: session.user.email,
    preferredUsername:
      session.user.preferredUsername ?? session.user.email,
    displayName: session.user.name ?? session.user.email,
    tokenRoles: session.user.tokenRoles ?? [],
  });

  return { session, user };
});

export async function requireAuthenticated() {
  const context = await getOptionalCurrentUserContext();

  if (!context) {
    redirect("/login");
  }

  return context.session;
}

export async function requireActiveUser() {
  const context = await getOptionalCurrentUserContext();

  if (!context) {
    redirect("/login");
  }

  switch (context.user.status) {
    case UserStatus.PendingActivation:
      redirect("/pending-activation");
    case UserStatus.Suspended:
      redirect("/suspended");
    case UserStatus.Disabled:
      redirect("/disabled");
    case UserStatus.Active:
      return context;
  }
}

export async function requireEntraRole(...roles: string[]) {
  const session = await requireAuthenticated();

  if (
    roles.length > 0 &&
    !roles.some((role) => session.user.tokenRoles?.includes(role))
  ) {
    redirect("/unauthorized");
  }

  return session;
}

export async function requireBusinessAccess(...roles: string[]) {
  const context = await requireActiveUser();

  if (
    roles.length > 0 &&
    !roles.some((role) => context.session.user.tokenRoles?.includes(role))
  ) {
    redirect("/unauthorized");
  }

  return context;
}
