import { z } from 'zod';

export const problemDetailsSchema = z.object({
  code: z.string(),
  correlationId: z.string(),
  detail: z.string().optional(),
  instance: z.string(),
  metadata: z.record(z.unknown()).optional(),
  status: z.number().int(),
  title: z.string(),
  type: z.string()
});

export const roleSummarySchema = z.object({
  description: z.string().nullable().optional(),
  displayName: z.string().nullable().optional(),
  id: z.string(),
  value: z.string()
});

export const invitationStatusSchema = z.enum([
  'PendingAcceptance',
  'Accepted',
  'Unknown'
]);
