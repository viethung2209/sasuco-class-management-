import { format } from "date-fns";

import { formatDate } from "@/lib/datetime";
import type { Course, Enrollment, StaffRole } from "@/lib/types";

import { conflictsToResult, type Conflict } from "./conflict";
import { OK, fail, type DomainResult, type Issue } from "./result";
import type { DomainSnapshot } from "./snapshot";

/** A course still owns its people and rooms until it is finished or cancelled. */
export function isCourseUnfinished(course: Course): boolean {
  return course.status !== "completed" && course.status !== "cancelled";
}

/** Head count only ever counts `active` enrolments — business-rules §5.3. */
export function countActiveEnrollments(
  enrollments: Enrollment[],
  courseId: string
): number {
  return enrollments.filter(
    (e) => e.courseId === courseId && e.status === "active"
  ).length;
}

/**
 * Head count below the course minimum — the condition behind the automatic
 * cancellation of §5.1 and the dashboard warning of §6. Kept here so no screen
 * re-derives it.
 */
export function isBelowMinimumHeadCount(
  s: DomainSnapshot,
  course: Course
): boolean {
  return countActiveEnrollments(s.enrollments, course.id) < course.minStudents;
}

/** Display name of a course in messages: `KH-01 — Excel cơ bản`. */
export function courseLabel(course: Course): string {
  return `${course.code} — ${course.name}`;
}

/**
 * Conflict messages as issues, for the write gates that merge them with other
 * validation problems before deciding to reject a change.
 */
export function toConflictIssues(conflicts: Conflict[]): Issue[] {
  const result = conflictsToResult(conflicts);
  return result.ok ? [] : result.issues;
}

/** `KH-01 (Excel cơ bản)`, the form used by the delete-constraint messages. */
function courseRef(course: Course): string {
  return `${course.code} (${course.name})`;
}

/**
 * Unfinished courses a person is still teaching, either as the course teacher
 * or as the substitute on a scheduled session. Shared by the delete gate and
 * the role-change gate: both mean "this person is still on the timetable".
 */
function coursesTaughtBy(s: DomainSnapshot, staffId: string): Course[] {
  const taughtSessionCourseIds = new Set(
    s.sessions
      .filter(
        (session) =>
          session.teacherId === staffId && session.status === "scheduled"
      )
      .map((session) => session.courseId)
  );

  return s.courses.filter(
    (course) =>
      isCourseUnfinished(course) &&
      (course.teacherId === staffId || taughtSessionCourseIds.has(course.id))
  );
}

export function canDeleteStaff(s: DomainSnapshot, id: string): DomainResult {
  const staff = s.staff.find((item) => item.id === id);
  if (!staff) {
    return fail({ code: "staff.notFound", message: "Không tìm thấy nhân sự." });
  }

  const blocking = coursesTaughtBy(s, id);

  if (blocking.length === 0) return OK;

  return fail({
    code: "staff.delete.assigned",
    message: `Không thể xóa nhân sự "${staff.fullName}" vì đang phụ trách ${blocking.length} khóa học chưa kết thúc: ${blocking.map(courseRef).join(", ")}.`,
  });
}

export function canDeleteRoom(s: DomainSnapshot, id: string): DomainResult {
  const room = s.rooms.find((item) => item.id === id);
  if (!room) {
    return fail({ code: "room.notFound", message: "Không tìm thấy phòng học." });
  }

  const unfinished = s.courses.filter(isCourseUnfinished);
  const unfinishedIds = new Set(unfinished.map((course) => course.id));
  const bookedSessions = s.sessions.filter(
    (session) =>
      session.roomId === id &&
      session.status === "scheduled" &&
      unfinishedIds.has(session.courseId)
  );
  const bookedCourseIds = new Set(
    bookedSessions.map((session) => session.courseId)
  );
  const blocking = unfinished.filter(
    (course) => course.roomId === id || bookedCourseIds.has(course.id)
  );

  if (blocking.length === 0) return OK;

  return fail({
    code: "room.delete.assigned",
    message: `Không thể xóa phòng "${room.code}" vì đang được xếp lịch cho ${bookedSessions.length} buổi học của ${blocking.length} khóa: ${blocking.map((course) => course.code).join(", ")}.`,
  });
}

