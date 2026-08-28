"use client";

import { CalendarDays, DoorOpen, UserCog } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

import { StatCard } from "@/components/dashboard/stat-card";
import { useAppStore } from "@/lib/store/app-store";
import {
  selectDashboardCounts,
  selectMonthlySessionCount,
} from "@/lib/store/selectors/dashboard";

/** Supporting figure row of the overview, per design-guidelines §7. */
export function SecondaryStats() {
  const counts = useAppStore(useShallow(selectDashboardCounts));
  const monthlySessions = useAppStore(selectMonthlySessionCount);

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <StatCard
        label="Giảng viên hoạt động"
        value={String(counts.teachers)}
        unit="giảng viên"
        icon={UserCog}
      />
      <StatCard
        label="Phòng học hoạt động"
        value={String(counts.rooms)}
        unit="phòng"
        icon={DoorOpen}
      />
      <StatCard
        label="Tổng buổi học trong tháng"
        value={String(monthlySessions)}
        unit="buổi"
        icon={CalendarDays}
      />
    </div>
  );
}
