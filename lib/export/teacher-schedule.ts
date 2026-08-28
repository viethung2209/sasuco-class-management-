/**
 * Teaching schedule of one staff member over a date range, as a single Excel
 * sheet.
 *
 * Read-only: the builder never touches the store and never applies a business
 * rule, it only formats what the snapshot already holds. Column set follows
 * `docs/design-guidelines.md` §8, report 2, plus a session status column so a
 * cancelled session is not silently indistinguishable from a live one.
 */

import { WEEKDAY_LABELS } from "@/lib/constants";
import { formatDate, weekdayOf } from "@/lib/datetime";
import type { DomainSnapshot } from "@/lib/domain/snapshot";
import { COURSE_STATUS_LABELS } from "@/lib/schemas/course-schema";
import type { SessionStatus } from "@/lib/types";

import type { SheetSpec } from "./workbook";

const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  scheduled: "Đã xếp lịch",
  cancelled: "Đã hủy",
};

const COLUMNS: SheetSpec["columns"] = [
  { header: "STT", key: "index", width: 6 },
  { header: "Ngày", key: "date", width: 14 },
  { header: "Thứ", key: "weekday", width: 12 },
  { header: "Bắt đầu", key: "startTime", width: 10 },
  { header: "Kết thúc", key: "endTime", width: 10 },
  { header: "Khóa học", key: "course", width: 34 },
  { header: "Kỹ năng", key: "skill", width: 24 },
  { header: "Phòng học", key: "room", width: 24 },
  { header: "Sĩ số", key: "size", width: 12 },
  { header: "Trạng thái khóa", key: "courseStatus", width: 18 },
  { header: "Trạng thái buổi", key: "sessionStatus", width: 18 },
];

/** Base file name; `downloadWorkbook` callers add the date stamp. */
export function teacherScheduleFileName(staffCode: string): string {
  return `lich-day_${staffCode || "giang-vien"}`;
}

/**
 * Sessions the staff member teaches between `fromIso` and `toIso` inclusive,
 * ordered by `(date, startTime)`. Cancelled sessions stay in the sheet with a
 * label so a reader can tell an empty slot from a dropped one.
 *
 * Both bounds are stored `yyyy-MM-dd` strings, which compare chronologically
 * as plain strings. Returns an empty array when the staff member is unknown or
 * teaches nothing in the range, so the caller can warn instead of writing an
 * empty file.
 */
export function buildTeacherSchedule(
  s: DomainSnapshot,
  teacherId: string,
  fromIso: string,
  toIso: string
): SheetSpec[] {
  const teacher = s.staff.find((item) => item.id === teacherId);
  if (!teacher) return [];

  const [from, to] = fromIso <= toIso ? [fromIso, toIso] : [toIso, fromIso];

  const sessions = s.sessions
    .filter(
      (session) =>
        session.teacherId === teacherId &&
        session.date >= from &&
        session.date <= to
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
    );

  if (sessions.length === 0) return [];

  const courseById = new Map(s.courses.map((item) => [item.id, item]));
  const roomById = new Map(s.rooms.map((item) => [item.id, item]));
  const activeByCourse = countActiveEnrollments(s);

  const rows = sessions.map((session, index) => {
    const course = courseById.get(session.courseId);
    const room = roomById.get(session.roomId);
    const enrolled = activeByCourse.get(session.courseId) ?? 0;

    return {
      index: index + 1,
      date: formatDate(session.date),
      weekday: WEEKDAY_LABELS[weekdayOf(session.date)],
      startTime: session.startTime,
      endTime: session.endTime,
      course: course
        ? `${course.code} — ${course.name}`
        : "(không tìm thấy khóa học)",
      skill: course?.skill ?? "",
      size: course ? `${enrolled}/${course.maxStudents} chỗ` : "",
      room: room ? `${room.code} — ${room.name}` : "(chưa xếp phòng)",
      courseStatus: course ? COURSE_STATUS_LABELS[course.status] : "",
      sessionStatus: SESSION_STATUS_LABELS[session.status],
    };
  });

  return [
    {
      name: "Lich day",
      title: [
        `Giảng viên: ${teacher.code} — ${teacher.fullName}`,
        `Kỳ báo cáo: ${formatDate(from)} – ${formatDate(to)}`,
        `Tổng số buổi: ${rows.length}`,
      ].join(" · "),
      columns: COLUMNS,
      rows,
    },
  ];
}

/** One pass over enrollments instead of a filter per rendered row. */
function countActiveEnrollments(s: DomainSnapshot): Map<string, number> {
  const counts = new Map<string, number>();

  for (const enrollment of s.enrollments) {
    if (enrollment.status !== "active") continue;
    counts.set(
      enrollment.courseId,
      (counts.get(enrollment.courseId) ?? 0) + 1
    );
  }

  return counts;
}
