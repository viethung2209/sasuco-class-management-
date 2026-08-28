/**
 * Executable statement of the invariants in `docs/domain-model.md` §6.
 *
 * Each `checkI*` function reads a snapshot and returns the violations it finds,
 * so a healthy dataset yields an empty list. The suite proves both directions:
 * a well-formed sample violates nothing, and a deliberately broken sample is
 * caught. The same checkers are what a manual audit would run against exported
 * data.
 */

import { describe, expect, it } from "vitest";

import {
  makeCourse,
  makeEnrollment,
  makeRoom,
  makeSession,
  makeStaff,
  makeStudent,
} from "@/lib/test/factories";
import type { Course, Enrollment, Session } from "@/lib/types";

import { detectConflicts } from "./conflict";
import { countActiveEnrollments, isCourseUnfinished } from "./constraints";
import { EMPTY_SNAPSHOT, type DomainSnapshot } from "./snapshot";

function snapshot(over: Partial<DomainSnapshot>): DomainSnapshot {
  return { ...EMPTY_SNAPSHOT, ...over };
}

function scheduled(s: DomainSnapshot): Session[] {
  return s.sessions.filter((session) => session.status === "scheduled");
}

/** I1 — every non-draft course owns at least one session. */
function checkI1(s: DomainSnapshot): string[] {
  const withSessions = new Set(s.sessions.map((session) => session.courseId));
  return s.courses
    .filter(
      (course) =>
        (["open", "running", "completed"] as Course["status"][]).includes(
          course.status
        ) && !withSessions.has(course.id)
    )
    .map((course) => `I1: khóa ${course.code} không có buổi học nào`);
}

/**
 * I2, I3 and I4 are exactly what `detectConflicts` reports, so they are
 * verified by replaying every scheduled session through it rather than by a
 * second, divergent implementation.
 */
function conflictKinds(s: DomainSnapshot, kind: "room" | "teacher" | "student") {
  return detectConflicts({
    snapshot: s,
    candidates: scheduled(s),
    // Candidates are the stored sessions themselves; without the exclusion
    // every session would clash with its own record.
    excludeSessionIds: s.sessions.map((session) => session.id),
  }).filter((conflict) => conflict.kind === kind);
}

/** I2 — no two scheduled sessions share a room at an overlapping time. */
function checkI2(s: DomainSnapshot): string[] {
  return conflictKinds(s, "room").map((c) => `I2: ${c.message}`);
}

/** I3 — no two scheduled sessions share a teacher at an overlapping time. */
function checkI3(s: DomainSnapshot): string[] {
  return conflictKinds(s, "teacher").map((c) => `I3: ${c.message}`);
}

/** I4 — no student is booked into two overlapping sessions. */
function checkI4(s: DomainSnapshot): string[] {
  return conflictKinds(s, "student").map((c) => `I4: ${c.message}`);
}

/** I5 — active enrolments never exceed `maxStudents`. */
function checkI5(s: DomainSnapshot): string[] {
  return s.courses
    .filter(
      (course) =>
        countActiveEnrollments(s.enrollments, course.id) > course.maxStudents
    )
    .map(
      (course) =>
        `I5: khóa ${course.code} có ${countActiveEnrollments(s.enrollments, course.id)}/${course.maxStudents} đăng ký`
    );
}

/** I6 — `maxStudents` fits every room the course actually uses. */
function checkI6(s: DomainSnapshot): string[] {
  const violations: string[] = [];

  for (const course of s.courses) {
    const roomIds = new Set([
      course.roomId,
      ...s.sessions
        .filter((session) => session.courseId === course.id)
        .map((session) => session.roomId),
    ]);

    for (const roomId of roomIds) {
      const room = s.rooms.find((item) => item.id === roomId);
      if (room && course.maxStudents > room.capacity) {
        violations.push(
          `I6: khóa ${course.code} nhận ${course.maxStudents} nhưng phòng ${room.code} chỉ chứa ${room.capacity}`
        );
      }
    }
  }

  return violations;
}

