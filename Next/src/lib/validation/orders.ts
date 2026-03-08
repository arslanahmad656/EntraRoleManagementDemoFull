import { z } from "zod";

export const addOrderNoteFormSchema = z.object({
  orderId: z.string().min(1),
  body: z.string().trim().min(3).max(1000),
});

export type AddOrderNoteFormValues = z.infer<typeof addOrderNoteFormSchema>;
