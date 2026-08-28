"use client";

import { Info, OctagonAlert, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Alert, AlertLevel } from "@/lib/domain/alerts";
import { buildAlerts } from "@/lib/domain/alerts";
import { useAppStore } from "@/lib/store/app-store";
import { selectSnapshot } from "@/lib/store/selectors/snapshot";
import { cn } from "@/lib/utils";

/**
 * Every condition behind these rows lives in `lib/domain/alerts.ts`. This
 * component only groups, orders and links what `buildAlerts` returns.
 */

const LEVEL_ORDER: readonly AlertLevel[] = ["danger", "warning", "info"];

const LEVEL_LABELS: Record<AlertLevel, string> = {
  danger: "Nguy hiểm",
  warning: "Cảnh báo",
  info: "Thông tin",
};

const LEVEL_ICONS: Record<
  AlertLevel,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  danger: OctagonAlert,
  warning: TriangleAlert,
  info: Info,
};

/** Colour is never the only cue — each row also carries its level label. */
const LEVEL_ICON_CLASS: Record<AlertLevel, string> = {
  danger: "text-destructive",
  warning: "text-amber-600 dark:text-amber-400",
  info: "text-sky-600 dark:text-sky-400",
};

const LEVEL_ROW_CLASS: Record<AlertLevel, string> = {
  danger: "border-destructive/40 bg-destructive/5",
  warning: "border-amber-500/40 bg-amber-500/5",
  info: "border-sky-500/40 bg-sky-500/5",
};

function AlertRow({ alert }: { alert: Alert }) {
  const Icon = LEVEL_ICONS[alert.level];

  return (
    <li>
      <Link
        href={alert.href}
        className={cn(
          "hover:bg-accent focus-visible:ring-ring flex items-start gap-3 rounded-md border px-3 py-2 transition-colors focus-visible:ring-2 focus-visible:outline-none",
          LEVEL_ROW_CLASS[alert.level],
        )}
      >
        <Icon
          className={cn(
            "mt-0.5 size-4 shrink-0",
            LEVEL_ICON_CLASS[alert.level],
          )}
          aria-hidden
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium">
            <span className="sr-only">{LEVEL_LABELS[alert.level]}: </span>
            {alert.title}
          </span>
          <span className="text-muted-foreground block text-sm">
            {alert.detail}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** `now` comes from the parent so the whole screen reads one clock. */
export function AlertPanel({ now }: { now: Date }) {
  // `selectSnapshot` rebuilds its wrapper object on every call; `useShallow`
  // compares the six arrays, which keep their identity between renders.
  const snapshot = useAppStore(useShallow(selectSnapshot));
  const alerts = useMemo(() => buildAlerts(snapshot, now), [snapshot, now]);

  const groups = LEVEL_ORDER.map((level) => ({
    level,
    items: alerts.filter((alert) => alert.level === level),
  })).filter((group) => group.items.length > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cảnh báo</CardTitle>
      </CardHeader>
      <CardContent>
        {groups.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Không có rủi ro cần xử lý.
          </p>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <section key={group.level} className="space-y-2">
                <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                  {LEVEL_LABELS[group.level]} ({group.items.length})
                </h3>
                <ul className="space-y-2">
                  {group.items.map((alert) => (
                    <AlertRow key={alert.id} alert={alert} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
