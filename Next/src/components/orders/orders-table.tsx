"use client";

import Link from "next/link";
import type { DispatchJobStatus, OrderStatus } from "@prisma/client";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowUpRight } from "lucide-react";

import { DataTable } from "@/components/data/data-table";
import { StatusBadge } from "@/components/shared/status-badges";
import { formatCurrency, formatDateTime } from "@/lib/format";

type OrderRow = {
  id: string;
  orderNumber: string;
  customerName: string;
  route: string;
  status: OrderStatus;
  latestDispatchStatus: DispatchJobStatus | null;
  promisedDeliveryAt: string | null;
  totalAmount: number;
  priority: number;
};

const columns: ColumnDef<OrderRow>[] = [
  {
    accessorKey: "orderNumber",
    header: "Order",
    cell: ({ row }) => (
      <Link
        href={`/orders/${row.original.id}`}
        className="inline-flex items-center gap-2 font-semibold text-foreground hover:text-primary"
      >
        {row.original.orderNumber}
        <ArrowUpRight className="size-4" />
      </Link>
    ),
  },
  {
    accessorKey: "customerName",
    header: "Customer",
  },
  {
    accessorKey: "route",
    header: "Route",
    cell: ({ row }) => (
      <div className="space-y-1">
        <p className="font-medium">{row.original.route}</p>
        <p className="text-xs text-muted-foreground">
          Delivery target {formatDateTime(row.original.promisedDeliveryAt)}
        </p>
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: "Order status",
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    accessorKey: "latestDispatchStatus",
    header: "Dispatch",
    cell: ({ row }) =>
      row.original.latestDispatchStatus ? (
        <StatusBadge status={row.original.latestDispatchStatus} />
      ) : (
        <span className="text-xs text-muted-foreground">No dispatch yet</span>
      ),
  },
  {
    accessorKey: "priority",
    header: "Priority",
    cell: ({ row }) => <span>P{row.original.priority}</span>,
  },
  {
    accessorKey: "totalAmount",
    header: "Value",
    cell: ({ row }) => (
      <span className="font-medium">{formatCurrency(row.original.totalAmount)}</span>
    ),
  },
];

export function OrdersTable({ orders }: { orders: OrderRow[] }) {
  return (
    <DataTable
      columns={columns}
      data={orders}
      searchColumnId="orderNumber"
      searchPlaceholder="Search orders"
      emptyMessage="No orders are available."
    />
  );
}
