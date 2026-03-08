import { ArrowRight, Building2 } from "lucide-react";

import { signIn } from "@/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MicrosoftSignInButtonProps = {
  className?: string;
  redirectTo?: string;
};

export function MicrosoftSignInButton({
  className,
  redirectTo = "/dashboard",
}: MicrosoftSignInButtonProps) {
  return (
    <form
      action={async () => {
        "use server";
        await signIn("microsoft-entra-id", { redirectTo });
      }}
      className={cn("w-full", className)}
    >
      <Button
        type="submit"
        size="lg"
        className="h-11 w-full justify-between rounded-2xl bg-[linear-gradient(135deg,var(--color-primary),color-mix(in_oklab,var(--color-primary)_80%,white))] px-4 text-left shadow-lg shadow-primary/20"
      >
        <span className="flex items-center gap-3">
          <span className="rounded-xl bg-white/15 p-2">
            <Building2 className="size-4" />
          </span>
          <span>Continue with Microsoft Entra ID</span>
        </span>
        <ArrowRight className="size-4" />
      </Button>
    </form>
  );
}
