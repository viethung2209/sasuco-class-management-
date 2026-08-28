import { describe, expect, it } from "vitest";

import type { Course, Enrollment, Room, Session, Staff } from "@/lib/types";

import { buildAlerts } from "./alerts";
import { EMPTY_SNAPSHOT, type DomainSnapshot } from "./snapshot";

const META = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const NOW = new Date("2026-09-05T09:00:00");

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
    startDate: "2026-09-12",
    sessionCount: 2,
    weeklyPattern: [{ weekday: "sat", startTime: "18:00", endTime: "19:30" }],
    note: "",
    status: "open",
    ...META,
    ...over,
  };
}

function makeSession(over: Partial<Session> & { id: string }): Session {
  return {
    courseId: "kh-1",
    date: "2026-09-12",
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

describe("buildAlerts — nguy cơ hủy khóa", () => {
  it("warns about an under-enrolled course starting within seven days", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", minStudents: 8 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-12" })],
      enrollments: enrollments(3),
    });

    expect(buildAlerts(s, NOW)).toEqual([
      {
        id: "course-cancel-risk:kh-1",
        level: "danger",
        title: "Nguy cơ hủy khóa",
        detail:
          'Khóa học "KH-01 — Excel cơ bản" khai giảng ngày 12/09/2026 nhưng mới có 3/8 học viên đăng ký.',
        href: "/courses/kh-1",
      },
    ]);
  });

  it("stays silent one day beyond the seven-day boundary", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", minStudents: 8 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-13" })],
      enrollments: enrollments(3),
    });

    expect(buildAlerts(s, NOW)).toEqual([]);
  });

  it("stays silent once the head count is reached", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", minStudents: 3 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-12" })],
      enrollments: enrollments(3),
    });

    expect(buildAlerts(s, NOW)).toEqual([]);
  });
});

describe("buildAlerts — dùng hồ sơ tạm ngừng", () => {
  it("reports a suspended teacher still holding sessions", () => {
    const s = snapshot({
      staff: [{ ...TEACHER, status: "suspended" }],
      courses: [makeCourse({ id: "kh-1", minStudents: 1 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-12" })],
      enrollments: enrollments(1),
    });

    expect(buildAlerts(s, NOW)).toEqual([
      {
        id: "suspended-teacher:kh-1:gv-1",
        level: "danger",
        title: "Dùng hồ sơ tạm ngừng",
        detail:
          'Khóa học "KH-01 — Excel cơ bản" còn buổi học xếp cho giảng viên "Nguyễn Văn A" đang tạm ngừng.',
        href: "/staff",
      },
    ]);
  });

  it("reports a suspended room once per course", () => {
    const s = snapshot({
      rooms: [{ ...ROOM, status: "suspended" }],
      courses: [makeCourse({ id: "kh-1", minStudents: 1 })],
      sessions: [
        makeSession({ id: "bh-1", date: "2026-09-12" }),
        makeSession({ id: "bh-2", date: "2026-09-19" }),
      ],
      enrollments: enrollments(1),
    });

    expect(buildAlerts(s, NOW)).toEqual([
      {
        id: "suspended-room:kh-1:p-1",
        level: "danger",
        title: "Dùng hồ sơ tạm ngừng",
        detail:
          'Khóa học "KH-01 — Excel cơ bản" còn buổi học xếp tại phòng "P.201" đang tạm ngừng.',
        href: "/rooms",
      },
    ]);
  });

  it("ignores suspended profiles on a finished course", () => {
    const s = snapshot({
      rooms: [{ ...ROOM, status: "suspended" }],
      courses: [makeCourse({ id: "kh-1", status: "completed" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-12" })],
    });

    expect(buildAlerts(s, NOW)).toEqual([]);
  });
});

describe("buildAlerts — chưa có lịch", () => {
  it("flags an open course without a scheduled session", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1" })],
      sessions: [makeSession({ id: "bh-1", status: "cancelled" })],
    });

    expect(buildAlerts(s, NOW)).toEqual([
      {
        id: "course-no-session:kh-1",
        level: "warning",
        title: "Chưa có lịch",
        detail:
          'Khóa học "KH-01 — Excel cơ bản" chưa có buổi học nào được xếp lịch.',
        href: "/courses/kh-1",
      },
    ]);
  });
});

describe("buildAlerts — sắp đầy chỗ", () => {
  it("flags a course that reached ninety percent of its capacity", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", minStudents: 5, maxStudents: 20 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-19" })],
      enrollments: enrollments(18),
    });

    expect(buildAlerts(s, NOW)).toEqual([
      {
        id: "course-almost-full:kh-1",
        level: "warning",
        title: "Sắp đầy chỗ",
        detail:
          'Khóa học "KH-01 — Excel cơ bản" đã có 18/20 học viên đăng ký.',
        href: "/courses/kh-1",
      },
    ]);
  });

  it("stays silent one seat below the ninety percent boundary", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", minStudents: 5, maxStudents: 20 })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-19" })],
      enrollments: enrollments(17),
    });

    expect(buildAlerts(s, NOW)).toEqual([]);
  });
});

describe("buildAlerts — buổi học sắp diễn ra", () => {
  it("announces a session inside the next 48 hours", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-06" })],
    });

    expect(buildAlerts(s, NOW)).toEqual([
      {
        id: "session-upcoming:bh-1",
        level: "info",
        title: "Buổi học sắp diễn ra",
        detail:
          'Khóa học "KH-01 — Excel cơ bản" có buổi học Chủ nhật ngày 06/09/2026, 18:00–19:30.',
        href: "/courses/kh-1",
      },
    ]);
  });

  it("ignores a session further than 48 hours away", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-08" })],
    });

    expect(buildAlerts(s, NOW)).toEqual([]);
  });
});

describe("buildAlerts — ordering and identity", () => {
  const s = snapshot({
    courses: [
      makeCourse({ id: "kh-1", minStudents: 8 }),
      makeCourse({ id: "kh-2", code: "KH-02", name: "Giao tiếp" }),
      makeCourse({ id: "kh-3", code: "KH-03", name: "Word", status: "running" }),
    ],
    sessions: [
      makeSession({ id: "bh-1", date: "2026-09-12" }),
      makeSession({ id: "bh-3", courseId: "kh-3", date: "2026-09-06" }),
    ],
    enrollments: enrollments(3),
  });

  it("sorts danger before warning before info", () => {
    expect(buildAlerts(s, NOW).map((alert) => alert.level)).toEqual([
      "danger",
      "warning",
      "info",
    ]);
  });

  it("produces the same ids on every call", () => {
    expect(buildAlerts(s, NOW).map((alert) => alert.id)).toEqual(
      buildAlerts(s, NOW).map((alert) => alert.id)
    );
    expect(buildAlerts(s, NOW).map((alert) => alert.id)).toEqual([
      "course-cancel-risk:kh-1",
      "course-no-session:kh-2",
      "session-upcoming:bh-3",
    ]);
  });
});
