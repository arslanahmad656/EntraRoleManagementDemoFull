import type { ActionResult } from "@/lib/action-result";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type ActionResultCardProps<T> = {
  title: string;
  result: ActionResult<T> | null;
};

export function ActionResultCard<T>({
  title,
  result,
}: ActionResultCardProps<T>) {
  if (!result) {
    return null;
  }

  return (
    <Card className="border-dashed">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div
          className={
            result.status === "success"
              ? "rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-emerald-700 dark:text-emerald-300"
              : "rounded-2xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300"
          }
        >
          {result.message}
        </div>
        {result.data ? (
          <pre className="overflow-x-auto rounded-2xl bg-secondary/60 p-3 text-xs leading-6 text-muted-foreground">
            {JSON.stringify(result.data, null, 2)}
          </pre>
        ) : null}
      </CardContent>
    </Card>
  );
}
