import { format } from "date-fns";

import { formatDateLong, formatTimeRange } from "@/lib/datetime";
import type { Course, Room, Session, Staff, Student } from "@/lib/types";

import { fail, OK, type DomainResult } from "./result";
import type { DomainSnapshot } from "./snapshot";
import type { SessionDraft } from "./schedule";

export type ConflictKind = "teacher" | "room" | "student";

export type Conflict = {
  kind: ConflictKind;
  message: string;
  courseId: string;
  date: string;
  startTime: string;
  endTime: string;
  sessionId?: string;
  /** teacherId | roomId | studentId, depending on `kind`. */
  subjectId: string;
};

/** How many conflict lines are shown before the "và N xung đột khác." tail. */
const MAX_LINES = 5;

type TimeSlot = { date: string; startTime: string; endTime: string };

/**
 * Half-open overlap on `[startTime, endTime)`: sessions that merely touch at a
 * boundary (`10:00–11:00` and `11:00–12:00`) do not conflict.
 * "HH:mm" is zero-padded, so string comparison is chronological.
 */
function overlaps(a: TimeSlot, b: TimeSlot): boolean {
  if (a.date !== b.date) return false;
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

function byId<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

function teacherName(staff: Staff | undefined): string {
  return staff?.fullName ?? "Giảng viên chưa xác định";
}

function studentName(student: Student | undefined): string {
  return student?.fullName ?? "Học viên chưa xác định";
}

function roomLabel(room: Room | undefined): string {
  return room?.code ?? "chưa xác định";
}

function courseLabel(course: Course | undefined): string {
  return course ? `${course.code} — ${course.name}` : "Khóa học chưa xác định";
}

/** "ai — ở đâu — lúc nào", per business-rules §3.4. */
function buildMessage(
  snapshot: DomainSnapshot,
  kind: ConflictKind,
  subjectId: string,
  other: SessionDraft
): string {
  const course = courseLabel(byId(snapshot.courses).get(other.courseId));
  const room = roomLabel(byId(snapshot.rooms).get(other.roomId));
  const when = `${formatDateLong(other.date)}, ${formatTimeRange(
    other.startTime,
    other.endTime
  )}`;

  if (kind === "teacher") {
    const who = teacherName(byId(snapshot.staff).get(subjectId));
    return `Trùng lịch giảng viên: ${who} đã dạy khóa "${course}" tại phòng ${room}, ${when}.`;
  }
  if (kind === "room") {
    return `Trùng lịch phòng học: Phòng ${room} đã được khóa "${course}" sử dụng ${when}.`;
  }
  const who = studentName(byId(snapshot.students).get(subjectId));
  return `Trùng lịch học viên: ${who} đã có buổi học của khóa "${course}" tại phòng ${room}, ${when}.`;
}

function makeConflict(
  snapshot: DomainSnapshot,
  kind: ConflictKind,
  subjectId: string,
  other: SessionDraft,
  sessionId?: string
): Conflict {
  return {
    kind,
    message: buildMessage(snapshot, kind, subjectId, other),
    courseId: other.courseId,
    date: other.date,
    startTime: other.startTime,
    endTime: other.endTime,
    ...(sessionId ? { sessionId } : {}),
    subjectId,
  };
}

/** Ids of the students actively enrolled in a course. */
function activeStudentIds(
  snapshot: DomainSnapshot,
  courseId: string
): string[] {
  return snapshot.enrollments
    .filter(
      (enrollment) =>
        enrollment.courseId === courseId && enrollment.status === "active"
    )
    .map((enrollment) => enrollment.studentId);
}

/**
 * Every conflict between two overlapping sessions: same teacher, same room, and
 * any student enrolled in both courses. Students only clash across *different*
 * courses — two overlapping sessions of one course are already reported as a
 * teacher and room clash.
 */
function conflictsBetween(
  snapshot: DomainSnapshot,
  candidate: SessionDraft,
  other: SessionDraft,
  otherSessionId?: string
): Conflict[] {
  const found: Conflict[] = [];

  if (candidate.teacherId && candidate.teacherId === other.teacherId) {
    found.push(
      makeConflict(
        snapshot,
        "teacher",
        candidate.teacherId,
        other,
        otherSessionId
      )
    );
  }
  if (candidate.roomId && candidate.roomId === other.roomId) {
    found.push(
      makeConflict(snapshot, "room", candidate.roomId, other, otherSessionId)
    );
  }
  if (candidate.courseId !== other.courseId) {
    const enrolled = new Set(activeStudentIds(snapshot, other.courseId));
    for (const studentId of activeStudentIds(snapshot, candidate.courseId)) {
      if (enrolled.has(studentId)) {
        found.push(
          makeConflict(snapshot, "student", studentId, other, otherSessionId)
        );
      }
    }
  }

  return found;
}

/**
 * Checks candidate sessions against everything already scheduled. Records
 * being edited are removed from the comparison set via the exclude lists so a
 * session never conflicts with its own previous version.
 */
export function detectConflicts(input: {
  snapshot: DomainSnapshot;
  candidates: SessionDraft[];
  excludeSessionIds?: string[];
  excludeCourseIds?: string[];
}): Conflict[] {
  const { snapshot } = input;
  const excludedSessions = new Set(input.excludeSessionIds ?? []);
  const excludedCourses = new Set(input.excludeCourseIds ?? []);

  const candidates = input.candidates.filter(
    (candidate) => candidate.status !== "cancelled"
  );
  const existing = snapshot.sessions.filter(
    (session) =>
      session.status !== "cancelled" &&
      !excludedSessions.has(session.id) &&
      !excludedCourses.has(session.courseId)
  );

  const conflicts: Conflict[] = [];

  for (const candidate of candidates) {
    for (const session of existing) {
      if (!overlaps(candidate, session)) continue;
      conflicts.push(
        ...conflictsBetween(snapshot, candidate, session, session.id)
      );
    }
  }

  // Candidates also have to agree with each other: generating a whole course at
  // once can double-book its own teacher or room.
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      if (!overlaps(candidates[i], candidates[j])) continue;
      conflicts.push(
        ...conflictsBetween(snapshot, candidates[i], candidates[j])
      );
    }
  }

  return conflicts;
}

