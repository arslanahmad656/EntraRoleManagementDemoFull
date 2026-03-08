"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";

import {
  ensureRoleAssignmentsAction,
  lookupGuestByEmailAction,
  redriveGuestAction,
} from "@/lib/actions/admin";
import type { ActionResult } from "@/lib/action-result";
import type {
  EnsureRoleAssignmentsResponse,
  GuestByEmailResponse,
  RedriveGuestResponse,
  TargetAppRole,
} from "@/lib/orchestration/dto";
import {
  ensureRoleAssignmentsFormSchema,
  guestLookupFormSchema,
  redriveGuestFormSchema,
  type EnsureRoleAssignmentsFormValues,
  type GuestLookupFormValues,
  type RedriveGuestFormValues,
} from "@/lib/validation/admin";
import { ActionResultCard } from "@/components/shared/action-result-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

type GuestToolsProps = {
  roles: TargetAppRole[];
  defaultRedirectUrl: string;
};

export function GuestTools({ roles, defaultRedirectUrl }: GuestToolsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [lookupResult, setLookupResult] =
    useState<ActionResult<GuestByEmailResponse | null> | null>(null);
  const [redriveResult, setRedriveResult] =
    useState<ActionResult<RedriveGuestResponse> | null>(null);
  const [ensureResult, setEnsureResult] =
    useState<ActionResult<EnsureRoleAssignmentsResponse> | null>(null);

  const lookupForm = useForm<GuestLookupFormValues>({
    resolver: zodResolver(guestLookupFormSchema),
    defaultValues: {
      email: "",
    },
  });

  const redriveForm = useForm<RedriveGuestFormValues>({
    resolver: zodResolver(redriveGuestFormSchema),
    defaultValues: {
      entraUserId: "",
      redirectUrl: defaultRedirectUrl,
      sendInvitationMessage: true,
    },
  });

  const ensureForm = useForm<EnsureRoleAssignmentsFormValues>({
    resolver: zodResolver(ensureRoleAssignmentsFormSchema),
    defaultValues: {
      entraUserId: "",
      roleValues: [],
    },
  });

  const assignableRoles = roles.filter(
    (role) => role.isEnabled && role.allowedMemberTypes.includes("User"),
  );

  function toggleEnsureRole(roleValue: string) {
    const selected = ensureForm.watch("roleValues");
    const nextValues = selected.includes(roleValue)
      ? selected.filter((role) => role !== roleValue)
      : [...selected, roleValue];

    ensureForm.setValue("roleValues", nextValues, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  const submitLookup = lookupForm.handleSubmit((values) => {
    startTransition(async () => {
      const result = await lookupGuestByEmailAction(values);
      setLookupResult(result);
    });
  });

  const submitRedrive = redriveForm.handleSubmit((values) => {
    startTransition(async () => {
      const result = await redriveGuestAction(values);
      setRedriveResult(result);
      if (result.status === "success") {
        router.refresh();
      }
    });
  });

  const submitEnsure = ensureForm.handleSubmit((values) => {
    startTransition(async () => {
      const result = await ensureRoleAssignmentsAction(values);
      setEnsureResult(result);
      if (result.status === "success") {
        router.refresh();
      }
    });
  });

  return (
    <Tabs defaultValue="lookup" className="space-y-6">
      <TabsList className="rounded-2xl bg-secondary/60">
        <TabsTrigger value="lookup">Lookup guest</TabsTrigger>
        <TabsTrigger value="redrive">Redrive invite</TabsTrigger>
        <TabsTrigger value="ensure">Ensure roles</TabsTrigger>
      </TabsList>

      <TabsContent value="lookup" className="space-y-6">
        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <CardTitle className="text-lg">Lookup guest by email</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submitLookup}>
              <div className="space-y-2">
                <Label htmlFor="lookup-email">Guest email</Label>
                <Input id="lookup-email" {...lookupForm.register("email")} />
                <p className="text-xs text-rose-600">
                  {lookupForm.formState.errors.email?.message}
                </p>
              </div>
              <Button type="submit" className="rounded-2xl" disabled={isPending}>
                {isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
                Query orchestration service
              </Button>
            </form>
          </CardContent>
        </Card>
        <ActionResultCard title="Guest Lookup Result" result={lookupResult} />
      </TabsContent>

      <TabsContent value="redrive" className="space-y-6">
        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <CardTitle className="text-lg">Redrive invitation redemption</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submitRedrive}>
              <div className="space-y-2">
                <Label htmlFor="redrive-entra-user-id">Guest Entra user ID</Label>
                <Input
                  id="redrive-entra-user-id"
                  {...redriveForm.register("entraUserId")}
                />
                <p className="text-xs text-rose-600">
                  {redriveForm.formState.errors.entraUserId?.message}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="redrive-url">Redirect URL</Label>
                <Input id="redrive-url" {...redriveForm.register("redirectUrl")} />
                <p className="text-xs text-rose-600">
                  {redriveForm.formState.errors.redirectUrl?.message}
                </p>
              </div>
              <label className="flex items-center gap-3 rounded-2xl border border-border/70 bg-secondary/35 px-4 py-3">
                <Checkbox
                  checked={redriveForm.watch("sendInvitationMessage")}
                  onCheckedChange={(checked) =>
                    redriveForm.setValue("sendInvitationMessage", Boolean(checked), {
                      shouldDirty: true,
                    })
                  }
                />
                <span className="text-sm">Resend the invitation email</span>
              </label>
              <Button type="submit" className="rounded-2xl" disabled={isPending}>
                {isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
                Redrive invitation
              </Button>
            </form>
          </CardContent>
        </Card>
        <ActionResultCard title="Redrive Result" result={redriveResult} />
      </TabsContent>

      <TabsContent value="ensure" className="space-y-6">
        <Card className="rounded-[1.75rem] border-border/70">
          <CardHeader>
            <CardTitle className="text-lg">Ensure target app role assignments</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={submitEnsure}>
              <div className="space-y-2">
                <Label htmlFor="ensure-entra-user-id">Guest Entra user ID</Label>
                <Input
                  id="ensure-entra-user-id"
                  {...ensureForm.register("entraUserId")}
                />
                <p className="text-xs text-rose-600">
                  {ensureForm.formState.errors.entraUserId?.message}
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {assignableRoles.map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      ensureForm.watch("roleValues").includes(role.value)
                        ? "border-primary/40 bg-primary/10"
                        : "border-border/70 bg-background"
                    }`}
                    onClick={() => toggleEnsureRole(role.value)}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={ensureForm.watch("roleValues").includes(role.value)}
                        onCheckedChange={() => toggleEnsureRole(role.value)}
                      />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold">{role.displayName}</p>
                        <p className="text-xs text-muted-foreground">{role.value}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-rose-600">
                {ensureForm.formState.errors.roleValues?.message}
              </p>
              <Button type="submit" className="rounded-2xl" disabled={isPending}>
                {isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
                Ensure assignments
              </Button>
            </form>
          </CardContent>
        </Card>
        <ActionResultCard title="Ensure Result" result={ensureResult} />
      </TabsContent>
    </Tabs>
  );
}
