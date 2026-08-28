/**
 * Student roster of one course, as a single Excel sheet.
 *
 * Read-only: the builder never touches the store and never applies a business
 * rule, it only formats what the snapshot already holds. Column set follows
 * `docs/design-guidelines.md` §8, report 1.
 */

import { formatDate } from "@/lib/datetime";
import type { DomainSnapshot } from "@/lib/domain/snapshot";
import type { EnrollmentStatus } from "@/lib/types";

import type { SheetSpec } from "./workbook";

const ENROLLMENT_STATUS_LABELS: Record<EnrollmentStatus, string> = {
  active: "Đang theo học",
  cancelled: "Đã hủy đăng ký",
};

const COLUMNS: SheetSpec["columns"] = [
  { header: "STT", key: "index", width: 6 },
  { header: "Mã HV", key: "code", width: 14 },
  { header: "Họ và tên", key: "fullName", width: 28 },
  { header: "Ngày sinh", key: "dateOfBirth", width: 14 },
  { header: "Số điện thoại", key: "phone", width: 16 },
  { header: "Email", key: "email", width: 30 },
  { header: "Ngày đăng ký", key: "enrolledAt", width: 16 },
  { header: "Trạng thái", key: "status", width: 18 },
  { header: "Ghi chú", key: "note", width: 40 },
];

/** Base file name; `downloadWorkbook` callers add the date stamp. */
export function courseRosterFileName(courseCode: string): string {
  return `danh-sach-hoc-vien_${courseCode || "khoa-hoc"}`;
}

/**
 * Empty array when the course is unknown or has no enrollment at all, so the
 * caller can warn instead of writing an empty file. Cancelled enrollments are
 * kept and labelled — the roster doubles as a record of who dropped out.
 */
export function buildCourseRoster(
  s: DomainSnapshot,
  courseId: string
): SheetSpec[] {
  const course = s.courses.find((item) => item.id === courseId);
  if (!course) return [];

  const enrollments = s.enrollments.filter(
    (item) => item.courseId === courseId
  );
  if (enrollments.length === 0) return [];

  const studentById = new Map(s.students.map((item) => [item.id, item]));
  const teacher = s.staff.find((item) => item.id === course.teacherId);
  const room = s.rooms.find((item) => item.id === course.roomId);
  const activeCount = enrollments.filter(
    (item) => item.status === "active"
  ).length;

  const rows = enrollments
    .map((enrollment) => ({
      enrollment,
      student: studentById.get(enrollment.studentId),
    }))
    // Active first, then by Vietnamese name order.
    .sort((a, b) => {
      if (a.enrollment.status !== b.enrollment.status) {
        return a.enrollment.status === "active" ? -1 : 1;
      }
      return (a.student?.fullName ?? "").localeCompare(
        b.student?.fullName ?? "",
        "vi"
      );
    })
    .map(({ enrollment, student }, index) => ({
      index: index + 1,
      code: student?.code ?? "",
      fullName: student?.fullName ?? "(không tìm thấy học viên)",
      dateOfBirth: student?.dateOfBirth ? formatDate(student.dateOfBirth) : "",
      phone: student?.phone ?? "",
      email: student?.email ?? "",
      enrolledAt: formatDate(enrollment.enrolledAt),
      status: ENROLLMENT_STATUS_LABELS[enrollment.status],
      note: student?.note ?? "",
    }));

  return [
    {
      name: "Danh sach hoc vien",
      title: [
        `Khóa học: ${course.code} — ${course.name}`,
        `Kỹ năng: ${course.skill}`,
        `Giảng viên: ${teacher?.fullName ?? "(chưa phân công)"}`,
        `Phòng học: ${room ? `${room.code} — ${room.name}` : "(chưa xếp phòng)"}`,
        `Thời gian: ${describeSchedule(s, course.id, course.startDate)}`,
        `Sĩ số: ${activeCount}/${course.maxStudents} chỗ`,
      ].join(" · "),
      columns: COLUMNS,
      rows,
    },
  ];
}

/**
 * Real span of the scheduled sessions when there are any; otherwise the course
 * start date, which is all that exists before the timetable is generated.
 */
function describeSchedule(
  s: DomainSnapshot,
  courseId: string,
  startDate: string
): string {
  const dates = s.sessions
    .filter((session) => session.courseId === courseId)
    .map((session) => session.date)
    .sort();

  if (dates.length === 0) {
    return `Khai giảng ${formatDate(startDate)}`;
  }

  const first = formatDate(dates[0]);
  const last = formatDate(dates[dates.length - 1]);
  return first === last ? first : `${first} – ${last}`;
}
