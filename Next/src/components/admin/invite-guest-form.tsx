"use client";

import { useRef, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";

import { inviteGuestAction } from "@/lib/actions/admin";
import type { ActionResult } from "@/lib/action-result";
import type { InviteGuestResponse, TargetAppRole } from "@/lib/orchestration/dto";
import {
  inviteGuestFormSchema,
  type InviteGuestFormValues,
} from "@/lib/validation/admin";
import { ActionResultCard } from "@/components/shared/action-result-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type InviteGuestFormProps = {
  roles: TargetAppRole[];
  defaultRedirectUrl: string;
};

export function InviteGuestForm({
  roles,
  defaultRedirectUrl,
}: InviteGuestFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [result, setResult] =
    useState<ActionResult<InviteGuestResponse> | null>(null);
  const initialIdempotencyKey = useRef(`guest-onboard-${crypto.randomUUID()}`);

  const form = useForm<InviteGuestFormValues>({
    resolver: zodResolver(inviteGuestFormSchema),
    defaultValues: {
      email: "",
      displayName: "",
      redirectUrl: defaultRedirectUrl,
      sendInvitationMessage: true,
      roleValues: [],
      idempotencyKey: initialIdempotencyKey.current,
    },
  });

  const selectedRoles = form.watch("roleValues");
  const availableRoles = roles.filter(
    (role) => role.isEnabled && role.allowedMemberTypes.includes("User"),
  );

  function toggleRole(roleValue: string) {
    const nextValues = selectedRoles.includes(roleValue)
      ? selectedRoles.filter((role) => role !== roleValue)
      : [...selectedRoles, roleValue];

    form.setValue("roleValues", nextValues, {
      shouldValidate: true,
      shouldDirty: true,
    });
  }

  function refreshIdempotencyKey() {
    form.setValue("idempotencyKey", `guest-onboard-${crypto.randomUUID()}`);
  }

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const actionResult = await inviteGuestAction(values);
      setResult(actionResult);

      if (actionResult.status === "success") {
        form.reset({
          email: "",
          displayName: "",
          redirectUrl: values.redirectUrl,
          sendInvitationMessage: values.sendInvitationMessage,
          roleValues: [],
          idempotencyKey: `guest-onboard-${crypto.randomUUID()}`,
        });
        router.refresh();
      }
    });
  });

  return (
    <div className="space-y-6">
      <Card className="rounded-[1.75rem] border-border/70">
        <CardHeader>
          <CardTitle className="text-lg">Invite a partner or guest user</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={onSubmit}>
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="invite-email">Email</Label>
                <Input id="invite-email" {...form.register("email")} />
                <p className="text-xs text-rose-600">
                  {form.formState.errors.email?.message}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-display-name">Display name</Label>
                <Input
                  id="invite-display-name"
                  {...form.register("displayName")}
                />
                <p className="text-xs text-rose-600">
                  {form.formState.errors.displayName?.message}
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-[1fr_16rem]">
              <div className="space-y-2">
                <Label htmlFor="invite-redirect-url">Post-invite redirect URL</Label>
                <Input
                  id="invite-redirect-url"
                  {...form.register("redirectUrl")}
                />
                <p className="text-xs text-rose-600">
                  {form.formState.errors.redirectUrl?.message}
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="invite-idempotency-key">Idempotency key</Label>
                  <button
                    type="button"
                    className="text-xs font-medium text-primary"
                    onClick={refreshIdempotencyKey}
                  >
                    Regenerate
                  </button>
                </div>
                <Input
                  id="invite-idempotency-key"
                  {...form.register("idempotencyKey")}
                />
                <p className="text-xs text-rose-600">
                  {form.formState.errors.idempotencyKey?.message}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Assignable roles from orchestration catalog</Label>
                <p className="text-xs text-muted-foreground">
                  Role options are loaded from `GET /api/target-app/roles`.
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {availableRoles.map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      selectedRoles.includes(role.value)
                        ? "border-primary/40 bg-primary/10"
                        : "border-border/70 bg-background"
                    }`}
                    onClick={() => toggleRole(role.value)}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={selectedRoles.includes(role.value)}
                        onCheckedChange={() => toggleRole(role.value)}
                      />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          {role.displayName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {role.value}
                        </p>
                        <p className="text-xs leading-5 text-muted-foreground">
                          {role.description}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-rose-600">
                {form.formState.errors.roleValues?.message}
              </p>
            </div>

            <label className="flex items-center gap-3 rounded-2xl border border-border/70 bg-secondary/35 px-4 py-3">
              <Checkbox
                checked={form.watch("sendInvitationMessage")}
                onCheckedChange={(checked) =>
                  form.setValue("sendInvitationMessage", Boolean(checked), {
                    shouldDirty: true,
                  })
                }
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium">
                  Send the Entra invitation email
                </span>
                <span className="block text-xs text-muted-foreground">
                  Disable this only when the guest already has a pending invite.
                </span>
              </span>
            </label>

            <Button
              type="submit"
              size="lg"
              className="w-full rounded-2xl"
              disabled={isPending}
            >
              {isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
              Submit orchestration invite
            </Button>
          </form>
        </CardContent>
      </Card>
      <ActionResultCard title="Invitation Result" result={result} />
    </div>
  );
}
