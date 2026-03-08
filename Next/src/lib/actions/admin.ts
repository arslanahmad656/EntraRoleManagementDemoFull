"use server";

import { UserStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";

import {
  fromZodError,
  getErrorMessage,
  type ActionResult,
} from "@/lib/action-result";
import { ADMIN_CAPABILITY_ROLES } from "@/lib/app-roles";
import { requireBusinessAccess } from "@/lib/auth/guards";
import { recordAuditEvent, toAuditMetadata } from "@/lib/audit";
import { env } from "@/lib/env";
import {
  ensureRoleAssignments,
  getGuestByEmail,
  getOrchestrationErrorMessage,
  inviteGuest,
  redriveGuest,
} from "@/lib/orchestration/client";
import type {
  EnsureRoleAssignmentsResponse,
  GuestByEmailResponse,
  InviteGuestResponse,
  RedriveGuestResponse,
} from "@/lib/orchestration/dto";
import { prisma } from "@/lib/prisma";
import {
  ensureRoleAssignmentsFormSchema,
  guestLookupFormSchema,
  inviteGuestFormSchema,
  redriveGuestFormSchema,
  updateUserStatusFormSchema,
  type EnsureRoleAssignmentsFormValues,
  type GuestLookupFormValues,
  type InviteGuestFormValues,
  type RedriveGuestFormValues,
  type UpdateUserStatusFormValues,
} from "@/lib/validation/admin";

function refreshAdminPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/admin/invitations");
  revalidatePath("/admin/users");
}

export async function inviteGuestAction(
  input: InviteGuestFormValues,
): Promise<ActionResult<InviteGuestResponse>> {
  const parsed = inviteGuestFormSchema.safeParse(input);

  if (!parsed.success) {
    return fromZodError(parsed.error);
  }

  const { user } = await requireBusinessAccess(...ADMIN_CAPABILITY_ROLES);

  try {
    const result = await inviteGuest(parsed.data);
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: parsed.data.email }, { entraObjectId: result.entraUserId }],
      },
    });

    const localUser = existingUser
      ? await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            email: parsed.data.email,
            displayName: parsed.data.displayName,
            preferredUsername: parsed.data.email,
            entraTenantId: env.REALAPP_TOKEN_TENANT_ID,
            entraObjectId: result.entraUserId,
            status: UserStatus.PendingActivation,
            invitedAt: new Date(),
          },
        })
      : await prisma.user.create({
          data: {
            email: parsed.data.email,
            displayName: parsed.data.displayName,
            preferredUsername: parsed.data.email,
            entraTenantId: env.REALAPP_TOKEN_TENANT_ID,
            entraObjectId: result.entraUserId,
            status: UserStatus.PendingActivation,
            invitedAt: new Date(),
          },
        });

    await recordAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "GUEST_INVITED",
      entityType: "User",
      entityId: localUser.id,
      summary: `Invited ${parsed.data.email} through the orchestration API.`,
      metadata: toAuditMetadata({
        roleValues: parsed.data.roleValues,
        orchestrationResult: result,
      }),
    });

    refreshAdminPaths();

    return {
      status: "success",
      message: `${parsed.data.email} was invited and staged locally as PendingActivation.`,
      data: result,
    };
  } catch (error) {
    return {
      status: "error",
      message: getOrchestrationErrorMessage(error),
    };
  }
}

export async function lookupGuestByEmailAction(
  input: GuestLookupFormValues,
): Promise<ActionResult<GuestByEmailResponse | null>> {
  const parsed = guestLookupFormSchema.safeParse(input);

  if (!parsed.success) {
    return fromZodError(parsed.error);
  }

  const { user } = await requireBusinessAccess(...ADMIN_CAPABILITY_ROLES);

  try {
    const result = await getGuestByEmail(parsed.data.email);

    await recordAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "GUEST_LOOKUP",
      entityType: "GuestLookup",
      entityId: result?.entraUserId ?? null,
      summary: `Looked up guest state for ${parsed.data.email}.`,
      metadata: toAuditMetadata({
        email: parsed.data.email,
        found: Boolean(result),
      }),
    });

    return {
      status: "success",
      message: result
        ? `Found orchestration record for ${parsed.data.email}.`
        : `No orchestration guest record exists for ${parsed.data.email}.`,
      data: result,
    };
  } catch (error) {
    return {
      status: "error",
      message: getOrchestrationErrorMessage(error),
    };
  }
}

