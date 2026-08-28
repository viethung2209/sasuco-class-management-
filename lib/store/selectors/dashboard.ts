import { addDays, format, parseISO } from "date-fns";

import {
  countActiveEnrollments,
  isBelowMinimumHeadCount,
} from "@/lib/domain/constraints";
import { todayIso } from "@/lib/datetime";
import type { Course, Session } from "@/lib/types";

import type { AppStore } from "../app-store";
import { selectSnapshot } from "./snapshot";

/**
 * Read-only derivations for the overview screen.
 *
 * They live here rather than in the feature selectors of the other screens so
 * the dashboard keeps a single, stable dependency (`selectSnapshot`). No rule
 * is re-implemented here — alert conditions stay in `lib/domain/alerts.ts`.
 */

export type DashboardCounts = {
  /** Students whose profile is `active`. */
  students: number;
  /** Every course, whatever its lifecycle status. */
  courses: number;
  openCourses: number;
  runningCourses: number;
  /** Staff with the `teacher` role whose profile is `active`. */
  teachers: number;
  /** Rooms whose profile is `active`. */
  rooms: number;
};

/**
 * Returns a fresh object on every call, so subscribe to it through
 * `useShallow` instead of reading it directly.
 */
export const selectDashboardCounts = (state: AppStore): DashboardCounts => {
  const s = selectSnapshot(state);

  return {
    students: s.students.filter((student) => student.status === "active")
      .length,
    courses: s.courses.length,
    openCourses: s.courses.filter((course) => course.status === "open").length,
    runningCourses: s.courses.filter((course) => course.status === "running")
      .length,
    teachers: s.staff.filter(
      (member) => member.role === "teacher" && member.status === "active",
    ).length,
    rooms: s.rooms.filter((room) => room.status === "active").length,
  };
};

/** Chronological order for stored `yyyy-MM-dd` + `HH:mm` pairs. */
function compareSessions(a: Session, b: Session): number {
  return a.date === b.date
    ? a.startTime.localeCompare(b.startTime)
    : a.date.localeCompare(b.date);
}

/**
 * Scheduled sessions from today up to and including `today + days - 1`,
 * ordered by date then start time. `days` is clamped to at least one day so a
 * bad caller still gets today's schedule rather than an empty list.
 */
export const selectUpcomingSessions =
  (days: number) =>
  (state: AppStore): Session[] => {
    const span = Number.isFinite(days) ? Math.max(1, Math.trunc(days)) : 1;
    const from = todayIso();
    const to = format(addDays(parseISO(from), span - 1), "yyyy-MM-dd");

    return selectSnapshot(state)
      .sessions.filter(
        (session) =>
          session.status === "scheduled" &&
          session.date >= from &&
          session.date <= to,
      )
      .sort(compareSessions);
  };

/** Head count of one course against its own limits. */
export type CourseFill = {
  active: number;
  min: number;
  max: number;
  /** `active / max`, clamped to `0` when the course has no usable capacity. */
  rate: number;
  belowMinimum: boolean;
};

const EMPTY_FILL: CourseFill = {
  active: 0,
  min: 0,
  max: 0,
  rate: 0,
  belowMinimum: false,
};

/**
 * Seats taken on one course, read straight from the enrolments — never
 * reconstructed from a rounded ratio. Returns a fresh object, so subscribe to
 * it through `useShallow`.
 */
export const selectCourseFill =
  (courseId: string) =>
  (state: AppStore): CourseFill => {
    const s = selectSnapshot(state);
    const course = s.courses.find((item) => item.id === courseId);
    if (!course) return EMPTY_FILL;

    const active = countActiveEnrollments(s.enrollments, courseId);
    return {
      active,
      min: course.minStudents,
      max: course.maxStudents,
      rate: course.maxStudents > 0 ? active / course.maxStudents : 0,
      belowMinimum: isBelowMinimumHeadCount(s, course),
    };
  };

/** Open courses, ordered by start date then code, for the fill-rate panel. */
export const selectOpenCourses = (state: AppStore): Course[] =>
  selectSnapshot(state)
    .courses.filter((course) => course.status === "open")
    .sort((a, b) =>
      a.startDate === b.startDate
        ? a.code.localeCompare(b.code, "vi")
        : a.startDate.localeCompare(b.startDate),
    );

/**
 * Mean fill rate across the courses currently taking students or teaching
 * them (`open` and `running`), as a ratio in `[0, 1]`. Returns `0` when no
 * such course exists, so the overview card never shows `NaN`.
 */
export const selectAverageFillRate = (state: AppStore): number => {
  const s = selectSnapshot(state);
  const courses = s.courses.filter(
    (course) => course.status === "open" || course.status === "running",
  );
  if (courses.length === 0) return 0;

  const total = courses.reduce((sum, course) => {
    if (course.maxStudents <= 0) return sum;
    return (
      sum +
      countActiveEnrollments(s.enrollments, course.id) / course.maxStudents
    );
  }, 0);

  return total / courses.length;
};

/** Scheduled sessions falling in the current calendar month. */
export const selectMonthlySessionCount = (state: AppStore): number => {
  // Stored dates are `yyyy-MM-dd`, so the month is a plain string prefix.
  const monthPrefix = todayIso().slice(0, 7);

  return selectSnapshot(state).sessions.filter(
    (session) =>
      session.status === "scheduled" && session.date.startsWith(monthPrefix),
  ).length;
};
