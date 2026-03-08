import { redirect } from "next/navigation";

import { StatusPageShell } from "@/components/auth/status-page-shell";
import { getOptionalCurrentUserContext } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function DisabledPage() {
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

  if (context.user.status === "Suspended") {
    redirect("/suspended");
  }

  return (
    <StatusPageShell
      title="Your account is disabled"
      description="This local user record has been disabled in the operations application. Re-authenticating through Microsoft Entra ID will not restore access; a local administrator must explicitly change the lifecycle state."
      accent="color-mix(in oklab, crimson 20%, transparent)"
    />
  );
}
