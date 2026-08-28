"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * One overview figure. `value` is already formatted and `unit` carries the
 * context the overview requires — no card ever shows a bare number.
 */
export function StatCard({
  label,
  value,
  unit,
  icon: Icon,
}: {
  label: string;
  value: string;
  unit?: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="text-muted-foreground text-sm font-medium">
          {label}
        </CardTitle>
        <Icon className="text-muted-foreground size-4" aria-hidden />
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold tabular-nums">
          {value}
          {unit ? (
            <span className="text-muted-foreground ml-1 text-sm font-normal">
              {unit}
            </span>
          ) : null}
        </p>
      </CardContent>
    </Card>
  );
}
