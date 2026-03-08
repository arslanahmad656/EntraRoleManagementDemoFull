import { z } from "zod";

export const targetAppRoleSchema = z.object({
  id: z.string(),
  value: z.string(),
  displayName: z.string(),
  description: z.string(),
  allowedMemberTypes: z.array(z.string()),
  isEnabled: z.boolean(),
});

export const inviteGuestRequestSchema = z.object({
  email: z.email(),
  displayName: z.string().min(2).max(120),
  redirectUrl: z.string().url(),
  sendInvitationMessage: z.boolean(),
  roleValues: z.array(z.string().min(1)).min(1),
  idempotencyKey: z.string().min(3).max(100),
});

export const inviteGuestResponseSchema = z.object({
  operation: z.string(),
  entraUserId: z.string(),
  invitationStatus: z.string(),
  assignedRoles: z.array(z.string()),
  alreadyAssignedRoles: z.array(z.string()),
});

export const guestByEmailResponseSchema = z
  .object({
    entraUserId: z.string().optional(),
    email: z.string().optional(),
    displayName: z.string().nullable().optional(),
    invitationStatus: z.string().optional(),
    externalUserState: z.string().nullable().optional(),
    assignedRoles: z.array(z.string()).optional(),
    alreadyAssignedRoles: z.array(z.string()).optional(),
    userType: z.string().optional(),
    createdDateTime: z.string().optional(),
  })
  .passthrough();

export const redriveGuestRequestSchema = z.object({
  redirectUrl: z.string().url(),
  sendInvitationMessage: z.boolean(),
});

export const redriveGuestResponseSchema = z
  .object({
    operation: z.string().optional(),
    entraUserId: z.string().optional(),
    invitationStatus: z.string().optional(),
    result: z.string().optional(),
  })
  .passthrough();

export const ensureRoleAssignmentsRequestSchema = z.object({
  entraUserId: z.string().uuid(),
  roleValues: z.array(z.string().min(1)).min(1),
});

export const ensureRoleAssignmentsResponseSchema = z
  .object({
    entraUserId: z.string().optional(),
    assignedRoles: z.array(z.string()).optional(),
    alreadyAssignedRoles: z.array(z.string()).optional(),
    operation: z.string().optional(),
  })
  .passthrough();

export type TargetAppRole = z.infer<typeof targetAppRoleSchema>;
export type InviteGuestRequest = z.infer<typeof inviteGuestRequestSchema>;
export type InviteGuestResponse = z.infer<typeof inviteGuestResponseSchema>;
export type GuestByEmailResponse = z.infer<typeof guestByEmailResponseSchema>;
export type RedriveGuestRequest = z.infer<typeof redriveGuestRequestSchema>;
export type RedriveGuestResponse = z.infer<typeof redriveGuestResponseSchema>;
export type EnsureRoleAssignmentsRequest = z.infer<
  typeof ensureRoleAssignmentsRequestSchema
>;
export type EnsureRoleAssignmentsResponse = z.infer<
  typeof ensureRoleAssignmentsResponseSchema
>;
