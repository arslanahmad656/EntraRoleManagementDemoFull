import Link from "next/link";
import { UserStatus } from "@prisma/client";

import { GuestTools } from "@/components/admin/guest-tools";
import { UsersTable } from "@/components/admin/users-table";
import { PageIntro } from "@/components/shared/page-intro";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { env } from "@/lib/env";
import {
  getOrchestrationErrorMessage,
  getTargetAppRoles,
} from "@/lib/orchestration/client";
import { prisma } from "@/lib/prisma";

type AdminUsersPageProps = {
  searchParams: Promise<{
    status?: string;
  }>;
};

const filterOptions = [
  "All",
  "PendingActivation",
  "Active",
  "Suspended",
  "Disabled",
] as const;

export default async function AdminUsersPage({
  searchParams,
}: AdminUsersPageProps) {
  const params = await searchParams;
  const selectedStatus = filterOptions.includes(
    (params.status as (typeof filterOptions)[number]) ?? "All",
  )
    ? ((params.status as (typeof filterOptions)[number]) ?? "All")
    : "All";

  const [users, roleCatalogResult] = await Promise.allSettled([
    prisma.user.findMany({
      where:
        selectedStatus === "All"
          ? undefined
          : { status: selectedStatus as UserStatus },
      include: {
        roleSnapshots: {
          take: 1,
          orderBy: { capturedAt: "desc" },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
    getTargetAppRoles(),
  ]);

  const roleCatalog =
    roleCatalogResult.status === "fulfilled" ? roleCatalogResult.value : [];
  const orchestrationError =
    roleCatalogResult.status === "rejected"
      ? getOrchestrationErrorMessage(roleCatalogResult.reason)
      : null;

  const mappedUsers =
    users.status === "fulfilled"
      ? users.value.map((user) => ({
          id: user.id,
          displayName: user.displayName,
          email: user.email,
          status: user.status,
          lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
          tokenRoles: user.roleSnapshots[0]?.roles ?? [],
        }))
      : [];

  return (
    <div className="space-y-8">
      <PageIntro
        eyebrow="Administration"
        title="Local user management and guest operations"
        description="Filter local users by lifecycle state, activate or suspend access, and run orchestration-assisted guest admin actions from trusted server-side code."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          className="rounded-2xl"
          render={<Link href="/admin/invitations" />}
        >
          Open guest invitation workspace
        </Button>

        <div className="flex flex-wrap gap-3">
          {filterOptions.map((status) => (
            <Button
              key={status}
              variant={selectedStatus === status ? "secondary" : "outline"}
              className="rounded-2xl"
              render={
                <Link
                  href={status === "All" ? "/admin/users" : `/admin/users?status=${status}`}
                />
              }
            >
              {status}
            </Button>
          ))}
        </div>
      </div>

      {orchestrationError ? (
        <Card className="rounded-[1.75rem] border-amber-500/20 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="text-lg">Orchestration tools degraded</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-7 text-amber-700 dark:text-amber-300">
            {orchestrationError}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <CardTitle className="text-lg">Local users</CardTitle>
          </CardHeader>
          <CardContent>
            <UsersTable users={mappedUsers} />
          </CardContent>
        </Card>

        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <CardTitle className="text-lg">Guest admin tools</CardTitle>
          </CardHeader>
          <CardContent>
            <GuestTools
              roles={roleCatalog}
              defaultRedirectUrl={`${env.APP_BASE_URL}/pending-activation`}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
