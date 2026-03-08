import { Button } from "@/components/ui/button";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl rounded-[2rem] border border-border/70 bg-background/92 p-10 shadow-xl shadow-slate-950/5">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary/80">
          Authorization Required
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          Your Entra role does not permit this action
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
          This application authorizes business capabilities using token roles
          from Microsoft Entra ID in addition to the local lifecycle status.
          Request the correct role assignment or use a different account.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button render={<a href="/dashboard" />} className="rounded-2xl">
            Return to dashboard
          </Button>
          <Button
            variant="outline"
            render={<a href="mailto:ops-admin@example.com" />}
            className="rounded-2xl"
          >
            Contact an administrator
          </Button>
        </div>
      </div>
    </main>
  );
}