export function canDeleteStudent(s: DomainSnapshot, id: string): DomainResult {
  const student = s.students.find((item) => item.id === id);
  if (!student) {
    return fail({
      code: "student.notFound",
      message: "Không tìm thấy học viên.",
    });
  }

  const enrolledCourseIds = new Set(
    s.enrollments
      .filter((e) => e.studentId === id && e.status === "active")
      .map((e) => e.courseId)
  );
  const blocking = s.courses.filter(
    (course) => isCourseUnfinished(course) && enrolledCourseIds.has(course.id)
  );

  if (blocking.length === 0) return OK;

  return fail({
    code: "student.delete.enrolled",
    message: `Không thể xóa học viên "${student.fullName}" vì đang đăng ký ${blocking.length} khóa học chưa kết thúc: ${blocking.map(courseRef).join(", ")}.`,
  });
}

export function canDeleteCourse(s: DomainSnapshot, id: string): DomainResult {
  const course = s.courses.find((item) => item.id === id);
  if (!course) {
    return fail({
      code: "course.notFound",
      message: "Không tìm thấy khóa học.",
    });
  }

  if (course.status === "running") {
    return fail({
      code: "course.delete.running",
      message: `Không thể xóa khóa học "${courseLabel(course)}" vì đang diễn ra.`,
    });
  }

  if (course.status === "open") {
    const enrolled = countActiveEnrollments(s.enrollments, id);
    if (enrolled > 0) {
      return fail({
        code: "course.delete.enrolled",
        message: `Không thể xóa khóa học "${courseLabel(course)}" vì đã có ${enrolled} học viên đăng ký. Hãy hủy khóa học thay vì xóa.`,
      });
    }
  }

  return OK;
}

export function canDeleteSession(
  s: DomainSnapshot,
  id: string,
  now: Date
): DomainResult {
  const session = s.sessions.find((item) => item.id === id);
  if (!session) {
    return fail({
      code: "session.notFound",
      message: "Không tìm thấy buổi học.",
    });
  }

  const course = s.courses.find((item) => item.id === session.courseId);
  // "yyyy-MM-dd" is zero-padded, so string comparison is chronological.
  const isPast = session.date < toDateKey(now);

  if (course?.status === "running" && isPast) {
    return fail({
      code: "session.delete.past",
      message: `Không thể xóa buổi học đã diễn ra ngày ${formatDate(session.date)}.`,
    });
  }

  return OK;
}

/** Local calendar day of `now` in storage format, for `yyyy-MM-dd` comparisons. */
export function toDateKey(now: Date): string {
  return format(now, "yyyy-MM-dd");
}

/** Rejects suspended teachers, rooms and students — business-rules §1. */
export function checkAssignable(
  s: DomainSnapshot,
  ref: { teacherId?: string; roomId?: string; studentId?: string }
): DomainResult {
  const issues: Issue[] = [];

  if (ref.teacherId !== undefined) {
    const teacher = s.staff.find((item) => item.id === ref.teacherId);
    if (!teacher) {
      issues.push({
        code: "staff.notFound",
        message: "Không tìm thấy giảng viên được chọn.",
      });
    } else if (teacher.role !== "teacher") {
      issues.push({
        code: "staff.notTeacher",
        message: `Nhân sự "${teacher.fullName}" không phải giảng viên, không thể phân công giảng dạy.`,
      });
    } else if (teacher.status === "suspended") {
      issues.push({
        code: "staff.suspended",
        message: `Giảng viên "${teacher.fullName}" đang tạm ngừng, không thể phân công giảng dạy.`,
      });
    }
  }

  if (ref.roomId !== undefined) {
    const room = s.rooms.find((item) => item.id === ref.roomId);
    if (!room) {
      issues.push({
        code: "room.notFound",
        message: "Không tìm thấy phòng học được chọn.",
      });
    } else if (room.status === "suspended") {
      issues.push({
        code: "room.suspended",
        message: `Phòng "${room.code}" đang tạm ngừng, không thể xếp lịch.`,
      });
    }
  }

  if (ref.studentId !== undefined) {
    const student = s.students.find((item) => item.id === ref.studentId);
    if (!student) {
      issues.push({
        code: "student.notFound",
        message: "Không tìm thấy học viên được chọn.",
      });
    } else if (student.status === "suspended") {
      issues.push({
        code: "student.suspended",
        message: `Học viên "${student.fullName}" đang tạm ngừng, không thể đăng ký khóa học.`,
      });
    }
  }

  return issues.length > 0 ? fail(...issues) : OK;
}

