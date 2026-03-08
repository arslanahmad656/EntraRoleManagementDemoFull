import { Building2, ShieldCheck, UserRoundCheck } from "lucide-react";
import { redirect } from "next/navigation";

import { MicrosoftSignInButton } from "@/components/auth/microsoft-sign-in-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getOptionalCurrentUserContext } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const context = await getOptionalCurrentUserContext();

  if (context) {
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

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(24,99,183,0.14),transparent_25%),radial-gradient(circle_at_bottom_right,rgba(18,162,130,0.12),transparent_20%)] px-4 py-10">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl gap-8 lg:grid-cols-[1.2fr_0.9fr]">
        <section className="flex flex-col justify-between rounded-[2.5rem] border border-border/70 bg-[linear-gradient(160deg,rgba(15,23,42,0.95),rgba(30,41,59,0.92))] p-8 text-white shadow-2xl shadow-slate-950/10">
          <div className="space-y-8">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white/80">
              <Building2 className="size-4" />
              Enterprise Demo
            </div>
            <div className="space-y-4">
              <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Orders and Dispatch Management, with real identity and a local access lifecycle.
              </h1>
              <p className="max-w-2xl text-sm leading-7 text-slate-200">
                Users authenticate with Microsoft Entra ID, but business access is still blocked until the local operations record is Active. Guest onboarding and role assignment flows are delegated to the external orchestration API.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-[1.75rem] bg-white/8 p-4">
              <ShieldCheck className="size-5 text-cyan-300" />
              <p className="mt-3 text-sm font-semibold">Entra-authenticated</p>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                Interactive sign-in uses the real Microsoft Entra provider.
              </p>
            </div>
            <div className="rounded-[1.75rem] bg-white/8 p-4">
              <UserRoundCheck className="size-5 text-emerald-300" />
              <p className="mt-3 text-sm font-semibold">Locally gated</p>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                Pending, suspended, and disabled users are redirected before any business action.
              </p>
            </div>
            <div className="rounded-[1.75rem] bg-white/8 p-4">
              <Building2 className="size-5 text-amber-300" />
              <p className="mt-3 text-sm font-semibold">Orchestration-driven</p>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                Guest invitation, redrive, and role ensure flows are server-side only.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center">
          <Card className="w-full rounded-[2rem] border-border/70 bg-background/92 shadow-xl shadow-slate-950/5">
            <CardHeader className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary/80">
                Sign in
              </p>
              <CardTitle className="text-3xl tracking-tight">
                Access the operations console
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-sm leading-7 text-muted-foreground">
                After sign-in, the app captures tenant, object ID, preferred username,
                display name, and token roles, then upserts the local user record and stores
                a role snapshot.
              </p>
              <MicrosoftSignInButton />
              <div className="rounded-[1.5rem] border border-border/70 bg-secondary/40 p-4 text-xs leading-6 text-muted-foreground">
                First-time users default to <span className="font-semibold text-foreground">PendingActivation</span> until the app confirms a ready state from orchestration or current app-role access.
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
