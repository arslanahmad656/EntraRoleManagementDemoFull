import {
  DispatchJobStatus,
  DriverStatus,
  OrderStatus,
  UserStatus,
} from "@prisma/client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

function statusClasses(status: string) {
  const tones: Record<string, string> = {
    PendingActivation:
      "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    Active:
      "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    Suspended:
      "border-orange-500/20 bg-orange-500/10 text-orange-700 dark:text-orange-300",
    Disabled:
      "border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    Draft: "border-slate-400/20 bg-slate-400/10 text-slate-700 dark:text-slate-300",
    Confirmed:
      "border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    Packed:
      "border-indigo-500/20 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
    ReadyForDispatch:
      "border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-300",
    InTransit:
      "border-cyan-500/20 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
    Delivered:
      "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    OnHold:
      "border-yellow-500/20 bg-yellow-500/10 text-yellow-700 dark:text-yellow-300",
    Cancelled:
      "border-zinc-500/20 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
    Queued:
      "border-violet-500/20 bg-violet-500/10 text-violet-700 dark:text-violet-300",
    Assigned:
      "border-fuchsia-500/20 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300",
    Loading:
      "border-indigo-500/20 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
    Delayed:
      "border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    Available:
      "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    OffDuty:
      "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    Inactive:
      "border-zinc-500/20 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
  };

  return tones[status] ?? "border-border bg-secondary text-secondary-foreground";
}

type StatusBadgeProps = {
  status: UserStatus | OrderStatus | DispatchJobStatus | DriverStatus;
  className?: string;
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide",
        statusClasses(status),
        className,
      )}
    >
      {status}
    </Badge>
  );
}
