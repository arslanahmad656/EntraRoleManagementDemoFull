"use server";

import { revalidatePath } from "next/cache";

import {
  fromZodError,
  getErrorMessage,
  type ActionResult,
} from "@/lib/action-result";
import { OPERATIONS_FEATURE_ROLES } from "@/lib/app-roles";
import { requireBusinessAccess } from "@/lib/auth/guards";
import { recordAuditEvent, toAuditMetadata } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  addOrderNoteFormSchema,
  type AddOrderNoteFormValues,
} from "@/lib/validation/orders";

export async function addOrderNoteAction(
  input: AddOrderNoteFormValues,
): Promise<ActionResult> {
  const parsed = addOrderNoteFormSchema.safeParse(input);

  if (!parsed.success) {
    return fromZodError(parsed.error);
  }

  const { user } = await requireBusinessAccess(...OPERATIONS_FEATURE_ROLES);

  try {
    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
      select: { id: true, orderNumber: true },
    });

    if (!order) {
      return {
        status: "error",
        message: "That order could not be found.",
      };
    }

    await prisma.orderNote.create({
      data: {
        orderId: order.id,
        authorUserId: user.id,
        body: parsed.data.body,
      },
    });

    await recordAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "ORDER_NOTE_ADDED",
      entityType: "Order",
      entityId: order.id,
      summary: `Added an order note to ${order.orderNumber}.`,
      metadata: toAuditMetadata({
        notePreview: parsed.data.body.slice(0, 120),
      }),
    });

    revalidatePath("/dashboard");
    revalidatePath("/orders");
    revalidatePath(`/orders/${order.id}`);

    return {
      status: "success",
      message: `Added a new note to ${order.orderNumber}.`,
    };
  } catch (error) {
    return {
      status: "error",
      message: getErrorMessage(error, "Unable to add the order note."),
    };
  }
}
