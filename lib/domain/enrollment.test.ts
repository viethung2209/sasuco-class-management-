import { describe, expect, it } from "vitest";

import type { Course, Enrollment, Session, Student } from "@/lib/types";

import { validateEnrollment, validateUnenrollment } from "./enrollment";
import type { DomainResult } from "./result";
import { EMPTY_SNAPSHOT, type DomainSnapshot } from "./snapshot";

const META = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const NOW = new Date("2026-09-05T09:00:00");

const STUDENT: Student = {
  id: "hv-1",
  code: "HV-01",
  fullName: "Trần Thị B",
  dateOfBirth: "",
  email: "",
  phone: "",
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
    startDate: "2026-09-09",
    sessionCount: 2,
    weeklyPattern: [{ weekday: "wed", startTime: "18:00", endTime: "19:30" }],
    note: "",
    status: "open",
    ...META,
    ...over,
  };
}

function makeSession(over: Partial<Session> & { id: string }): Session {
  return {
    courseId: "kh-1",
    date: "2026-09-09",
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

function makeEnrollment(over: Partial<Enrollment> & { id: string }): Enrollment {
  return {
    courseId: "kh-1",
    studentId: "hv-1",
    enrolledAt: "2026-08-01T00:00:00.000Z",
    status: "active",
    ...META,
    ...over,
  };
}

function snapshot(over: Partial<DomainSnapshot>): DomainSnapshot {
  return {
    ...EMPTY_SNAPSHOT,
    students: [STUDENT],
    courses: [makeCourse({ id: "kh-1" })],
    ...over,
  };
}

function firstMessage(result: DomainResult): string {
  if (result.ok) throw new Error("Expected the result to be rejected");
  return result.issues[0].message;
}

describe("validateEnrollment", () => {
  it("accepts a free seat in an open course", () => {
    expect(validateEnrollment(snapshot({}), "kh-1", "hv-1", NOW)).toEqual({
      ok: true,
    });
  });

  it("rejects a course that is not open", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
    });

    expect(firstMessage(validateEnrollment(s, "kh-1", "hv-1", NOW))).toBe(
      'Khóa học "KH-01" đang ở trạng thái "Đang diễn ra", không nhận đăng ký.'
    );
  });

  it("rejects a suspended student", () => {
    const s = snapshot({ students: [{ ...STUDENT, status: "suspended" }] });

    expect(firstMessage(validateEnrollment(s, "kh-1", "hv-1", NOW))).toBe(
      'Học viên "Trần Thị B" đang tạm ngừng, không thể đăng ký khóa học.'
    );
  });

  it("rejects a student who is already enrolled", () => {
    const s = snapshot({ enrollments: [makeEnrollment({ id: "dk-1" })] });

    expect(firstMessage(validateEnrollment(s, "kh-1", "hv-1", NOW))).toBe(
      'Học viên "Trần Thị B" đã đăng ký khóa học này.'
    );
  });

  it("rejects a course that reached its maximum head count", () => {
    const s = snapshot({
      enrollments: Array.from({ length: 20 }, (_, index) =>
        makeEnrollment({ id: `dk-${index}`, studentId: `hv-other-${index}` })
      ),
    });

    expect(firstMessage(validateEnrollment(s, "kh-1", "hv-1", NOW))).toBe(
      'Khóa học "KH-01" đã đủ 20/20 học viên.'
    );
  });

  it("rejects a student whose personal schedule clashes with the course", () => {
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
        makeSession({ id: "bh-1" }),
        makeSession({
          id: "bh-2",
          courseId: "kh-2",
          roomId: "p-2",
          startTime: "18:30",
          endTime: "20:00",
        }),
      ],
      enrollments: [makeEnrollment({ id: "dk-1", courseId: "kh-2" })],
    });

    const message = firstMessage(validateEnrollment(s, "kh-1", "hv-1", NOW));
    expect(message).toContain(
      'Trùng lịch học viên: Trần Thị B đã có buổi học của khóa "KH-02 — Giao tiếp"'
    );
    expect(message).toContain("09/09/2026, 18:30–20:00.");
  });

  it("stops at the first reason: a closed course hides the duplicate", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "completed" })],
      enrollments: [makeEnrollment({ id: "dk-1" })],
    });

    const result = validateEnrollment(s, "kh-1", "hv-1", NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0].message).toBe(
        'Khóa học "KH-01" đang ở trạng thái "Đã hoàn thành", không nhận đăng ký.'
      );
    }
  });

  it("reports unknown records", () => {
    const s = snapshot({});

    expect(firstMessage(validateEnrollment(s, "kh-x", "hv-1", NOW))).toBe(
      "Không tìm thấy khóa học."
    );
    expect(firstMessage(validateEnrollment(s, "kh-1", "hv-x", NOW))).toBe(
      "Không tìm thấy học viên."
    );
  });
});

describe("validateUnenrollment", () => {
  it.each(["open", "running"] as const)(
    "allows leaving a %s course",
    (status) => {
      const s = snapshot({
        courses: [makeCourse({ id: "kh-1", status })],
        enrollments: [makeEnrollment({ id: "dk-1" })],
      });

      expect(validateUnenrollment(s, "dk-1")).toEqual({ ok: true });
    }
  );

  it("rejects leaving a completed course", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "completed" })],
      enrollments: [makeEnrollment({ id: "dk-1" })],
    });

    expect(firstMessage(validateUnenrollment(s, "dk-1"))).toBe(
      'Khóa học "KH-01" đã hoàn thành, không thể hủy đăng ký.'
    );
  });

  it("rejects an enrolment that was already cancelled", () => {
    const s = snapshot({
      enrollments: [makeEnrollment({ id: "dk-1", status: "cancelled" })],
    });

    expect(firstMessage(validateUnenrollment(s, "dk-1"))).toBe(
      "Đăng ký này đã được hủy."
    );
  });

  it("reports an unknown enrolment", () => {
    expect(firstMessage(validateUnenrollment(snapshot({}), "dk-x"))).toBe(
      "Không tìm thấy đăng ký."
    );
  });
});
