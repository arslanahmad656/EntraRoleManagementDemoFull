"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";

import { addOrderNoteAction } from "@/lib/actions/orders";
import type { ActionResult } from "@/lib/action-result";
import {
  addOrderNoteFormSchema,
  type AddOrderNoteFormValues,
} from "@/lib/validation/orders";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type OrderNoteFormProps = {
  orderId: string;
};

export function OrderNoteForm({ orderId }: OrderNoteFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  const form = useForm<AddOrderNoteFormValues>({
    resolver: zodResolver(addOrderNoteFormSchema),
    defaultValues: {
      orderId,
      body: "",
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const actionResult = await addOrderNoteAction(values);
      setResult(actionResult);

      if (actionResult.status === "success") {
        form.reset({ orderId, body: "" });
        router.refresh();
      }
    });
  });

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <Textarea
        rows={5}
        placeholder="Add an operational note, customer escalation, or dispatch handoff."
        className="rounded-2xl"
        {...form.register("body")}
      />
      <p className="text-xs text-rose-600">{form.formState.errors.body?.message}</p>
      {result ? (
        <p
          className={
            result.status === "success"
              ? "text-sm text-emerald-700 dark:text-emerald-300"
              : "text-sm text-rose-700 dark:text-rose-300"
          }
        >
          {result.message}
        </p>
      ) : null}
      <Button type="submit" className="rounded-2xl" disabled={isPending}>
        {isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
        Add note
      </Button>
    </form>
  );
}
