import { z } from 'zod';

import { problemDetailsSchema, roleSummarySchema } from '../../shared/schemas';

export const targetApplicationRoleSchema = roleSummarySchema.extend({
  allowedMemberTypes: z.array(z.string()),
  isEnabled: z.boolean()
});

export const targetApplicationErrorResponses = {
  401: problemDetailsSchema,
  502: problemDetailsSchema
};
