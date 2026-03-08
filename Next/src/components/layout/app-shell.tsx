import type { ReactNode } from "react";

import { Menu, ShieldCheck } from "lucide-react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { NavLinks } from "@/components/layout/nav-links";
import { StatusBadge } from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type AppShellProps = {
  children: ReactNode;
  currentUser: {
    email: string;
    displayName: string | null;
    status: "Active";
    tokenRoles: string[];
  };
};

export function AppShell({ children, currentUser }: AppShellProps) {
  const showAdmin = currentUser.tokenRoles.includes("RealApp.Admin");

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(24,99,183,0.15),transparent_28%),radial-gradient(circle_at_80%_0%,rgba(18,162,130,0.12),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.82),rgba(247,248,250,0.94))]">
      <div className="mx-auto flex min-h-screen max-w-[1600px] gap-6 px-4 py-4 lg:px-6">
        <aside className="hidden w-80 shrink-0 rounded-[2rem] border border-border/60 bg-background/85 p-6 shadow-lg shadow-slate-950/5 backdrop-blur lg:flex lg:flex-col">
          <div className="space-y-4">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              <ShieldCheck className="size-3.5" />
              Orders Command
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Orders and Dispatch Management
              </h1>
              <p className="text-sm leading-6 text-muted-foreground">
                Real business access is enforced locally after Microsoft Entra
                authentication. Admin onboarding is delegated to the external
                orchestration API.
              </p>
            </div>
          </div>
          <NavLinks showAdmin={showAdmin} />
          <div className="mt-auto rounded-[1.75rem] border border-border/70 bg-secondary/45 p-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                Signed in
              </p>
              <p className="text-sm font-semibold text-foreground">
                {currentUser.displayName ?? currentUser.email}
              </p>
              <p className="text-xs text-muted-foreground">{currentUser.email}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <StatusBadge status={currentUser.status} />
              {currentUser.tokenRoles.slice(0, 2).map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
                >
                  {role}
                </span>
              ))}
            </div>
            <SignOutButton className="mt-4" variant="outline" />
          </div>
        </aside>

        <div className="flex min-h-screen min-w-0 flex-1 flex-col rounded-[2rem] border border-border/60 bg-background/78 shadow-lg shadow-slate-950/5 backdrop-blur">
          <header className="flex items-center justify-between gap-4 border-b border-border/60 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Sheet>
                <SheetTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      className="rounded-xl lg:hidden"
                    />
                  }
                >
                  <Menu className="size-4" />
                </SheetTrigger>
                <SheetContent side="left" className="w-[20rem] border-border/60">
                  <SheetHeader>
                    <SheetTitle>Operations Navigation</SheetTitle>
                  </SheetHeader>
                  <NavLinks showAdmin={showAdmin} mobile />
                </SheetContent>
              </Sheet>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary/80">
                  Real App Session
                </p>
                <p className="text-sm text-muted-foreground">
                  Local lifecycle gate: <span className="font-medium text-foreground">Active</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-foreground">
                  {currentUser.displayName ?? currentUser.email}
                </p>
                <p className="text-xs text-muted-foreground">
                  {currentUser.tokenRoles.join(" · ") || "No token roles"}
                </p>
              </div>
              <SignOutButton />
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
