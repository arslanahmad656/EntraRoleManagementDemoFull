"use client";

import { useState, useTransition } from "react";
import type { UserStatus } from "@prisma/client";
import type { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";

import { updateUserStatusAction } from "@/lib/actions/admin";
import { formatRelativeTime } from "@/lib/format";
import { DataTable } from "@/components/data/data-table";
import { StatusBadge } from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";

type UserRow = {
  id: string;
  displayName: string | null;
  email: string;
  status: UserStatus;
  lastLoginAt: string | null;
  tokenRoles: string[];
};

type UsersTableProps = {
  users: UserRow[];
};

function UserStatusActions({
  userId,
  status,
}: {
  userId: string;
  status: UserStatus;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const transitions: UserStatus[] = ["Active", "Suspended", "Disabled"];

  function applyStatus(nextStatus: UserStatus) {
    startTransition(async () => {
      const result = await updateUserStatusAction({ userId, status: nextStatus });
      setMessage(result.message);

      if (result.status === "success") {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {transitions.map((nextStatus) => (
          <Button
            key={nextStatus}
            type="button"
            size="sm"
            variant={nextStatus === status ? "secondary" : "outline"}
            className="rounded-xl"
            disabled={isPending}
            onClick={() => applyStatus(nextStatus)}
          >
            {nextStatus}
          </Button>
        ))}
      </div>
      {message ? (
        <p className="text-xs leading-5 text-muted-foreground">{message}</p>
      ) : null}
    </div>
  );
}

const columns: ColumnDef<UserRow>[] = [
  {
    accessorKey: "email",
    header: "User",
    cell: ({ row }) => (
      <div className="space-y-1">
        <p className="font-medium text-foreground">
          {row.original.displayName ?? "No display name"}
        </p>
        <p className="text-xs text-muted-foreground">{row.original.email}</p>
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: "Local status",
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    accessorKey: "tokenRoles",
    header: "Latest token roles",
    cell: ({ row }) => (
      <div className="flex flex-wrap gap-2">
        {row.original.tokenRoles.length ? (
          row.original.tokenRoles.map((role) => (
            <span
              key={role}
              className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
            >
              {role}
            </span>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">No snapshot</span>
        )}
      </div>
    ),
  },
  {
    accessorKey: "lastLoginAt",
    header: "Last login",
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">
        {formatRelativeTime(row.original.lastLoginAt)}
      </span>
    ),
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => (
      <UserStatusActions userId={row.original.id} status={row.original.status} />
    ),
  },
];

export function UsersTable({ users }: UsersTableProps) {
  return (
    <DataTable
      columns={columns}
      data={users}
      searchColumnId="email"
      searchPlaceholder="Search users by email"
      emptyMessage="No local users match the selected filter."
    />
  );
}
