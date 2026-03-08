import type { ReactNode } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type StatusPageShellProps = {
  title: string;
  description: string;
  accent: string;
  actions?: ReactNode;
};

export function StatusPageShell({
  title,
  description,
  accent,
  actions,
}: StatusPageShellProps) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-2xl rounded-[2rem] border-border/70 bg-background/90 shadow-xl shadow-slate-950/5">
        <CardHeader className="space-y-4">
          <div
            className="inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]"
            style={{
              backgroundColor: accent,
              color: "var(--color-foreground)",
            }}
          >
            Local Lifecycle Gate
          </div>
          <CardTitle className="text-3xl tracking-tight">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="max-w-xl text-sm leading-7 text-muted-foreground">
            {description}
          </p>
          <div className="flex flex-wrap gap-3">
            {actions}
            <SignOutButton variant="outline" />
            <Button
              variant="ghost"
              render={<a href="mailto:ops-admin@example.com" />}
              className="rounded-2xl"
            >
              Contact operations admin
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
