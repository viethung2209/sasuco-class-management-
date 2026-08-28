"use client";

import { AlertPanel } from "@/components/dashboard/alert-panel";
import { CourseFillRates } from "@/components/dashboard/course-fill-rates";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { SecondaryStats } from "@/components/dashboard/secondary-stats";
import { UpcomingSessions } from "@/components/dashboard/upcoming-sessions";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/table-skeleton";
import { useNow } from "@/lib/hooks/use-now";
import { useAppStore } from "@/lib/store/app-store";

/** Whole-screen placeholder: never an empty state before hydration. */
function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="bg-muted h-28 animate-pulse rounded-xl" />
        ))}
      </div>
      <div className="bg-muted/60 h-40 animate-pulse rounded-xl" />
      <TableSkeleton rows={5} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="bg-muted h-28 animate-pulse rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function DashboardView() {
  const hydrated = useAppStore((state) => state.hydrated);

  // The clock is read only after hydration, so the server and the first client
  // render produce identical markup, and it refreshes on window focus so the
  // time-bounded alerts do not go stale in a tab left open.
  const now = useNow(hydrated);

  const ready = hydrated && now !== null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan"
        description="Toàn bộ dữ liệu được lưu trên trình duyệt của bạn, không gửi lên máy chủ."
      />

      {ready ? (
        <div className="space-y-6">
          <DashboardStats />
          <AlertPanel now={now} />
          <UpcomingSessions />
          <CourseFillRates />
          <SecondaryStats />
        </div>
      ) : (
        <DashboardSkeleton />
      )}
    </div>
  );
}
