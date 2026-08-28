import { formatDate } from "@/lib/datetime";
import { COURSE_STATUS_LABELS } from "@/lib/schemas/course-schema";
import type { Course, CourseStatus, Session } from "@/lib/types";

import { conflictsToResult, detectConflicts } from "./conflict";
import {
  checkAssignable,
  countActiveEnrollments,
  toDateKey,
} from "./constraints";
import { OK, fail, type DomainResult, type Issue } from "./result";
import type { DomainSnapshot } from "./snapshot";

/** `open → running → completed` is the longest automatic chain. */
const COURSE_STEP_LIMIT = 2;

/** `completed` and `cancelled` are terminal — domain-model §5. */
export const COURSE_TRANSITIONS: Record<CourseStatus, CourseStatus[]> = {
  draft: ["open", "cancelled"],
  open: ["running", "cancelled"],
  running: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

function scheduledSessions(s: DomainSnapshot, courseId: string): Session[] {
  return s.sessions.filter(
    (session) => session.courseId === courseId && session.status === "scheduled"
  );
}

/** "yyyy-MM-dd" is zero-padded, so string comparison is chronological. */
function dateBounds(sessions: Session[]): { first: string; last: string } | null {
  if (sessions.length === 0) return null;
  const dates = sessions.map((session) => session.date).sort();
  return { first: dates[0], last: dates[dates.length - 1] };
}

export function validateTransition(
  s: DomainSnapshot,
  courseId: string,
  to: CourseStatus,
  now: Date,
  reason?: string
): DomainResult {
  const course = s.courses.find((item) => item.id === courseId);
  if (!course) {
    return fail({
      code: "course.notFound",
      message: "Không tìm thấy khóa học.",
    });
  }

  if (!COURSE_TRANSITIONS[course.status].includes(to)) {
    return fail({
      code: "course.transition.invalid",
      message: `Không thể chuyển khóa học từ "${COURSE_STATUS_LABELS[course.status]}" sang "${COURSE_STATUS_LABELS[to]}".`,
    });
  }

  if (to === "cancelled") {
    return (reason ?? "").trim() === ""
      ? fail({
          code: "course.cancel.reasonRequired",
          message: "Vui lòng nhập lý do hủy khóa học.",
        })
      : OK;
  }

  if (to === "open") return validateOpening(s, course);
  if (to === "running") return validateStart(s, course, now);
  return validateCompletion(s, course, now);
}

/** draft → open, the fifth mandatory conflict gate — business-rules §3.3. */
function validateOpening(s: DomainSnapshot, course: Course): DomainResult {
  const sessions = scheduledSessions(s, course.id);
  if (sessions.length === 0) {
    return fail({
      code: "course.open.noSession",
      message: "Khóa học chưa có buổi học nào, không thể mở tuyển sinh.",
    });
  }

  const issues: Issue[] = [];
  const assignable = checkAssignable(s, {
    teacherId: course.teacherId,
    roomId: course.roomId,
  });
  if (!assignable.ok) issues.push(...assignable.issues);

  const conflicts = conflictsToResult(
    detectConflicts({
      snapshot: s,
      candidates: sessions,
      excludeSessionIds: sessions.map((session) => session.id),
    })
  );
  if (!conflicts.ok) issues.push(...conflicts.issues);

  return issues.length > 0 ? fail(...issues) : OK;
}

/** open → running: the first session is due and the head count is reached. */
function validateStart(
  s: DomainSnapshot,
  course: Course,
  now: Date
): DomainResult {
  const bounds = dateBounds(scheduledSessions(s, course.id));
  if (!bounds) {
    return fail({
      code: "course.start.noSession",
      message: "Khóa học chưa có buổi học nào, không thể khai giảng.",
    });
  }

  const today = toDateKey(now);
  if (bounds.first > today) {
    return fail({
      code: "course.start.tooEarly",
      message: `Chưa tới ngày khai giảng ${formatDate(bounds.first)}, không thể chuyển sang "Đang diễn ra".`,
    });
  }

  const enrolled = countActiveEnrollments(s.enrollments, course.id);
  if (enrolled < course.minStudents) {
    return fail({
      code: "course.start.underEnrolled",
      message: `Khóa học "${course.code}" chỉ có ${enrolled}/${course.minStudents} học viên đăng ký, chưa đạt sĩ số tối thiểu.`,
    });
  }

  return OK;
}

/** running → completed: every scheduled session is in the past. */
function validateCompletion(
  s: DomainSnapshot,
  course: Course,
  now: Date
): DomainResult {
  const bounds = dateBounds(scheduledSessions(s, course.id));
  if (bounds && bounds.last >= toDateKey(now)) {
    return fail({
      code: "course.complete.pending",
      message: `Khóa học "${course.code}" còn buổi học chưa diễn ra ngày ${formatDate(bounds.last)}, không thể hoàn thành.`,
    });
  }
  return OK;
}

export type LifecycleChange = {
  courseId: string;
  from: CourseStatus;
  to: CourseStatus;
  cancelReason?: string;
};

/** Derives the automatic status changes that are due as of `now`. */
export function evaluateCourseLifecycle(
  s: DomainSnapshot,
  now: Date
): LifecycleChange[] {
  const today = toDateKey(now);
  const changes: LifecycleChange[] = [];

  for (const course of s.courses) {
    const bounds = dateBounds(scheduledSessions(s, course.id));
    if (!bounds) continue;

    let status = course.status;
    // A course whose whole schedule is already past has to walk open → running
    // → completed in one pass, otherwise re-running on the applied state would
    // still yield changes and the function would not be idempotent.
    for (let step = 0; step < COURSE_STEP_LIMIT; step += 1) {
      const next = nextAutoStatus(s, course, status, bounds, today);
      if (!next) break;
      changes.push({ courseId: course.id, from: status, ...next });
      status = next.to;
    }
  }

  return changes;
}

function nextAutoStatus(
  s: DomainSnapshot,
  course: Course,
  status: CourseStatus,
  bounds: { first: string; last: string },
  today: string
): { to: CourseStatus; cancelReason?: string } | null {
  if (status === "open") {
    if (bounds.first > today) return null;

    const enrolled = countActiveEnrollments(s.enrollments, course.id);
    if (enrolled >= course.minStudents) return { to: "running" };

    return {
      to: "cancelled",
      cancelReason: `Tự động hủy ngày ${formatDate(today)}: chỉ có ${enrolled}/${course.minStudents} học viên đăng ký, không đạt sĩ số tối thiểu.`,
    };
  }

  if (status === "running" && bounds.last < today) {
    return { to: "completed" };
  }

  return null;
}
