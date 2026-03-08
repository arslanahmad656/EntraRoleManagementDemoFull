import { z } from 'zod';

import {
  invitationStatusSchema,
  problemDetailsSchema,
  roleSummarySchema
} from '../../shared/schemas';

export const inviteGuestBodySchema = z.object({
  displayName: z.string().trim().min(1).optional(),
  email: z.string().trim().email(),
  idempotencyKey: z.string().trim().min(1).optional(),
  redirectUrl: z.string().url().optional(),
  roleValues: z.array(z.string().trim().min(1)).default([]),
  sendInvitationMessage: z.boolean().default(true)
});

export const inviteGuestResponseSchema = z.object({
  alreadyAssignedRoles: z.array(roleSummarySchema),
  assignedRoles: z.array(roleSummarySchema),
  entraUserId: z.string(),
  invitationStatus: invitationStatusSchema,
  operation: z.enum([
    'Invited',
    'AlreadyExists',
    'AlreadyAssigned',
    'InvitedAndAssigned',
    'Updated'
  ])
});

export const redriveGuestParamsSchema = z.object({
  entraUserId: z.string().trim().min(1)
});

export const redriveGuestBodySchema = z
  .object({
    redirectUrl: z.string().url().optional(),
    sendInvitationMessage: z.boolean().optional()
  })
  .default({});

export const redriveGuestResponseSchema = z.object({
  email: z.string().email(),
  entraUserId: z.string(),
  externalUserState: z.string().nullable().optional(),
  externalUserStateChangeDateTime: z.string().nullable().optional(),
  invitationStatus: invitationStatusSchema,
  redrivenAt: z.string().datetime()
});

export const getGuestByEmailParamsSchema = z.object({
  email: z.string().trim().email()
});

const graphIdentitySchema = z.object({
  issuer: z.string().nullable().optional(),
  issuerAssignedId: z.string().nullable().optional(),
  signInType: z.string().nullable().optional()
});

const graphUserSchema = z.object({
  displayName: z.string().nullable().optional(),
  externalUserState: z.string().nullable().optional(),
  externalUserStateChangeDateTime: z.string().nullable().optional(),
  id: z.string(),
  identities: z.array(graphIdentitySchema),
  mail: z.string().nullable().optional(),
  otherMails: z.array(z.string()),
  userPrincipalName: z.string().nullable().optional(),
  userType: z.string().nullable().optional()
});

export const getGuestByEmailResponseSchema = z.object({
  currentRoleAssignments: z.array(roleSummarySchema),
  guest: graphUserSchema,
  invitationStatus: invitationStatusSchema,
  localMetadata: z.object({
    cachedRoleGrants: z.array(
      z.object({
        grantedAt: z.string().datetime(),
        lastVerifiedAt: z.string().datetime(),
        targetAppObjectId: z.string(),
        targetAppRoleId: z.string(),
        targetAppRoleValue: z.string()
      })
    ),
    linkage: z
      .object({
        createdAt: z.string().datetime(),
        externalEmail: z.string().email(),
        lastInvitationSentAt: z.string().datetime().nullable().optional(),
        lastRedriveAt: z.string().datetime().nullable().optional(),
        updatedAt: z.string().datetime()
      })
      .nullable()
  })
});

export const guestErrorResponses = {
  400: problemDetailsSchema,
  401: problemDetailsSchema,
  404: problemDetailsSchema,
  409: problemDetailsSchema,
  502: problemDetailsSchema
};
