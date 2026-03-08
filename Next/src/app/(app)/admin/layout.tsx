import type { ReactNode } from "react";

import { ADMIN_CAPABILITY_ROLES } from "@/lib/app-roles";
import { requireBusinessAccess } from "@/lib/auth/guards";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireBusinessAccess(...ADMIN_CAPABILITY_ROLES);

  return children;
}
