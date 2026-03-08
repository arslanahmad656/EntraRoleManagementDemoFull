import { notFound } from "next/navigation";

import {
  OPERATIONS_FEATURE_ROLES,
  VIEWER_READ_ROLES,
} from "@/lib/app-roles";
import { requireBusinessAccess } from "@/lib/auth/guards";
import { OrderNoteForm } from "@/components/orders/order-note-form";
import { PageIntro } from "@/components/shared/page-intro";
import { StatusBadge } from "@/components/shared/status-badges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatDateTime, formatRelativeTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";

type OrderDetailPageProps = {
  params: Promise<{
    orderId: string;
  }>;
};

export default async function OrderDetailPage({
  params,
}: OrderDetailPageProps) {
  const { session } = await requireBusinessAccess(...VIEWER_READ_ROLES);
  const { orderId } = await params;
  const canAddOrderNote = OPERATIONS_FEATURE_ROLES.some((role) =>
    session.user.tokenRoles.includes(role),
  );

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: true,
      dispatchJobs: {
        orderBy: { createdAt: "desc" },
        include: {
          driver: true,
        },
      },
      notes: {
        orderBy: { createdAt: "desc" },
        include: {
          author: true,
        },
      },
    },
  });

  if (!order) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <PageIntro
        eyebrow={order.orderNumber}
        title={`${order.customer.name} · ${order.originCity} to ${order.destinationCity}`}
        description="Order detail combines commercial context, dispatch execution, and operator notes in a single page."
      />

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-3">
              <CardTitle className="text-lg">Order summary</CardTitle>
              <StatusBadge status={order.status} />
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.5rem] bg-secondary/35 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Customer
              </p>
              <p className="mt-2 text-lg font-semibold">{order.customer.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {order.customer.contactEmail}
              </p>
            </div>
            <div className="rounded-[1.5rem] bg-secondary/35 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Commercial value
              </p>
              <p className="mt-2 text-lg font-semibold">
                {formatCurrency(order.totalAmount.toNumber())}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Priority P{order.priority}
              </p>
            </div>
            <div className="rounded-[1.5rem] bg-secondary/35 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Scheduled dispatch
              </p>
              <p className="mt-2 text-sm font-medium">
                {formatDateTime(order.scheduledDispatchAt)}
              </p>
            </div>
            <div className="rounded-[1.5rem] bg-secondary/35 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Delivery promise
              </p>
              <p className="mt-2 text-sm font-medium">
                {formatDateTime(order.promisedDeliveryAt)}
              </p>
            </div>
          </CardContent>
        </Card>

        {canAddOrderNote ? (
          <Card className="rounded-[1.75rem] border-border/70">
            <CardHeader>
              <CardTitle className="text-lg">Add an order note</CardTitle>
            </CardHeader>
            <CardContent>
              <OrderNoteForm orderId={order.id} />
            </CardContent>
          </Card>
        ) : (
          <Card className="rounded-[1.75rem] border-border/70">
            <CardHeader>
              <CardTitle className="text-lg">Operational notes</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-7 text-muted-foreground">
              This role has read-only access to order context. Creating order notes
              requires `RealApp.Operations` or `RealApp.Admin`.
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="rounded-[1.75rem] border-border/70">
        <CardHeader>
          <CardTitle className="text-lg">Dispatch execution</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          {order.dispatchJobs.map((job) => (
            <div
              key={job.id}
              className="rounded-[1.5rem] border border-border/70 bg-secondary/35 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{job.jobNumber}</p>
                  <p className="text-sm text-muted-foreground">
                    {job.driver?.name ?? "Unassigned"} · {job.driver?.vehicleNumber ?? "No vehicle"}
                  </p>
                </div>
                <StatusBadge status={job.status} />
              </div>
              <div className="mt-4 grid gap-3 text-xs text-muted-foreground md:grid-cols-3">
                <div>
                  <p className="font-medium text-foreground">Departure</p>
                  <p>{formatDateTime(job.plannedDepartureAt)}</p>
                </div>
                <div>
                  <p className="font-medium text-foreground">ETA</p>
                  <p>{formatDateTime(job.etaAt)}</p>
                </div>
                <div>
                  <p className="font-medium text-foreground">Checkpoint</p>
                  <p>{job.lastCheckpoint ?? "Awaiting update"}</p>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="rounded-[1.75rem] border-border/70">
        <CardHeader>
          <CardTitle className="text-lg">Operational notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {order.notes.length ? (
            order.notes.map((note) => (
              <div
                key={note.id}
                className="rounded-[1.5rem] border border-border/70 bg-secondary/35 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-medium">
                    {note.author.displayName ?? note.author.email}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatRelativeTime(note.createdAt)}
                  </p>
                </div>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {note.body}
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              No notes have been added for this order yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
