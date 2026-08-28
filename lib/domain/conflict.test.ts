import { describe, expect, it } from "vitest";

import {
  conflictsToResult,
  detectConflicts,
  detectStudentScheduleConflicts,
  formatConflictLines,
  type Conflict,
} from "@/lib/domain/conflict";
import type { SessionDraft } from "@/lib/domain/schedule";
import { EMPTY_SNAPSHOT, type DomainSnapshot } from "@/lib/domain/snapshot";
import type {
  Course,
  Enrollment,
  Room,
  Session,
  Staff,
  Student,
} from "@/lib/types";

const META = {
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
};

function staff(id: string, fullName: string): Staff {
  return {
    ...META,
    id,
    code: id.toUpperCase(),
    fullName,
    role: "teacher",
    email: "",
    phone: "",
    specialties: [],
    status: "active",
    note: "",
  };
}

function room(id: string, code: string): Room {
  return {
    ...META,
    id,
    code,
    name: `Phòng ${code}`,
    capacity: 20,
    location: "",
    status: "active",
    note: "",
  };
}

function student(id: string, fullName: string): Student {
  return {
    ...META,
    id,
    code: id.toUpperCase(),
    fullName,
    dateOfBirth: "",
    email: "",
    phone: "",
    status: "active",
    note: "",
  };
}

function course(id: string, code: string, name: string): Course {
  return {
    ...META,
    id,
    code,
    name,
    skill: "Kỹ năng mềm",
    teacherId: "t1",
    roomId: "r1",
    minStudents: 5,
    maxStudents: 20,
    startDate: "2026-09-01",
    sessionCount: 5,
    weeklyPattern: [{ weekday: "wed", startTime: "18:00", endTime: "19:30" }],
    note: "",
    status: "open",
  };
}

function enrollment(id: string, courseId: string, studentId: string): Enrollment {
  return {
    ...META,
    id,
    courseId,
    studentId,
    enrolledAt: "2026-08-10T00:00:00.000Z",
    status: "active",
  };
}

function draft(overrides: Partial<SessionDraft> = {}): SessionDraft {
  return {
    courseId: "c1",
    date: "2026-09-02",
    startTime: "10:00",
    endTime: "11:00",
    roomId: "r1",
    teacherId: "t1",
    status: "scheduled",
    note: "",
    ...overrides,
  };
}

function session(id: string, overrides: Partial<SessionDraft> = {}): Session {
  return { ...META, id, ...draft(overrides) };
}

function snapshotWith(overrides: Partial<DomainSnapshot> = {}): DomainSnapshot {
  return {
    ...EMPTY_SNAPSHOT,
    staff: [staff("t1", "Nguyễn Văn A"), staff("t2", "Lê Văn C")],
    rooms: [room("r1", "P.201"), room("r2", "P.305")],
    students: [student("s1", "Trần Thị B")],
    courses: [
      course("c1", "KH-01", "Excel cơ bản"),
      course("c2", "KH-04", "Giao tiếp"),
    ],
    ...overrides,
  };
}

describe("detectConflicts — overlap boundaries", () => {
  it("treats touching intervals as free", () => {
    const conflicts = detectConflicts({
      snapshot: snapshotWith({
        sessions: [
          session("x1", {
            courseId: "c2",
            startTime: "11:00",
            endTime: "12:00",
          }),
        ],
      }),
      candidates: [draft({ startTime: "10:00", endTime: "11:00" })],
    });

    expect(conflicts).toEqual([]);
  });

  it("flags a one-minute overlap", () => {
    const conflicts = detectConflicts({
      snapshot: snapshotWith({
        sessions: [
          session("x1", {
            courseId: "c2",
            startTime: "10:59",
            endTime: "11:30",
          }),
        ],
      }),
      candidates: [draft({ startTime: "10:00", endTime: "11:00" })],
    });

    expect(conflicts.map((c) => c.kind)).toEqual(["teacher", "room"]);
    expect(conflicts[0].sessionId).toBe("x1");
  });

  it("ignores the same teacher on a different day", () => {
    const conflicts = detectConflicts({
      snapshot: snapshotWith({
        sessions: [session("x1", { courseId: "c2", date: "2026-09-03" })],
      }),
      candidates: [draft()],
    });

    expect(conflicts).toEqual([]);
  });
});

