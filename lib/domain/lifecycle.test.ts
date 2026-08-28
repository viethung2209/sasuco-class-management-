import { describe, expect, it } from "vitest";

import type { Course, Enrollment, Room, Session, Staff } from "@/lib/types";

import {
  COURSE_TRANSITIONS,
  evaluateCourseLifecycle,
  validateTransition,
  type LifecycleChange,
} from "./lifecycle";
import type { DomainResult } from "./result";
import { EMPTY_SNAPSHOT, type DomainSnapshot } from "./snapshot";

const META = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const TEACHER: Staff = {
  id: "gv-1",
  code: "NV-01",
  fullName: "Nguyễn Văn A",
  role: "teacher",
  email: "",
  phone: "",
  specialties: [],
  status: "active",
  note: "",
  ...META,
};

const ROOM: Room = {
  id: "p-1",
  code: "P.201",
  name: "Phòng 201",
  capacity: 30,
  location: "",
  status: "active",
  note: "",
  ...META,
};

function makeCourse(over: Partial<Course> & { id: string }): Course {
  return {
    code: "KH-01",
    name: "Excel cơ bản",
    skill: "Excel",
    teacherId: "gv-1",
    roomId: "p-1",
    minStudents: 5,
    maxStudents: 20,
    startDate: "2026-09-02",
    sessionCount: 2,
    weeklyPattern: [{ weekday: "wed", startTime: "18:00", endTime: "19:30" }],
    note: "",
    status: "draft",
    ...META,
    ...over,
  };
}

function makeSession(over: Partial<Session> & { id: string }): Session {
  return {
    courseId: "kh-1",
    date: "2026-09-02",
    startTime: "18:00",
    endTime: "19:30",
    roomId: "p-1",
    teacherId: "gv-1",
    status: "scheduled",
    note: "",
    ...META,
    ...over,
  };
}

function enrollments(count: number, courseId = "kh-1"): Enrollment[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `dk-${courseId}-${index}`,
    courseId,
    studentId: `hv-${index}`,
    enrolledAt: "2026-08-01T00:00:00.000Z",
    status: "active" as const,
    ...META,
  }));
}

function snapshot(over: Partial<DomainSnapshot>): DomainSnapshot {
  return { ...EMPTY_SNAPSHOT, staff: [TEACHER], rooms: [ROOM], ...over };
}

function firstMessage(result: DomainResult): string {
  if (result.ok) throw new Error("Expected the result to be rejected");
  return result.issues[0].message;
}

/** Applies the derived changes so the evaluation can be replayed on the result. */
function apply(s: DomainSnapshot, changes: LifecycleChange[]): DomainSnapshot {
  return {
    ...s,
    courses: s.courses.map((course) => {
      const change = changes
        .filter((item) => item.courseId === course.id)
        .at(-1);
      return change
        ? { ...course, status: change.to, cancelReason: change.cancelReason }
        : course;
    }),
  };
}

const NOW = new Date("2026-09-05T09:00:00");

describe("COURSE_TRANSITIONS", () => {
  it("keeps completed and cancelled terminal", () => {
    expect(COURSE_TRANSITIONS.completed).toEqual([]);
    expect(COURSE_TRANSITIONS.cancelled).toEqual([]);
  });
});

describe("validateTransition — allowed moves", () => {
  it("accepts draft → open when the schedule and profiles are valid", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-09" })],
    });

    expect(validateTransition(s, "kh-1", "open", NOW)).toEqual({ ok: true });
  });

  it("accepts open → running once the start date is reached and the head count is met", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open", minStudents: 3 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-02" })],
      enrollments: enrollments(3),
    });

    expect(validateTransition(s, "kh-1", "running", NOW)).toEqual({ ok: true });
  });

  it("accepts running → completed once the last session is past", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-02" })],
    });

    expect(validateTransition(s, "kh-1", "completed", NOW)).toEqual({ ok: true });
  });

  it.each(["draft", "open", "running"] as const)(
    "accepts %s → cancelled with a reason",
    (status) => {
      const s = snapshot({ courses: [makeCourse({ id: "kh-1", status })] });

      expect(
        validateTransition(s, "kh-1", "cancelled", NOW, "Không đủ học viên")
      ).toEqual({ ok: true });
    }
  );
});

