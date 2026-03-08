import "server-only";

import { UserStatus, type User } from "@prisma/client";

import { APP_ROLES } from "@/lib/app-roles";
import type { EntraIdentity } from "@/lib/auth/entra-profile";
import {
  getGuestByEmail,
  getOrchestrationErrorMessage,
} from "@/lib/orchestration/client";
import type { GuestByEmailResponse } from "@/lib/orchestration/dto";
import { prisma } from "@/lib/prisma";

const appRoleValues = new Set<string>(Object.values(APP_ROLES));

function normalizeState(value?: string | null) {
  return value?.trim().toLowerCase() ?? "";
}

function hasKnownAppRole(roles: string[]) {
  return roles.some((role) => appRoleValues.has(role));
}

function guestLooksReadyForActivation(
  guest: GuestByEmailResponse | null,
  tokenRoles: string[],
) {
  if (hasKnownAppRole(tokenRoles)) {
    return true;
  }

  if (!guest) {
    return false;
  }

  const orchestrationRoles = [
    ...(guest.assignedRoles ?? []),
    ...(guest.alreadyAssignedRoles ?? []),
  ];

  if (hasKnownAppRole(orchestrationRoles)) {
    return true;
  }

  const invitationStatus = normalizeState(guest.invitationStatus);
  const externalUserState = normalizeState(guest.externalUserState);

  return [invitationStatus, externalUserState].some(
    (value) =>
      value.includes("accepted") ||
      value.includes("redeemed") ||
      value.includes("completed"),
  );
}

export async function refreshUserLifecycleFromAppState(
  identity: EntraIdentity,
  user: User,
) {
  if (user.status !== UserStatus.PendingActivation) {
    return user;
  }

  let guest: GuestByEmailResponse | null = null;

  try {
    guest = await getGuestByEmail(identity.email);
  } catch (error) {
    console.error(
      "Failed to refresh the local user lifecycle from the orchestration API.",
      {
        email: identity.email,
        message: getOrchestrationErrorMessage(error),
      },
    );
  }

  if (!guestLooksReadyForActivation(guest, identity.tokenRoles)) {
    return user;
  }

  return prisma.user.update({
    where: { id: user.id },
    data: {
      status: UserStatus.Active,
      activatedAt: user.activatedAt ?? new Date(),
      suspendedAt: null,
      disabledAt: null,
    },
  });
}