/** I7 — an unfinished course only uses active teachers and rooms. */
function checkI7(s: DomainSnapshot): string[] {
  const violations: string[] = [];

  for (const course of s.courses.filter(isCourseUnfinished)) {
    const teacherIds = new Set([
      course.teacherId,
      ...scheduled(s)
        .filter((session) => session.courseId === course.id)
        .map((session) => session.teacherId),
    ]);
    const roomIds = new Set([
      course.roomId,
      ...scheduled(s)
        .filter((session) => session.courseId === course.id)
        .map((session) => session.roomId),
    ]);

    for (const teacherId of teacherIds) {
      const teacher = s.staff.find((item) => item.id === teacherId);
      if (teacher?.status === "suspended") {
        violations.push(
          `I7: khóa ${course.code} dùng giảng viên tạm ngừng ${teacher.code}`
        );
      }
    }
    for (const roomId of roomIds) {
      const room = s.rooms.find((item) => item.id === roomId);
      if (room?.status === "suspended") {
        violations.push(
          `I7: khóa ${course.code} dùng phòng tạm ngừng ${room.code}`
        );
      }
    }
  }

  return violations;
}

/** I8 — no session or enrolment points at a record that no longer exists. */
function checkI8(s: DomainSnapshot): string[] {
  const courseIds = new Set(s.courses.map((item) => item.id));
  const roomIds = new Set(s.rooms.map((item) => item.id));
  const staffIds = new Set(s.staff.map((item) => item.id));
  const studentIds = new Set(s.students.map((item) => item.id));

  const violations: string[] = [];

  for (const session of s.sessions) {
    if (!courseIds.has(session.courseId)) {
      violations.push(`I8: buổi ${session.id} trỏ tới khóa đã bị xóa`);
    }
    if (!roomIds.has(session.roomId)) {
      violations.push(`I8: buổi ${session.id} trỏ tới phòng đã bị xóa`);
    }
    if (!staffIds.has(session.teacherId)) {
      violations.push(`I8: buổi ${session.id} trỏ tới giảng viên đã bị xóa`);
    }
  }

  for (const enrollment of s.enrollments) {
    if (!courseIds.has(enrollment.courseId)) {
      violations.push(`I8: đăng ký ${enrollment.id} trỏ tới khóa đã bị xóa`);
    }
    if (!studentIds.has(enrollment.studentId)) {
      violations.push(`I8: đăng ký ${enrollment.id} trỏ tới học viên đã bị xóa`);
    }
  }

  return violations;
}

const ALL_CHECKS = [
  checkI1,
  checkI2,
  checkI3,
  checkI4,
  checkI5,
  checkI6,
  checkI7,
  checkI8,
];

/** A small but complete dataset that satisfies I1–I8. */
function healthySnapshot(): DomainSnapshot {
  return snapshot({
    staff: [
      makeStaff({ id: "gv-1", code: "NV-01" }),
      makeStaff({ id: "gv-2", code: "NV-02", fullName: "Lê Văn C" }),
    ],
    rooms: [
      makeRoom({ id: "p-1", code: "P.201", capacity: 30 }),
      makeRoom({ id: "p-2", code: "P.202", capacity: 25 }),
    ],
    students: [
      makeStudent({ id: "hv-1", code: "HV-01" }),
      makeStudent({ id: "hv-2", code: "HV-02", fullName: "Phạm Thị D" }),
    ],
    courses: [
      makeCourse({ id: "kh-1", code: "KH-01", status: "open" }),
      makeCourse({
        id: "kh-2",
        code: "KH-02",
        name: "Giao tiếp",
        teacherId: "gv-2",
        roomId: "p-2",
        maxStudents: 15,
        status: "open",
      }),
    ],
    sessions: [
      makeSession({ id: "bh-1", courseId: "kh-1", date: "2026-09-02" }),
      makeSession({ id: "bh-2", courseId: "kh-1", date: "2026-09-09" }),
      makeSession({
        id: "bh-3",
        courseId: "kh-2",
        teacherId: "gv-2",
        roomId: "p-2",
        date: "2026-09-03",
      }),
    ],
    enrollments: [
      makeEnrollment({ id: "dk-1", courseId: "kh-1", studentId: "hv-1" }),
      makeEnrollment({ id: "dk-2", courseId: "kh-2", studentId: "hv-2" }),
    ],
  });
}