describe("validateTransition — moves outside the state diagram", () => {
  it.each([
    ["completed", "open", 'Không thể chuyển khóa học từ "Đã hoàn thành" sang "Đang tuyển sinh".'],
    ["cancelled", "running", 'Không thể chuyển khóa học từ "Đã hủy" sang "Đang diễn ra".'],
    ["draft", "running", 'Không thể chuyển khóa học từ "Nháp" sang "Đang diễn ra".'],
    ["open", "completed", 'Không thể chuyển khóa học từ "Đang tuyển sinh" sang "Đã hoàn thành".'],
  ] as const)("blocks %s → %s", (from, to, message) => {
    const s = snapshot({ courses: [makeCourse({ id: "kh-1", status: from })] });

    expect(firstMessage(validateTransition(s, "kh-1", to, NOW))).toBe(message);
  });
});

describe("validateTransition — preconditions", () => {
  it("requires a cancellation reason", () => {
    const s = snapshot({ courses: [makeCourse({ id: "kh-1" })] });

    expect(firstMessage(validateTransition(s, "kh-1", "cancelled", NOW, "  "))).toBe(
      "Vui lòng nhập lý do hủy khóa học."
    );
  });

  it("requires at least one scheduled session before opening", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1" })],
      sessions: [makeSession({ id: "bh-1", status: "cancelled" })],
    });

    expect(firstMessage(validateTransition(s, "kh-1", "open", NOW))).toBe(
      "Khóa học chưa có buổi học nào, không thể mở tuyển sinh."
    );
  });

  it("rejects opening a course whose teacher is suspended", () => {
    const s = snapshot({
      staff: [{ ...TEACHER, status: "suspended" }],
      courses: [makeCourse({ id: "kh-1" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-09" })],
    });

    expect(firstMessage(validateTransition(s, "kh-1", "open", NOW))).toBe(
      'Giảng viên "Nguyễn Văn A" đang tạm ngừng, không thể phân công giảng dạy.'
    );
  });

  it("rejects opening a course whose room is suspended", () => {
    const s = snapshot({
      rooms: [{ ...ROOM, status: "suspended" }],
      courses: [makeCourse({ id: "kh-1" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-09" })],
    });

    expect(firstMessage(validateTransition(s, "kh-1", "open", NOW))).toBe(
      'Phòng "P.201" đang tạm ngừng, không thể xếp lịch.'
    );
  });

  it("rejects opening a course whose sessions clash with another course", () => {
    const s = snapshot({
      courses: [
        makeCourse({ id: "kh-1" }),
        makeCourse({
          id: "kh-2",
          code: "KH-02",
          name: "Giao tiếp",
          status: "running",
        }),
      ],
      sessions: [
        makeSession({ id: "bh-1", date: "2026-09-09" }),
        makeSession({ id: "bh-2", courseId: "kh-2", date: "2026-09-09" }),
      ],
    });

    const message = firstMessage(validateTransition(s, "kh-1", "open", NOW));
    expect(message).toContain(
      'Trùng lịch giảng viên: Nguyễn Văn A đã dạy khóa "KH-02 — Giao tiếp" tại phòng P.201'
    );
    expect(message).toContain("09/09/2026, 18:00–19:30.");
  });

  it("rejects starting before the first session date", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open", minStudents: 1 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-09" })],
      enrollments: enrollments(3),
    });

    expect(firstMessage(validateTransition(s, "kh-1", "running", NOW))).toBe(
      'Chưa tới ngày khai giảng 09/09/2026, không thể chuyển sang "Đang diễn ra".'
    );
  });

  it("rejects starting an under-enrolled course", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open", minStudents: 8 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-02" })],
      enrollments: enrollments(3),
    });

    expect(firstMessage(validateTransition(s, "kh-1", "running", NOW))).toBe(
      'Khóa học "KH-01" chỉ có 3/8 học viên đăng ký, chưa đạt sĩ số tối thiểu.'
    );
  });

  it("rejects completing a course that still has a session ahead", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
      sessions: [
        makeSession({ id: "bh-1", date: "2026-09-02" }),
        makeSession({ id: "bh-2", date: "2026-09-09" }),
      ],
    });

    expect(firstMessage(validateTransition(s, "kh-1", "completed", NOW))).toBe(
      'Khóa học "KH-01" còn buổi học chưa diễn ra ngày 09/09/2026, không thể hoàn thành.'
    );
  });

  it("reports an unknown course", () => {
    expect(firstMessage(validateTransition(snapshot({}), "kh-x", "open", NOW))).toBe(
      "Không tìm thấy khóa học."
    );
  });
});

