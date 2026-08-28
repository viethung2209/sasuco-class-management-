import { addHours, differenceInCalendarDays, parseISO } from "date-fns";

import { formatDate, formatDateLong, formatTimeRange } from "@/lib/datetime";
import type { Course } from "@/lib/types";

import {
  countActiveEnrollments,
  courseLabel,
  isCourseUnfinished,
  toDateKey,
} from "./constraints";
import { type DomainSnapshot } from "./snapshot";

export type AlertLevel = "danger" | "warning" | "info";

export type Alert = {
  id: string;
  level: AlertLevel;
  title: string;
  detail: string;
  href: string;
};

/** A course this close to its first session can still miss its head count. */
const CANCEL_RISK_DAYS = 7;
/** Ratio at which an open course is announced as almost full. */
const ALMOST_FULL_RATIO = 0.9;
/** Look-ahead for the "today / tomorrow" reminder. */
const UPCOMING_HOURS = 48;

const LEVEL_ORDER: Record<AlertLevel, number> = {
  danger: 0,
  warning: 1,
  info: 2,
};

/** Dashboard warnings derived from the current data, newest concern first. */
export function buildAlerts(s: DomainSnapshot, now: Date): Alert[] {
  const alerts: Alert[] = [
    ...cancelRiskAlerts(s, now),
    ...suspendedInUseAlerts(s),
    ...missingScheduleAlerts(s),
    ...almostFullAlerts(s),
    ...upcomingSessionAlerts(s, now),
  ];

  // Array.prototype.sort is stable, so alerts keep their generation order
  // within a level and the whole list stays reproducible across renders.
  return alerts.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
}

function courseHref(course: Course): string {
  return `/courses/${course.id}`;
}

/** Scheduled sessions of a course, ordered by date then start time. */
function scheduledSessionsOf(s: DomainSnapshot, courseId: string) {
  return s.sessions
    .filter(
      (session) =>
        session.courseId === courseId && session.status === "scheduled"
    )
    .sort((a, b) =>
      a.date === b.date
        ? a.startTime.localeCompare(b.startTime)
        : a.date.localeCompare(b.date)
    );
}

function cancelRiskAlerts(s: DomainSnapshot, now: Date): Alert[] {
  const today = toDateKey(now);

  return s.courses.flatMap((course) => {
    if (course.status !== "open") return [];

    const first = scheduledSessionsOf(s, course.id)[0];
    if (!first || first.date < today) return [];

    const daysLeft = differenceInCalendarDays(parseISO(first.date), now);
    if (daysLeft > CANCEL_RISK_DAYS) return [];

    const enrolled = countActiveEnrollments(s.enrollments, course.id);
    if (enrolled >= course.minStudents) return [];

    return [
      {
        id: `course-cancel-risk:${course.id}`,
        level: "danger" as const,
        title: "Nguy cơ hủy khóa",
        detail: `Khóa học "${courseLabel(course)}" khai giảng ngày ${formatDate(first.date)} nhưng mới có ${enrolled}/${course.minStudents} học viên đăng ký.`,
        href: courseHref(course),
      },
    ];
  });
}

/** Suspended teachers and rooms still holding scheduled sessions — §1. */
function suspendedInUseAlerts(s: DomainSnapshot): Alert[] {
  const alerts: Alert[] = [];
  const seen = new Set<string>();

  for (const course of s.courses) {
    if (!isCourseUnfinished(course)) continue;

    for (const session of scheduledSessionsOf(s, course.id)) {
      const teacher = s.staff.find((item) => item.id === session.teacherId);
      if (teacher?.status === "suspended") {
        const id = `suspended-teacher:${course.id}:${teacher.id}`;
        if (!seen.has(id)) {
          seen.add(id);
          alerts.push({
            id,
            level: "danger",
            title: "Dùng hồ sơ tạm ngừng",
            detail: `Khóa học "${courseLabel(course)}" còn buổi học xếp cho giảng viên "${teacher.fullName}" đang tạm ngừng.`,
            href: "/staff",
          });
        }
      }

      const room = s.rooms.find((item) => item.id === session.roomId);
      if (room?.status === "suspended") {
        const id = `suspended-room:${course.id}:${room.id}`;
        if (!seen.has(id)) {
          seen.add(id);
          alerts.push({
            id,
            level: "danger",
            title: "Dùng hồ sơ tạm ngừng",
            detail: `Khóa học "${courseLabel(course)}" còn buổi học xếp tại phòng "${room.code}" đang tạm ngừng.`,
            href: "/rooms",
          });
        }
      }
    }
  }

  return alerts;
}

function missingScheduleAlerts(s: DomainSnapshot): Alert[] {
  return s.courses.flatMap((course) => {
    if (course.status !== "open") return [];
    if (scheduledSessionsOf(s, course.id).length > 0) return [];

    return [
      {
        id: `course-no-session:${course.id}`,
        level: "warning" as const,
        title: "Chưa có lịch",
        detail: `Khóa học "${courseLabel(course)}" chưa có buổi học nào được xếp lịch.`,
        href: courseHref(course),
      },
    ];
  });
}

function almostFullAlerts(s: DomainSnapshot): Alert[] {
  return s.courses.flatMap((course) => {
    if (course.status !== "open") return [];

    const enrolled = countActiveEnrollments(s.enrollments, course.id);
    if (enrolled < course.maxStudents * ALMOST_FULL_RATIO) return [];

    return [
      {
        id: `course-almost-full:${course.id}`,
        level: "warning" as const,
        title: "Sắp đầy chỗ",
        detail: `Khóa học "${courseLabel(course)}" đã có ${enrolled}/${course.maxStudents} học viên đăng ký.`,
        href: courseHref(course),
      },
    ];
  });
}

function upcomingSessionAlerts(s: DomainSnapshot, now: Date): Alert[] {
  const until = addHours(now, UPCOMING_HOURS);

  return s.courses.flatMap((course) => {
    if (!isCourseUnfinished(course)) return [];

    return scheduledSessionsOf(s, course.id)
      .filter((session) => {
        const start = parseISO(`${session.date}T${session.startTime}`);
        return start >= now && start <= until;
      })
      .map((session) => ({
        id: `session-upcoming:${session.id}`,
        level: "info" as const,
        title: "Buổi học sắp diễn ra",
        detail: `Khóa học "${courseLabel(course)}" có buổi học ${formatDateLong(session.date)}, ${formatTimeRange(session.startTime, session.endTime)}.`,
        href: courseHref(course),
      }));
  });
}
