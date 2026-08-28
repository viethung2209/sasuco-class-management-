import { addDays, format, isValid, parseISO } from "date-fns";

import { weekdayOf } from "@/lib/datetime";
import type { Course, Session, WeeklySlot } from "@/lib/types";

/** A session that has not been persisted yet, so it carries no record meta. */
export type SessionDraft = Omit<Session, "id" | "createdAt" | "updatedAt">;

/**
 * Hard stop for the day-by-day scan. A weekly pattern always produces at least
 * one session per week, so two years of calendar is far more than any legal
 * `sessionCount` needs; the cap only exists so a malformed course can never
 * spin forever.
 */
const MAX_SCAN_DAYS = 730;

/** Slots that fall on the same day, ordered by start time. */
function slotsOn(pattern: WeeklySlot[], dateIso: string): WeeklySlot[] {
  const weekday = weekdayOf(dateIso);
  return pattern
    .filter((slot) => slot.weekday === weekday)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/**
 * Expands a course's weekly pattern into concrete dated sessions, starting at
 * `startDate` and stopping once `sessionCount` sessions have been produced.
 *
 * Conflict checking is the caller's job: this only lays out the calendar.
 */
export function generateSessions(course: Course): SessionDraft[] {
  const target = Math.floor(course.sessionCount);
  if (!Number.isFinite(target) || target <= 0) return [];
  if (course.weeklyPattern.length === 0) return [];

  const start = parseISO(course.startDate);
  if (!isValid(start)) return [];

  const drafts: SessionDraft[] = [];

  for (let offset = 0; offset < MAX_SCAN_DAYS && drafts.length < target; offset += 1) {
    const dateIso = format(addDays(start, offset), "yyyy-MM-dd");

    for (const slot of slotsOn(course.weeklyPattern, dateIso)) {
      if (drafts.length >= target) break;
      drafts.push({
        courseId: course.id,
        date: dateIso,
        startTime: slot.startTime,
        endTime: slot.endTime,
        roomId: course.roomId,
        teacherId: course.teacherId,
        status: "scheduled",
        note: "",
      });
    }
  }

  // "yyyy-MM-dd" and "HH:mm" are zero-padded, so string order is chronological.
  return drafts.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
  );
}