describe("detectConflicts — exclusions", () => {
  it("drops cancelled sessions from both sides", () => {
    const cancelledExisting = detectConflicts({
      snapshot: snapshotWith({
        sessions: [session("x1", { courseId: "c2", status: "cancelled" })],
      }),
      candidates: [draft()],
    });
    expect(cancelledExisting).toEqual([]);

    const cancelledCandidate = detectConflicts({
      snapshot: snapshotWith({
        sessions: [session("x1", { courseId: "c2" })],
      }),
      candidates: [draft({ status: "cancelled" })],
    });
    expect(cancelledCandidate).toEqual([]);
  });

  it("excludes the record being edited", () => {
    const snapshot = snapshotWith({
      sessions: [session("x1", { courseId: "c1" })],
    });

    expect(
      detectConflicts({ snapshot, candidates: [draft()] }).length
    ).toBeGreaterThan(0);
    expect(
      detectConflicts({
        snapshot,
        candidates: [draft()],
        excludeSessionIds: ["x1"],
      })
    ).toEqual([]);
  });

  it("excludes whole courses being regenerated", () => {
    const snapshot = snapshotWith({
      sessions: [session("x1", { courseId: "c1" })],
    });

    expect(
      detectConflicts({
        snapshot,
        candidates: [draft()],
        excludeCourseIds: ["c1"],
      })
    ).toEqual([]);
  });
});

describe("detectConflicts — candidates against each other", () => {
  it("catches a course double-booking itself", () => {
    const conflicts = detectConflicts({
      snapshot: snapshotWith(),
      candidates: [
        draft({ startTime: "10:00", endTime: "11:00" }),
        draft({ startTime: "10:30", endTime: "11:30" }),
      ],
    });

    expect(conflicts.map((c) => c.kind)).toEqual(["teacher", "room"]);
    expect(conflicts[0].sessionId).toBeUndefined();
  });

  it("leaves non-overlapping candidates alone", () => {
    const conflicts = detectConflicts({
      snapshot: snapshotWith(),
      candidates: [
        draft({ startTime: "10:00", endTime: "11:00" }),
        draft({ startTime: "11:00", endTime: "12:00" }),
      ],
    });

    expect(conflicts).toEqual([]);
  });
});

describe("detectConflicts — student clashes across courses", () => {
  it("reports a student enrolled in both courses", () => {
    const conflicts = detectConflicts({
      snapshot: snapshotWith({
        sessions: [
          session("x1", {
            courseId: "c2",
            teacherId: "t2",
            roomId: "r2",
            startTime: "10:30",
            endTime: "11:30",
          }),
        ],
        enrollments: [
          enrollment("e1", "c1", "s1"),
          enrollment("e2", "c2", "s1"),
        ],
      }),
      candidates: [draft()],
    });

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({
      kind: "student",
      subjectId: "s1",
      courseId: "c2",
      sessionId: "x1",
    });
  });

  it("ignores a cancelled enrollment", () => {
    const conflicts = detectConflicts({
      snapshot: snapshotWith({
        sessions: [
          session("x1", {
            courseId: "c2",
            teacherId: "t2",
            roomId: "r2",
            startTime: "10:30",
            endTime: "11:30",
          }),
        ],
        enrollments: [
          enrollment("e1", "c1", "s1"),
          { ...enrollment("e2", "c2", "s1"), status: "cancelled" as const },
        ],
      }),
      candidates: [draft()],
    });

    expect(conflicts).toEqual([]);
  });
});

