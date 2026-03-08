import { redirect } from "next/navigation";

import { StatusPageShell } from "@/components/auth/status-page-shell";
import { getOptionalCurrentUserContext } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function PendingActivationPage() {
  const context = await getOptionalCurrentUserContext();

  if (!context) {
    redirect("/login");
  }

  if (context.user.status === "Active") {
    redirect("/dashboard");
  }

  if (context.user.status === "Suspended") {
    redirect("/suspended");
  }

  if (context.user.status === "Disabled") {
    redirect("/disabled");
  }

  return (
    <StatusPageShell
      title="Your account is waiting for local activation"
      description="Authentication succeeded, and the app refreshed your latest onboarding state before enforcing the local lifecycle gate. Business actions are still blocked because the account is not ready for Active access yet."
      accent="color-mix(in oklab, var(--color-primary) 18%, transparent)"
    />
  );
}
