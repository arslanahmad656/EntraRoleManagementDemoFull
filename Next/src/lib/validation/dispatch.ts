import { DispatchJobStatus } from "@prisma/client";
import { z } from "zod";

export const updateDispatchJobFormSchema = z.object({
  dispatchJobId: z.string().min(1),
  driverId: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : null)),
  status: z.nativeEnum(DispatchJobStatus),
  lastCheckpoint: z
    .string()
    .trim()
    .max(140)
    .optional()
    .transform((value) => (value ? value : null)),
});

export type UpdateDispatchJobFormValues = z.infer<
  typeof updateDispatchJobFormSchema
>;