export async function redriveGuestAction(
  input: RedriveGuestFormValues,
): Promise<ActionResult<RedriveGuestResponse>> {
  const parsed = redriveGuestFormSchema.safeParse(input);

  if (!parsed.success) {
    return fromZodError(parsed.error);
  }

  const { user } = await requireBusinessAccess(...ADMIN_CAPABILITY_ROLES);

  try {
    const result = await redriveGuest(parsed.data.entraUserId, {
      redirectUrl: parsed.data.redirectUrl,
      sendInvitationMessage: parsed.data.sendInvitationMessage,
    });

    await recordAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "INVITATION_REDRIVE",
      entityType: "User",
      entityId: parsed.data.entraUserId,
      summary: `Redrove guest invitation for ${parsed.data.entraUserId}.`,
      metadata: toAuditMetadata(result),
    });

    refreshAdminPaths();

    return {
      status: "success",
      message: "Invitation redrive submitted to the orchestration API.",
      data: result,
    };
  } catch (error) {
    return {
      status: "error",
      message: getOrchestrationErrorMessage(error),
    };
  }
}

export async function ensureRoleAssignmentsAction(
  input: EnsureRoleAssignmentsFormValues,
): Promise<ActionResult<EnsureRoleAssignmentsResponse>> {
  const parsed = ensureRoleAssignmentsFormSchema.safeParse(input);

  if (!parsed.success) {
    return fromZodError(parsed.error);
  }

  const { user } = await requireBusinessAccess(...ADMIN_CAPABILITY_ROLES);

  try {
    const result = await ensureRoleAssignments(parsed.data);

    await recordAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "ROLE_ASSIGNMENTS_ENSURED",
      entityType: "User",
      entityId: parsed.data.entraUserId,
      summary: `Ensured orchestration role assignments for ${parsed.data.entraUserId}.`,
      metadata: toAuditMetadata({
        requestedRoles: parsed.data.roleValues,
        orchestrationResult: result,
      }),
    });

    refreshAdminPaths();

    return {
      status: "success",
      message: "Role assignment ensure request completed.",
      data: result,
    };
  } catch (error) {
    return {
      status: "error",
      message: getOrchestrationErrorMessage(error),
    };
  }
}

export async function updateUserStatusAction(
  input: UpdateUserStatusFormValues,
): Promise<ActionResult> {
  const parsed = updateUserStatusFormSchema.safeParse(input);

  if (!parsed.success) {
    return fromZodError(parsed.error);
  }

  const { user } = await requireBusinessAccess(...ADMIN_CAPABILITY_ROLES);

  try {
    const timestamp = new Date();
    const updatedUser = await prisma.user.update({
      where: { id: parsed.data.userId },
      data: {
        status: parsed.data.status,
        activatedAt:
          parsed.data.status === UserStatus.Active ? timestamp : undefined,
        suspendedAt:
          parsed.data.status === UserStatus.Suspended ? timestamp : undefined,
        disabledAt:
          parsed.data.status === UserStatus.Disabled ? timestamp : undefined,
      },
    });

    await recordAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "LOCAL_USER_STATUS_UPDATED",
      entityType: "User",
      entityId: updatedUser.id,
      summary: `Changed local lifecycle state for ${updatedUser.email} to ${updatedUser.status}.`,
      metadata: toAuditMetadata({
        status: updatedUser.status,
      }),
    });

    refreshAdminPaths();

    return {
      status: "success",
      message: `${updatedUser.email} is now ${updatedUser.status}.`,
    };
  } catch (error) {
    return {
      status: "error",
      message: getErrorMessage(error, "Unable to update the local user status."),
    };
  }
}
