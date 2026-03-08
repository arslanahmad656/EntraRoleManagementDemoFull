import { PageIntro } from "@/components/shared/page-intro";
import { OrdersTable } from "@/components/orders/orders-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";

export default async function OrdersPage() {
  const orders = await prisma.order.findMany({
    orderBy: [{ priority: "asc" }, { promisedDeliveryAt: "asc" }],
    include: {
      customer: true,
      dispatchJobs: {
        take: 1,
        orderBy: { createdAt: "desc" },
      },
    },
  });

  const mappedOrders = orders.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customer.name,
    route: `${order.originCity} to ${order.destinationCity}`,
    status: order.status,
    latestDispatchStatus: order.dispatchJobs[0]?.status ?? null,
    promisedDeliveryAt: order.promisedDeliveryAt?.toISOString() ?? null,
    totalAmount: order.totalAmount.toNumber(),
    priority: order.priority,
  }));

  return (
    <div className="space-y-8">
      <PageIntro
        eyebrow="Orders"
        title="Customer commitments and execution detail"
        description="Review order status, latest dispatch state, and fulfillment value. Order detail pages also carry dispatch context and operational notes."
      />

      <Card className="rounded-[1.75rem] border-border/70">
        <CardHeader>
          <CardTitle className="text-lg">Orders pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          <OrdersTable orders={mappedOrders} />
        </CardContent>
      </Card>
    </div>
  );
}