describe("evaluateCourseLifecycle", () => {
  const startDay = new Date("2026-09-02T08:00:00");

  it("starts an open course that reached its first session with enough students", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open", minStudents: 3 })],
      sessions: [
        makeSession({ id: "bh-1", date: "2026-09-02" }),
        makeSession({ id: "bh-2", date: "2026-09-09" }),
      ],
      enrollments: enrollments(3),
    });

    expect(evaluateCourseLifecycle(s, startDay)).toEqual([
      { courseId: "kh-1", from: "open", to: "running" },
    ]);
  });

  it("cancels an under-enrolled course with the documented reason", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open", minStudents: 8 })],
      sessions: [
        makeSession({ id: "bh-1", date: "2026-09-02" }),
        makeSession({ id: "bh-2", date: "2026-09-09" }),
      ],
      enrollments: enrollments(3),
    });

    expect(evaluateCourseLifecycle(s, startDay)).toEqual([
      {
        courseId: "kh-1",
        from: "open",
        to: "cancelled",
        cancelReason:
          "Tự động hủy ngày 02/09/2026: chỉ có 3/8 học viên đăng ký, không đạt sĩ số tối thiểu.",
      },
    ]);
  });

  it("completes a running course once its last session is past", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-02" })],
    });

    expect(evaluateCourseLifecycle(s, NOW)).toEqual([
      { courseId: "kh-1", from: "running", to: "completed" },
    ]);
  });

  it("returns nothing while the first session is still ahead", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open", minStudents: 8 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-09" })],
    });

    expect(evaluateCourseLifecycle(s, NOW)).toEqual([]);
  });

  it("walks open → running → completed in one pass for a fully past schedule", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open", minStudents: 3 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-02" })],
      enrollments: enrollments(3),
    });

    expect(evaluateCourseLifecycle(s, NOW)).toEqual([
      { courseId: "kh-1", from: "open", to: "running" },
      { courseId: "kh-1", from: "running", to: "completed" },
    ]);
  });

  it.each([
    ["đủ sĩ số", 3],
    ["thiếu sĩ số", 8],
  ])("is idempotent once the changes are applied (%s)", (_label, minStudents) => {
    const s = snapshot({
      courses: [
        makeCourse({ id: "kh-1", status: "open", minStudents }),
        makeCourse({ id: "kh-2", code: "KH-02", status: "running" }),
      ],
      sessions: [
        makeSession({ id: "bh-1", date: "2026-09-02" }),
        makeSession({ id: "bh-2", courseId: "kh-2", date: "2026-08-26" }),
      ],
      enrollments: enrollments(3),
    });

    const applied = apply(s, evaluateCourseLifecycle(s, NOW));

    expect(evaluateCourseLifecycle(applied, NOW)).toEqual([]);
  });
});
