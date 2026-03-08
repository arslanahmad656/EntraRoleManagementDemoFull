import { redirect } from "next/navigation";

import { getOptionalCurrentUserContext } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function Home() {
  const context = await getOptionalCurrentUserContext();

  if (!context) {
    redirect("/login");
  }

  switch (context.user.status) {
    case "PendingActivation":
      redirect("/pending-activation");
    case "Suspended":
      redirect("/suspended");
    case "Disabled":
      redirect("/disabled");
    case "Active":
      redirect("/dashboard");
  }
}
