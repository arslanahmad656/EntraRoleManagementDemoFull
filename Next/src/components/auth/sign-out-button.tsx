import { LogOut } from "lucide-react";

import { signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SignOutButtonProps = {
  className?: string;
  variant?: "ghost" | "outline";
};

export function SignOutButton({
  className,
  variant = "ghost",
}: SignOutButtonProps) {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
      className={cn("inline-flex", className)}
    >
      <Button type="submit" variant={variant} size="sm" className="rounded-xl">
        <LogOut className="size-4" />
        Sign out
      </Button>
    </form>
  );
}