export function checkUniqueCode(
  s: DomainSnapshot,
  entity: "staff" | "room" | "student" | "course",
  code: string,
  selfId?: string
): DomainResult {
  const collections = {
    staff: s.staff,
    room: s.rooms,
    student: s.students,
    course: s.courses,
  } as const;

  const normalized = code.trim().toLowerCase();
  if (normalized === "") return OK;

  const taken = collections[entity].some(
    (item) => item.id !== selfId && item.code.trim().toLowerCase() === normalized
  );

  return taken
    ? fail({
        code: "code.duplicate",
        message: `Mã "${code.trim()}" đã được sử dụng.`,
      })
    : OK;
}

/** Issue code for invariant I6, so the UI can place the message on a field. */
export const CAPACITY_ISSUE_CODE = "course.capacity.exceeded";

/**
 * Invariant I6: a course may not admit more students than the smallest room it
 * actually uses. Room ids are deduplicated and unknown ids are ignored — a
 * missing room is already reported by `checkAssignable`.
 */
export function checkRoomCapacity(
  s: DomainSnapshot,
  roomIds: string[],
  maxStudents: number
): DomainResult {
  const issues: Issue[] = [];

  for (const roomId of new Set(roomIds.filter(Boolean))) {
    const room = s.rooms.find((item) => item.id === roomId);
    if (!room || maxStudents <= room.capacity) continue;

    issues.push({
      code: CAPACITY_ISSUE_CODE,
      message: `Sĩ số tối đa ${maxStudents} vượt sức chứa ${room.capacity} của phòng "${room.code}".`,
    });
  }

  return issues.length > 0 ? fail(...issues) : OK;
}

/**
 * Demoting a teacher who is still on the timetable would leave courses and
 * sessions assigned to someone the system no longer accepts as a teacher, so
 * it is blocked the same way a constrained delete is.
 */
export function canChangeStaffRole(
  s: DomainSnapshot,
  id: string,
  nextRole: StaffRole
): DomainResult {
  const staff = s.staff.find((item) => item.id === id);
  if (!staff) {
    return fail({ code: "staff.notFound", message: "Không tìm thấy nhân sự." });
  }
  if (staff.role !== "teacher" || nextRole === "teacher") return OK;

  const blocking = coursesTaughtBy(s, id);
  if (blocking.length === 0) return OK;

  return fail({
    code: "staff.role.assigned",
    message: `Không thể đổi vai trò của nhân sự "${staff.fullName}" khỏi Giảng viên vì đang phụ trách ${blocking.length} khóa học chưa kết thúc: ${blocking.map(courseRef).join(", ")}.`,
  });
}

/**
 * Invariant I6 seen from the room: lowering a room's capacity must not leave a
 * course it still serves admitting more students than the room can hold.
 */
export function canChangeRoomCapacity(
  s: DomainSnapshot,
  id: string,
  nextCapacity: number
): DomainResult {
  const room = s.rooms.find((item) => item.id === id);
  if (!room) {
    return fail({ code: "room.notFound", message: "Không tìm thấy phòng học." });
  }

  const bookedCourseIds = new Set(
    s.sessions
      .filter((session) => session.roomId === id && session.status === "scheduled")
      .map((session) => session.courseId)
  );
  const blocking = s.courses.filter(
    (course) =>
      isCourseUnfinished(course) &&
      (course.roomId === id || bookedCourseIds.has(course.id)) &&
      course.maxStudents > nextCapacity
  );

  if (blocking.length === 0) return OK;

  return fail({
    code: "room.capacity.inUse",
    message: `Không thể giảm sức chứa phòng "${room.code}" xuống ${nextCapacity} chỗ vì đang phục vụ ${blocking.length} khóa học chưa kết thúc có sĩ số tối đa lớn hơn: ${blocking.map((course) => `${course.code} (${course.maxStudents} học viên)`).join(", ")}.`,
  });
}
