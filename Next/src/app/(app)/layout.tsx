import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { VIEWER_READ_ROLES } from "@/lib/app-roles";
import { requireBusinessAccess } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { session, user } = await requireBusinessAccess(...VIEWER_READ_ROLES);

  return (
    <AppShell
      currentUser={{
        email: user.email,
        displayName: user.displayName,
        status: "Active",
        tokenRoles: session.user.tokenRoles,
      }}
    >
      {children}
    </AppShell>
  );
}
