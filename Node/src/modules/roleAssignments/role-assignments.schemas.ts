import { z } from 'zod';

import { problemDetailsSchema, roleSummarySchema } from '../../shared/schemas';

export const ensureRoleAssignmentsBodySchema = z.object({
  entraUserId: z.string().trim().min(1),
  roleValues: z.array(z.string().trim().min(1)).default([])
});

export const ensureRoleAssignmentsResponseSchema = z.object({
  addedRoles: z.array(roleSummarySchema),
  alreadyAssignedRoles: z.array(roleSummarySchema),
  entraUserId: z.string(),
  targetAppObjectId: z.string()
});

export const roleAssignmentErrorResponses = {
  400: problemDetailsSchema,
  401: problemDetailsSchema,
  404: problemDetailsSchema,
  502: problemDetailsSchema
};
