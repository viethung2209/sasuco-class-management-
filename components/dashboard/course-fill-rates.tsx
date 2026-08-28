"use client";

import Link from "next/link";
import { useShallow } from "zustand/react/shallow";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppStore } from "@/lib/store/app-store";
import {
  selectCourseFill,
  selectOpenCourses,
} from "@/lib/store/selectors/dashboard";
import type { Course } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One row per open course, each subscribing to its own head count. */
function CourseFillRow({ course }: { course: Course }) {
  const { active, belowMinimum, rate } = useAppStore(
    useShallow(selectCourseFill(course.id))
  );
  const percent = Math.min(100, Math.round(rate * 100));

  return (
    <li className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <Link
          href={`/courses/${course.id}`}
          className="text-sm font-medium hover:underline"
        >
          {course.code} — {course.name}
        </Link>
        <span
          className={cn(
            "text-sm tabular-nums",
            belowMinimum
              ? "text-amber-700 dark:text-amber-400"
              : "text-muted-foreground",
          )}
        >
          {active}/{course.maxStudents} chỗ
        </span>
      </div>

      <div
        className="bg-muted h-2 w-full overflow-hidden rounded-full"
        role="progressbar"
        aria-label={`Tỷ lệ lấp đầy khóa ${course.code}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%`}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            belowMinimum ? "bg-amber-500" : "bg-primary",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>

      {belowMinimum ? (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Chưa đạt sĩ số tối thiểu {course.minStudents} học viên.
        </p>
      ) : null}
    </li>
  );
}

export function CourseFillRates() {
  const courses = useAppStore(useShallow(selectOpenCourses));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tỷ lệ lấp đầy khóa đang tuyển sinh</CardTitle>
      </CardHeader>
      <CardContent>
        {courses.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Không có khóa học nào đang tuyển sinh.
          </p>
        ) : (
          <ul className="space-y-4">
            {courses.map((course) => (
              <CourseFillRow key={course.id} course={course} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
