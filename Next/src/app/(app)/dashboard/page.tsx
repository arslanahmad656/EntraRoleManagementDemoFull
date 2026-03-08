import {
  DispatchJobStatus,
  DriverStatus,
  OrderStatus,
  UserStatus,
} from "@prisma/client";

import { OPERATIONS_FEATURE_ROLES } from "@/lib/app-roles";
import { requireBusinessAccess } from "@/lib/auth/guards";
import { PageIntro } from "@/components/shared/page-intro";
import { StatusBadge } from "@/components/shared/status-badges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatDateTime, formatRelativeTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";

function MetricCard({
  title,
  value,
  detail,
}: {
  title: string;
  value: string | number;
  detail: string;
}) {
  return (
    <Card className="rounded-[1.75rem] border-border/70">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold tracking-tight">{value}</p>
        <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  await requireBusinessAccess(...OPERATIONS_FEATURE_ROLES);

  const [
    openOrdersCount,
    inTransitJobsCount,
    availableDriversCount,
    pendingUsersCount,
    orderValueAggregate,
    orderStatusGroups,
    recentOrders,
    recentAuditEvents,
  ] = await Promise.all([
    prisma.order.count({
      where: {
        status: {
          notIn: [OrderStatus.Delivered, OrderStatus.Cancelled],
        },
      },
    }),
    prisma.dispatchJob.count({
      where: {
        status: DispatchJobStatus.InTransit,
      },
    }),
    prisma.driver.count({
      where: {
        status: DriverStatus.Available,
      },
    }),
    prisma.user.count({
      where: {
        status: UserStatus.PendingActivation,
      },
    }),
    prisma.order.aggregate({
      _sum: {
        totalAmount: true,
      },
      where: {
        status: {
          notIn: [OrderStatus.Delivered, OrderStatus.Cancelled],
        },
      },
    }),
    prisma.order.groupBy({
      by: ["status"],
      _count: {
        status: true,
      },
    }),
    prisma.order.findMany({
      take: 4,
      orderBy: [{ priority: "asc" }, { promisedDeliveryAt: "asc" }],
      include: {
        customer: true,
        dispatchJobs: {
          take: 1,
          orderBy: { createdAt: "desc" },
        },
      },
      where: {
        status: {
          notIn: [OrderStatus.Delivered, OrderStatus.Cancelled],
        },
      },
    }),
    prisma.auditEvent.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-8">
      <PageIntro
        eyebrow="Operations Overview"
        title="Live operational posture"
        description="Track active orders, dispatch workload, pending local activations, and recent administrative events from a single operator dashboard."
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Open orders"
          value={openOrdersCount}
          detail="All orders not yet delivered or cancelled."
        />
        <MetricCard
          title="Dispatches in transit"
          value={inTransitJobsCount}
          detail="Jobs currently on the road."
        />
        <MetricCard
          title="Available drivers"
          value={availableDriversCount}
          detail="Drivers ready for new assignments."
        />
        <MetricCard
          title="Pending activations"
          value={pendingUsersCount}
          detail="Authenticated users still blocked by the local lifecycle gate."
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <CardTitle className="text-lg">Hot orders</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-[1.5rem] border border-border/70 bg-secondary/35 p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <p className="font-semibold">{order.orderNumber}</p>
                    <p className="text-sm text-muted-foreground">
                      {order.customer.name} · {order.originCity} to {order.destinationCity}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status={order.status} />
                    {order.dispatchJobs[0] ? (
                      <StatusBadge status={order.dispatchJobs[0].status} />
                    ) : null}
                  </div>
                </div>
                <div className="mt-4 grid gap-3 text-xs text-muted-foreground sm:grid-cols-3">
                  <div>
                    <p className="font-medium text-foreground">Promise</p>
                    <p>{formatDateTime(order.promisedDeliveryAt)}</p>
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Value</p>
                    <p>{formatCurrency(order.totalAmount.toNumber())}</p>
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Priority</p>
                    <p>P{order.priority}</p>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <CardTitle className="text-lg">Order mix</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-[1.5rem] border border-border/70 bg-secondary/35 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Open pipeline value
              </p>
              <p className="mt-2 text-3xl font-semibold">
                {formatCurrency(orderValueAggregate._sum.totalAmount?.toNumber() ?? 0)}
              </p>
            </div>
            <div className="space-y-3">
              {orderStatusGroups.map((group) => (
                <div
                  key={group.status}
                  className="flex items-center justify-between rounded-2xl border border-border/70 px-4 py-3"
                >
                  <StatusBadge status={group.status} />
                  <span className="font-semibold">{group._count.status}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      <Card className="rounded-[1.75rem] border-border/70">
        <CardHeader>
          <CardTitle className="text-lg">Recent audit events</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          {recentAuditEvents.map((event) => (
            <div
              key={event.id}
              className="rounded-[1.5rem] border border-border/70 bg-secondary/35 p-4"
            >
              <div className="flex items-center justify-between gap-4">
                <p className="font-semibold">{event.action}</p>
                <p className="text-xs text-muted-foreground">
                  {formatRelativeTime(event.createdAt)}
                </p>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{event.summary}</p>
              <p className="mt-3 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                {event.entityType}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
