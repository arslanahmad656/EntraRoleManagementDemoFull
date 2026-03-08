import "server-only";

import { UserStatus } from "@prisma/client";

import type { EntraIdentity } from "@/lib/auth/entra-profile";
import { prisma } from "@/lib/prisma";

export async function syncAuthenticatedUser(identity: EntraIdentity) {
  const objectMatchedUser = await prisma.user.findFirst({
    where: {
      entraTenantId: identity.tenantId,
      entraObjectId: identity.objectId,
    },
  });
  const emailMatchedUser = objectMatchedUser
    ? null
    : await prisma.user.findUnique({
        where: {
          email: identity.email,
        },
      });
  const emailConflictUser =
    objectMatchedUser && objectMatchedUser.email !== identity.email
      ? await prisma.user.findUnique({
          where: {
            email: identity.email,
          },
        })
      : null;
  const existingUser = objectMatchedUser ?? emailMatchedUser;
  const resolvedEmail =
    emailConflictUser && emailConflictUser.id !== objectMatchedUser?.id
      ? existingUser?.email ?? identity.email
      : identity.email;

  const user = existingUser
    ? await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          email: resolvedEmail,
          preferredUsername: identity.preferredUsername,
          displayName: identity.displayName,
          entraTenantId: identity.tenantId,
          entraObjectId: identity.objectId,
          lastLoginAt: new Date(),
        },
      })
    : await prisma.user.create({
        data: {
          email: identity.email,
          preferredUsername: identity.preferredUsername,
          displayName: identity.displayName,
          entraTenantId: identity.tenantId,
          entraObjectId: identity.objectId,
          status: UserStatus.PendingActivation,
          lastLoginAt: new Date(),
        },
      });

  await prisma.userRoleSnapshot.create({
    data: {
      userId: user.id,
      roles: identity.tokenRoles,
    },
  });

  return { user };
}
