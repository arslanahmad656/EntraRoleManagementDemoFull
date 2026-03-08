import { redirect } from "next/navigation";

import { StatusPageShell } from "@/components/auth/status-page-shell";
import { getOptionalCurrentUserContext } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function SuspendedPage() {
  const context = await getOptionalCurrentUserContext();

  if (!context) {
    redirect("/login");
  }

  if (context.user.status === "Active") {
    redirect("/dashboard");
  }

  if (context.user.status === "PendingActivation") {
    redirect("/pending-activation");
  }

  if (context.user.status === "Disabled") {
    redirect("/disabled");
  }

  return (
    <StatusPageShell
      title="Your account is suspended"
      description="The local business record for your account is currently suspended. You can still authenticate with Microsoft Entra ID, but the app will not allow business activity until an administrator restores Active status."
      accent="color-mix(in oklab, orange 22%, transparent)"
    />
  );
}
