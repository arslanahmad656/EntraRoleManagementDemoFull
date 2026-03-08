import { InviteGuestForm } from "@/components/admin/invite-guest-form";
import { PageIntro } from "@/components/shared/page-intro";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { env } from "@/lib/env";
import {
  getOrchestrationErrorMessage,
  getTargetAppRoles,
} from "@/lib/orchestration/client";
import type { TargetAppRole } from "@/lib/orchestration/dto";

export default async function AdminInvitationsPage() {
  let roleCatalog: TargetAppRole[] = [];
  let orchestrationError: string | null = null;

  try {
    roleCatalog = await getTargetAppRoles();
  } catch (error) {
    orchestrationError = getOrchestrationErrorMessage(error);
  }

  return (
    <div className="space-y-8">
      <PageIntro
        eyebrow="Administration"
        title="Guest onboarding"
        description="Invite external users through the existing orchestration service. This page never calls Microsoft Graph directly and never exposes orchestration tokens to the browser."
      />

      {orchestrationError ? (
        <Card className="rounded-[1.75rem] border-rose-500/20 bg-rose-500/5">
          <CardHeader>
            <CardTitle className="text-lg">Role catalog unavailable</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-7 text-rose-700 dark:text-rose-300">
            {orchestrationError}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <InviteGuestForm
          roles={roleCatalog}
          defaultRedirectUrl={`${env.APP_BASE_URL}/pending-activation`}
        />

        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <CardTitle className="text-lg">Current target app role catalog</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {roleCatalog.map((role) => (
              <div
                key={role.id}
                className="rounded-[1.5rem] border border-border/70 bg-secondary/35 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{role.displayName}</p>
                    <p className="text-xs text-muted-foreground">{role.value}</p>
                  </div>
                  <span className="rounded-full bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
                    {role.isEnabled ? "Enabled" : "Disabled"}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {role.description}
                </p>
                <p className="mt-3 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Member types: {role.allowedMemberTypes.join(", ")}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
