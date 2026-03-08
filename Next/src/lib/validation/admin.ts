import { UserStatus } from "@prisma/client";
import { z } from "zod";

const nonEmptyRoleArray = z.array(z.string().min(1)).min(1);

export const inviteGuestFormSchema = z.object({
  email: z.email(),
  displayName: z.string().min(2).max(120),
  redirectUrl: z.string().url(),
  sendInvitationMessage: z.boolean(),
  roleValues: nonEmptyRoleArray,
  idempotencyKey: z.string().min(3).max(100),
});

export const guestLookupFormSchema = z.object({
  email: z.email(),
});

export const redriveGuestFormSchema = z.object({
  entraUserId: z.string().uuid(),
  redirectUrl: z.string().url(),
  sendInvitationMessage: z.boolean(),
});

export const ensureRoleAssignmentsFormSchema = z.object({
  entraUserId: z.string().uuid(),
  roleValues: nonEmptyRoleArray,
});

export const updateUserStatusFormSchema = z.object({
  userId: z.string().min(1),
  status: z.nativeEnum(UserStatus),
});

export type InviteGuestFormValues = z.infer<typeof inviteGuestFormSchema>;
export type GuestLookupFormValues = z.infer<typeof guestLookupFormSchema>;
export type RedriveGuestFormValues = z.infer<typeof redriveGuestFormSchema>;
export type EnsureRoleAssignmentsFormValues = z.infer<
  typeof ensureRoleAssignmentsFormSchema
>;
export type UpdateUserStatusFormValues = z.infer<
  typeof updateUserStatusFormSchema
>;
