"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WEEKDAY_LABELS } from "@/lib/constants";
import { formatDate, formatTimeRange, weekdayOf } from "@/lib/datetime";
import { useAppStore } from "@/lib/store/app-store";
import { selectUpcomingSessions } from "@/lib/store/selectors/dashboard";
import { selectSnapshot } from "@/lib/store/selectors/snapshot";

/** Look-ahead of the schedule table, in days. */
const UPCOMING_DAYS = 7;

/** Shown when a session points at a record that no longer exists. */
const UNKNOWN = "—";

export function UpcomingSessions() {
  const sessions = useAppStore(
    useShallow(selectUpcomingSessions(UPCOMING_DAYS)),
  );
  const snapshot = useAppStore(useShallow(selectSnapshot));

  // Lookups and head counts are built once per data change instead of being
  // rescanned inside every row.
  const rows = useMemo(() => {
    const courses = new Map(snapshot.courses.map((c) => [c.id, c]));
    const staff = new Map(snapshot.staff.map((m) => [m.id, m]));
    const rooms = new Map(snapshot.rooms.map((r) => [r.id, r]));

    const headCounts = new Map<string, number>();
    for (const enrollment of snapshot.enrollments) {
      if (enrollment.status !== "active") continue;
      headCounts.set(
        enrollment.courseId,
        (headCounts.get(enrollment.courseId) ?? 0) + 1,
      );
    }

    return sessions.map((session) => {
      const course = courses.get(session.courseId);
      return {
        id: session.id,
        date: formatDate(session.date),
        weekday: WEEKDAY_LABELS[weekdayOf(session.date)],
        time: formatTimeRange(session.startTime, session.endTime),
        courseId: course?.id ?? "",
        courseLabel: course ? `${course.code} — ${course.name}` : UNKNOWN,
        teacher: staff.get(session.teacherId)?.fullName ?? UNKNOWN,
        room: rooms.get(session.roomId)?.name ?? UNKNOWN,
        headCount: course
          ? `${headCounts.get(course.id) ?? 0}/${course.maxStudents} chỗ`
          : UNKNOWN,
      };
    });
  }, [sessions, snapshot]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lịch 7 ngày tới</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Không có buổi học nào trong 7 ngày tới.
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Ngày</TableHead>
                  <TableHead scope="col">Thứ</TableHead>
                  <TableHead scope="col">Giờ</TableHead>
                  <TableHead scope="col">Khóa học</TableHead>
                  <TableHead scope="col">Giảng viên</TableHead>
                  <TableHead scope="col">Phòng học</TableHead>
                  <TableHead scope="col">Sĩ số</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="tabular-nums whitespace-nowrap">
                      {row.date}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {row.weekday}
                    </TableCell>
                    <TableCell className="tabular-nums whitespace-nowrap">
                      {row.time}
                    </TableCell>
                    <TableCell>
                      {row.courseId ? (
                        <Link
                          href={`/courses/${row.courseId}`}
                          className="hover:underline"
                        >
                          {row.courseLabel}
                        </Link>
                      ) : (
                        row.courseLabel
                      )}
                    </TableCell>
                    <TableCell>{row.teacher}</TableCell>
                    <TableCell>{row.room}</TableCell>
                    <TableCell className="tabular-nums whitespace-nowrap">
                      {row.headCount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
