import type { Enrollment } from "@/lib/types";

import type { AppStore } from "../app-store";

export const selectEnrollments = (state: AppStore) => state.enrollments;

/** Head count of a course — only `active` enrolments count, business-rules §5.3. */
export const selectActiveEnrollmentCount =
  (courseId: string) =>
  (state: AppStore): number =>
    state.enrollments.filter(
      (item) => item.courseId === courseId && item.status === "active"
    ).length;

/** See `selectors/staff.ts` for why the derived list is cached. */
const enrolledIdsCache = new WeakMap<Enrollment[], Map<string, string[]>>();

/** Ids of students actively enrolled in a course. */
export const selectEnrolledStudentIds =
  (courseId: string) =>
  (state: AppStore): string[] => {
    let cache = enrolledIdsCache.get(state.enrollments);
    if (!cache) {
      cache = new Map();
      enrolledIdsCache.set(state.enrollments, cache);
    }

    const cached = cache.get(courseId);
    if (cached) return cached;

    const ids = state.enrollments
      .filter((item) => item.courseId === courseId && item.status === "active")
      .map((item) => item.studentId);

    cache.set(courseId, ids);
    return ids;
  };
