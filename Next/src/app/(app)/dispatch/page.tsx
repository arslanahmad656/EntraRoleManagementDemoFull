import { DISPATCH_WRITE_ROLES } from "@/lib/app-roles";
import { requireBusinessAccess } from "@/lib/auth/guards";
import { DispatchBoard } from "@/components/dispatch/dispatch-board";
import { PageIntro } from "@/components/shared/page-intro";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";

export default async function DispatchPage() {
  await requireBusinessAccess(...DISPATCH_WRITE_ROLES);

  const [dispatchJobs, drivers] = await Promise.all([
    prisma.dispatchJob.findMany({
      orderBy: [{ updatedAt: "desc" }],
      include: {
        order: {
          include: {
            customer: true,
          },
        },
      },
    }),
    prisma.driver.findMany({
      orderBy: [{ name: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-8">
      <PageIntro
        eyebrow="Dispatch Board"
        title="Route execution and driver allocation"
        description="Update dispatch status, swap drivers, and capture the latest checkpoint from a single board. All changes are guarded by both Entra roles and the local Active lifecycle state."
      />

      <Card className="rounded-[1.75rem] border-border/70">
        <CardHeader>
          <CardTitle className="text-lg">Live dispatch jobs</CardTitle>
        </CardHeader>
        <CardContent>
          <DispatchBoard
            dispatchJobs={dispatchJobs.map((job) => ({
              id: job.id,
              jobNumber: job.jobNumber,
              status: job.status,
              lastCheckpoint: job.lastCheckpoint,
              plannedDepartureAt: job.plannedDepartureAt?.toISOString() ?? null,
              etaAt: job.etaAt?.toISOString() ?? null,
              driverId: job.driverId,
              orderNumber: job.order.orderNumber,
              customerName: job.order.customer.name,
              route: `${job.order.originCity} to ${job.order.destinationCity}`,
            }))}
            drivers={drivers.map((driver) => ({
              id: driver.id,
              name: driver.name,
              vehicleNumber: driver.vehicleNumber,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