/** Applies `mutate` to a healthy snapshot so only one invariant can break. */
function broken(mutate: (s: DomainSnapshot) => DomainSnapshot): DomainSnapshot {
  return mutate(healthySnapshot());
}

describe("domain invariants I1–I8", () => {
  it("holds on a well-formed dataset", () => {
    const s = healthySnapshot();
    expect(ALL_CHECKS.flatMap((check) => check(s))).toEqual([]);
  });

  it("I1 catches an open course with no session", () => {
    const s = broken((base) => ({
      ...base,
      sessions: base.sessions.filter(
        (session) => session.courseId !== "kh-2"
      ),
    }));

    expect(checkI1(s)).toHaveLength(1);
  });

  it("I2 catches two courses booked into one room at the same hour", () => {
    const s = broken((base) => ({
      ...base,
      sessions: base.sessions.map((session) =>
        session.id === "bh-3"
          ? { ...session, date: "2026-09-02", roomId: "p-1" }
          : session
      ),
    }));

    expect(checkI2(s).length).toBeGreaterThan(0);
  });

  it("I3 catches one teacher assigned to two overlapping sessions", () => {
    const s = broken((base) => ({
      ...base,
      sessions: base.sessions.map((session) =>
        session.id === "bh-3"
          ? { ...session, date: "2026-09-02", teacherId: "gv-1" }
          : session
      ),
    }));

    expect(checkI3(s).length).toBeGreaterThan(0);
  });

  it("I4 catches a student booked into two overlapping courses", () => {
    const s = broken((base) => ({
      ...base,
      // The same student now attends both courses, whose sessions collide.
      enrollments: base.enrollments.map((enrollment: Enrollment) =>
        enrollment.id === "dk-2"
          ? { ...enrollment, studentId: "hv-1" }
          : enrollment
      ),
      sessions: base.sessions.map((session) =>
        session.id === "bh-3" ? { ...session, date: "2026-09-02" } : session
      ),
    }));

    expect(checkI4(s).length).toBeGreaterThan(0);
  });

  it("I5 catches a course over its maximum head count", () => {
    const s = broken((base) => ({
      ...base,
      courses: base.courses.map((course) =>
        course.id === "kh-1" ? { ...course, maxStudents: 0 } : course
      ),
    }));

    expect(checkI5(s)).toHaveLength(1);
  });

  it("I6 catches a course larger than a room it uses", () => {
    const s = broken((base) => ({
      ...base,
      rooms: base.rooms.map((room) =>
        room.id === "p-1" ? { ...room, capacity: 5 } : room
      ),
    }));

    expect(checkI6(s).length).toBeGreaterThan(0);
  });

  it("I7 catches an unfinished course using a suspended room", () => {
    const s = broken((base) => ({
      ...base,
      rooms: base.rooms.map((room) =>
        room.id === "p-1" ? { ...room, status: "suspended" as const } : room
      ),
    }));

    expect(checkI7(s).length).toBeGreaterThan(0);
  });

  it("I7 ignores a finished course, whose history may point at anything", () => {
    const s = broken((base) => ({
      ...base,
      courses: base.courses.map((course) =>
        course.id === "kh-1" ? { ...course, status: "completed" as const } : course
      ),
      rooms: base.rooms.map((room) =>
        room.id === "p-1" ? { ...room, status: "suspended" as const } : room
      ),
    }));

    expect(checkI7(s)).toEqual([]);
  });

  it("I8 catches a session left behind by a deleted course", () => {
    const s = broken((base) => ({
      ...base,
      courses: base.courses.filter((course) => course.id !== "kh-2"),
    }));

    expect(checkI8(s).length).toBeGreaterThan(0);
  });

  it("I8 catches an enrolment left behind by a deleted student", () => {
    const s = broken((base) => ({
      ...base,
      students: base.students.filter((student) => student.id !== "hv-2"),
    }));

    expect(checkI8(s)).toHaveLength(1);
  });
});
