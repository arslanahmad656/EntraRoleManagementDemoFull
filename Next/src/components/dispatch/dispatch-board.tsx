"use client";

import { useState, useTransition } from "react";
import { DispatchJobStatus } from "@prisma/client";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";

import { updateDispatchJobAction } from "@/lib/actions/dispatch";
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type DriverOption = {
  id: string;
  name: string;
  vehicleNumber: string;
};

type DispatchBoardItem = {
  id: string;
  jobNumber: string;
  status: DispatchJobStatus;
  lastCheckpoint: string | null;
  plannedDepartureAt: string | null;
  etaAt: string | null;
  driverId: string | null;
  orderNumber: string;
  customerName: string;
  route: string;
};

type DispatchBoardProps = {
  dispatchJobs: DispatchBoardItem[];
  drivers: DriverOption[];
};

const dispatchStatuses: DispatchJobStatus[] = [
  "Queued",
  "Assigned",
  "Loading",
  "InTransit",
  "Delivered",
  "Delayed",
  "Cancelled",
];

function DispatchJobCard({
  job,
  drivers,
}: {
  job: DispatchBoardItem;
  drivers: DriverOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [driverId, setDriverId] = useState(job.driverId ?? "unassigned");
  const [status, setStatus] = useState<DispatchJobStatus>(job.status);
  const [lastCheckpoint, setLastCheckpoint] = useState(job.lastCheckpoint ?? "");
  const [message, setMessage] = useState<string | null>(null);

  function submitUpdate() {
    startTransition(async () => {
      const result = await updateDispatchJobAction({
        dispatchJobId: job.id,
        driverId: driverId === "unassigned" ? "" : driverId,
        status,
        lastCheckpoint,
      });
      setMessage(result.message);

      if (result.status === "success") {
        router.refresh();
      }
    });
  }

  return (
    <Card className="rounded-[1.75rem] border-border/70">
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="text-base">{job.jobNumber}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {job.orderNumber} · {job.customerName}
            </p>
          </div>
          <StatusBadge status={status} />
        </div>
        <p className="text-sm text-muted-foreground">{job.route}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Assigned driver</Label>
            <Select
              value={driverId}
              onValueChange={(value) => setDriverId(value ?? "unassigned")}
            >
              <SelectTrigger className="w-full rounded-2xl">
                <SelectValue placeholder="Select a driver" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {drivers.map((driver) => (
                  <SelectItem key={driver.id} value={driver.id}>
                    {driver.name} · {driver.vehicleNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Dispatch status</Label>
            <Select
              value={status}
              onValueChange={(value) =>
                setStatus((value ?? "Queued") as DispatchJobStatus)
              }
            >
              <SelectTrigger className="w-full rounded-2xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {dispatchStatuses.map((dispatchStatus) => (
                  <SelectItem key={dispatchStatus} value={dispatchStatus}>
                    {dispatchStatus}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Latest checkpoint</Label>
          <Input
            value={lastCheckpoint}
            onChange={(event) => setLastCheckpoint(event.target.value)}
            className="rounded-2xl"
            placeholder="Dock assignment, route checkpoint, or delivery update"
          />
        </div>

        <div className="grid gap-3 text-xs text-muted-foreground md:grid-cols-2">
          <div className="rounded-2xl bg-secondary/45 px-4 py-3">
            <p className="font-medium text-foreground">Planned departure</p>
            <p>{formatDateTime(job.plannedDepartureAt)}</p>
          </div>
          <div className="rounded-2xl bg-secondary/45 px-4 py-3">
            <p className="font-medium text-foreground">ETA</p>
            <p>{formatDateTime(job.etaAt)}</p>
          </div>
        </div>

        {message ? (
          <p className="text-xs leading-5 text-muted-foreground">{message}</p>
        ) : null}

        <Button
          type="button"
          className="w-full rounded-2xl"
          onClick={submitUpdate}
          disabled={isPending}
        >
          {isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
          Save dispatch update
        </Button>
      </CardContent>
    </Card>
  );
}

export function DispatchBoard({ dispatchJobs, drivers }: DispatchBoardProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {dispatchJobs.map((job) => (
        <DispatchJobCard key={job.id} job={job} drivers={drivers} />
      ))}
    </div>
  );
}
