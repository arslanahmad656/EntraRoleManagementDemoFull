"use server";

import { DispatchJobStatus, DriverStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";

import {
  fromZodError,
  getErrorMessage,
  type ActionResult,
} from "@/lib/action-result";
import { DISPATCH_WRITE_ROLES } from "@/lib/app-roles";
import { requireBusinessAccess } from "@/lib/auth/guards";
import { recordAuditEvent, toAuditMetadata } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  updateDispatchJobFormSchema,
  type UpdateDispatchJobFormValues,
} from "@/lib/validation/dispatch";

async function syncDriverStatus(driverId: string) {
  const activeJobsCount = await prisma.dispatchJob.count({
    where: {
      driverId,
      status: {
        notIn: [DispatchJobStatus.Delivered, DispatchJobStatus.Cancelled],
      },
    },
  });

  await prisma.driver.update({
    where: { id: driverId },
    data: {
      status:
        activeJobsCount > 0 ? DriverStatus.Assigned : DriverStatus.Available,
    },
  });
}

export async function updateDispatchJobAction(
  input: UpdateDispatchJobFormValues,
): Promise<ActionResult> {
  const parsed = updateDispatchJobFormSchema.safeParse(input);

  if (!parsed.success) {
    return fromZodError(parsed.error);
  }

  const { user } = await requireBusinessAccess(...DISPATCH_WRITE_ROLES);

  try {
    const existingJob = await prisma.dispatchJob.findUnique({
      where: { id: parsed.data.dispatchJobId },
      select: {
        id: true,
        orderId: true,
        jobNumber: true,
        driverId: true,
      },
    });

    if (!existingJob) {
      return {
        status: "error",
        message: "That dispatch job could not be found.",
      };
    }

    const now = new Date();
    const updatedJob = await prisma.dispatchJob.update({
      where: { id: existingJob.id },
      data: {
        driverId: parsed.data.driverId,
        status: parsed.data.status,
        lastCheckpoint: parsed.data.lastCheckpoint,
        actualDepartureAt:
          parsed.data.status === DispatchJobStatus.InTransit ? now : undefined,
        completedAt:
          parsed.data.status === DispatchJobStatus.Delivered ? now : null,
      },
    });

    if (existingJob.driverId) {
      await syncDriverStatus(existingJob.driverId);
    }

    if (updatedJob.driverId && updatedJob.driverId !== existingJob.driverId) {
      await syncDriverStatus(updatedJob.driverId);
    }

    await recordAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "DISPATCH_JOB_UPDATED",
      entityType: "DispatchJob",
      entityId: updatedJob.id,
      summary: `Updated dispatch job ${updatedJob.jobNumber} to ${updatedJob.status}.`,
      metadata: toAuditMetadata({
        driverId: updatedJob.driverId,
        status: updatedJob.status,
        checkpoint: updatedJob.lastCheckpoint,
      }),
    });

    revalidatePath("/dashboard");
    revalidatePath("/dispatch");
    revalidatePath("/orders");
    revalidatePath(`/orders/${existingJob.orderId}`);

    return {
      status: "success",
      message: `${updatedJob.jobNumber} is now ${updatedJob.status}.`,
    };
  } catch (error) {
    return {
      status: "error",
      message: getErrorMessage(error, "Unable to update the dispatch job."),
    };
  }
}
