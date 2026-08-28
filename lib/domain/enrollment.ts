import { COURSE_STATUS_LABELS } from "@/lib/schemas/course-schema";

import {
  conflictsToResult,
  detectStudentScheduleConflicts,
} from "./conflict";
import { checkAssignable, countActiveEnrollments } from "./constraints";
import { OK, fail, type DomainResult } from "./result";
import type { DomainSnapshot } from "./snapshot";

/**
 * The five rejection reasons of business-rules §5.3, checked in order and
 * stopping at the first one so the user fixes one problem at a time.
 */
export function validateEnrollment(
  s: DomainSnapshot,
  courseId: string,
  studentId: string,
  now: Date
): DomainResult {
  const course = s.courses.find((item) => item.id === courseId);
  if (!course) {
    return fail({
      code: "course.notFound",
      message: "Không tìm thấy khóa học.",
    });
  }
  if (course.status !== "open") {
    return fail({
      code: "enrollment.courseNotOpen",
      message: `Khóa học "${course.code}" đang ở trạng thái "${COURSE_STATUS_LABELS[course.status]}", không nhận đăng ký.`,
    });
  }

  const student = s.students.find((item) => item.id === studentId);
  if (!student) {
    return fail({
      code: "student.notFound",
      message: "Không tìm thấy học viên.",
    });
  }
  const assignable = checkAssignable(s, { studentId });
  if (!assignable.ok) return assignable;

  const already = s.enrollments.some(
    (e) =>
      e.courseId === courseId &&
      e.studentId === studentId &&
      e.status === "active"
  );
  if (already) {
    return fail({
      code: "enrollment.duplicate",
      message: `Học viên "${student.fullName}" đã đăng ký khóa học này.`,
    });
  }

  const enrolled = countActiveEnrollments(s.enrollments, courseId);
  if (enrolled >= course.maxStudents) {
    return fail({
      code: "enrollment.full",
      message: `Khóa học "${course.code}" đã đủ ${enrolled}/${course.maxStudents} học viên.`,
    });
  }

  return conflictsToResult(
    detectStudentScheduleConflicts({ snapshot: s, studentId, courseId, now })
  );
}

export function validateUnenrollment(
  s: DomainSnapshot,
  enrollmentId: string
): DomainResult {
  const enrollment = s.enrollments.find((item) => item.id === enrollmentId);
  if (!enrollment) {
    return fail({
      code: "enrollment.notFound",
      message: "Không tìm thấy đăng ký.",
    });
  }
  if (enrollment.status === "cancelled") {
    return fail({
      code: "enrollment.alreadyCancelled",
      message: "Đăng ký này đã được hủy.",
    });
  }

  const course = s.courses.find((item) => item.id === enrollment.courseId);
  if (!course) {
    return fail({
      code: "course.notFound",
      message: "Không tìm thấy khóa học.",
    });
  }
  if (course.status === "completed") {
    return fail({
      code: "enrollment.courseCompleted",
      message: `Khóa học "${course.code}" đã hoàn thành, không thể hủy đăng ký.`,
    });
  }

  return OK;
}
