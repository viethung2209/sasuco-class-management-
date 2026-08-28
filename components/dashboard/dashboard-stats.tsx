"use client";

import { BookOpen, GaugeCircle, GraduationCap, Users } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

import { StatCard } from "@/components/dashboard/stat-card";
import { useAppStore } from "@/lib/store/app-store";
import {
  selectAverageFillRate,
  selectDashboardCounts,
} from "@/lib/store/selectors/dashboard";

/** Primary figure row of the overview, per design-guidelines §7. */
export function DashboardStats() {
  // `selectDashboardCounts` builds a new object per call, so it must be read
  // through `useShallow` to avoid an endless re-render loop.
  const counts = useAppStore(useShallow(selectDashboardCounts));
  const averageFillRate = useAppStore(selectAverageFillRate);

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Học viên hoạt động"
        value={String(counts.students)}
        unit="học viên"
        icon={Users}
      />
      <StatCard
        label="Khóa đang tuyển sinh"
        value={String(counts.openCourses)}
        unit="khóa"
        icon={BookOpen}
      />
      <StatCard
        label="Khóa đang diễn ra"
        value={String(counts.runningCourses)}
        unit="khóa"
        icon={GraduationCap}
      />
      <StatCard
        label="Tỷ lệ lấp đầy trung bình"
        value={`${Math.round(averageFillRate * 100)}%`}
        unit="số chỗ đã đăng ký"
        icon={GaugeCircle}
      />
    </div>
  );
}