/** Sessions of a course that are still scheduled and have not happened yet. */
function upcomingSessions(
  snapshot: DomainSnapshot,
  courseId: string,
  todayIso: string
): Session[] {
  return snapshot.sessions.filter(
    (session) =>
      session.courseId === courseId &&
      session.status === "scheduled" &&
      session.date >= todayIso
  );
}

/** Compares a student's existing schedule against every future session of a course. */
export function detectStudentScheduleConflicts(input: {
  snapshot: DomainSnapshot;
  studentId: string;
  courseId: string;
  now: Date;
}): Conflict[] {
  const { snapshot, studentId, courseId } = input;
  const todayIso = format(input.now, "yyyy-MM-dd");

  const otherCourseIds = snapshot.enrollments
    .filter(
      (enrollment) =>
        enrollment.studentId === studentId &&
        enrollment.status === "active" &&
        enrollment.courseId !== courseId
    )
    .map((enrollment) => enrollment.courseId);

  const existing = otherCourseIds.flatMap((id) =>
    upcomingSessions(snapshot, id, todayIso)
  );

  const conflicts: Conflict[] = [];
  for (const candidate of upcomingSessions(snapshot, courseId, todayIso)) {
    for (const session of existing) {
      if (!overlaps(candidate, session)) continue;
      conflicts.push(
        makeConflict(snapshot, "student", studentId, session, session.id)
      );
    }
  }

  return conflicts;
}

/** At most 5 lines, then a trailing "và N xung đột khác." summary line. */
export function formatConflictLines(conflicts: Conflict[]): string[] {
  const lines = conflicts
    .slice(0, MAX_LINES)
    .map((conflict) => conflict.message);
  const hidden = conflicts.length - lines.length;
  if (hidden > 0) lines.push(`và ${hidden} xung đột khác.`);
  return lines;
}

export function conflictsToResult(conflicts: Conflict[]): DomainResult {
  if (conflicts.length === 0) return OK;
  return fail(
    ...formatConflictLines(conflicts).map((message) => ({
      code: "conflict",
      message,
    }))
  );
}