describe("conflict messages", () => {
  const snapshot = snapshotWith({
    sessions: [
      session("x1", {
        courseId: "c2",
        teacherId: "t1",
        roomId: "r2",
        date: "2026-09-02",
        startTime: "18:00",
        endTime: "19:30",
      }),
    ],
    enrollments: [enrollment("e1", "c1", "s1"), enrollment("e2", "c2", "s1")],
  });

  const conflicts = detectConflicts({
    snapshot,
    candidates: [
      draft({ roomId: "r2", startTime: "18:00", endTime: "19:30" }),
    ],
  });

  it("matches the teacher template from business-rules §3.4", () => {
    const teacher = conflicts.find((c) => c.kind === "teacher");
    expect(teacher?.message).toBe(
      'Trùng lịch giảng viên: Nguyễn Văn A đã dạy khóa "KH-04 — Giao tiếp" tại phòng P.305, Thứ 4 ngày 02/09/2026, 18:00–19:30.'
    );
  });

  it("matches the room template", () => {
    const roomConflict = conflicts.find((c) => c.kind === "room");
    expect(roomConflict?.message).toBe(
      'Trùng lịch phòng học: Phòng P.305 đã được khóa "KH-04 — Giao tiếp" sử dụng Thứ 4 ngày 02/09/2026, 18:00–19:30.'
    );
  });

  it("matches the student template", () => {
    const studentConflict = conflicts.find((c) => c.kind === "student");
    expect(studentConflict?.message).toBe(
      'Trùng lịch học viên: Trần Thị B đã có buổi học của khóa "KH-04 — Giao tiếp" tại phòng P.305, Thứ 4 ngày 02/09/2026, 18:00–19:30.'
    );
  });
});

describe("detectStudentScheduleConflicts", () => {
  const now = new Date("2026-09-01T08:00:00");

  const snapshot = snapshotWith({
    sessions: [
      // The course being joined.
      session("a1", { courseId: "c1", date: "2026-09-02" }),
      // Already on the student's calendar, overlapping.
      session("b1", {
        courseId: "c2",
        teacherId: "t2",
        roomId: "r2",
        date: "2026-09-02",
        startTime: "10:30",
        endTime: "11:30",
      }),
      // Same clash but in the past, so it must be ignored.
      session("b0", {
        courseId: "c2",
        teacherId: "t2",
        roomId: "r2",
        date: "2026-08-05",
        startTime: "10:30",
        endTime: "11:30",
      }),
    ],
    enrollments: [enrollment("e2", "c2", "s1")],
  });

  it("reports the overlap with the student's other active course", () => {
    const conflicts = detectStudentScheduleConflicts({
      snapshot,
      studentId: "s1",
      courseId: "c1",
      now,
    });

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({
      kind: "student",
      subjectId: "s1",
      sessionId: "b1",
      date: "2026-09-02",
    });
  });

  it("returns nothing for a student with no other active course", () => {
    expect(
      detectStudentScheduleConflicts({
        snapshot: { ...snapshot, enrollments: [] },
        studentId: "s1",
        courseId: "c1",
        now,
      })
    ).toEqual([]);
  });
});

describe("formatConflictLines / conflictsToResult", () => {
  function fakeConflict(index: number): Conflict {
    return {
      kind: "room",
      message: `Xung đột số ${index}.`,
      courseId: "c2",
      date: "2026-09-02",
      startTime: "18:00",
      endTime: "19:30",
      subjectId: "r1",
    };
  }

  it("shows five lines plus a remainder summary", () => {
    const lines = formatConflictLines(
      Array.from({ length: 7 }, (_, i) => fakeConflict(i + 1))
    );

    expect(lines).toEqual([
      "Xung đột số 1.",
      "Xung đột số 2.",
      "Xung đột số 3.",
      "Xung đột số 4.",
      "Xung đột số 5.",
      "và 2 xung đột khác.",
    ]);
  });

  it("omits the summary at five or fewer", () => {
    const lines = formatConflictLines(
      Array.from({ length: 5 }, (_, i) => fakeConflict(i + 1))
    );

    expect(lines).toHaveLength(5);
    expect(lines.some((line) => line.startsWith("và "))).toBe(false);
  });

  it("maps an empty list to OK and a non-empty one to issues", () => {
    expect(conflictsToResult([])).toEqual({ ok: true });

    const result = conflictsToResult([fakeConflict(1), fakeConflict(2)]);
    expect(result).toEqual({
      ok: false,
      issues: [
        { code: "conflict", message: "Xung đột số 1." },
        { code: "conflict", message: "Xung đột số 2." },
      ],
    });
  });
});
