import { describe, expect, it } from "vitest";

import type {
  Course,
  Enrollment,
  Room,
  Session,
  Staff,
  Student,
} from "@/lib/types";

import {
  canChangeRoomCapacity,
  canChangeStaffRole,
  canDeleteCourse,
  canDeleteRoom,
  canDeleteSession,
  canDeleteStaff,
  canDeleteStudent,
  checkAssignable,
  checkRoomCapacity,
  checkUniqueCode,
} from "./constraints";
import type { DomainResult } from "./result";
import { EMPTY_SNAPSHOT, type DomainSnapshot } from "./snapshot";

const META = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function makeStaff(over: Partial<Staff> & { id: string }): Staff {
  return {
    code: "NV-01",
    fullName: "Nguyễn Văn A",
    role: "teacher",
    email: "",
    phone: "",
    specialties: [],
    status: "active",
    note: "",
    ...META,
    ...over,
  };
}

function makeRoom(over: Partial<Room> & { id: string }): Room {
  return {
    code: "P.201",
    name: "Phòng 201",
    capacity: 30,
    location: "",
    status: "active",
    note: "",
    ...META,
    ...over,
  };
}

function makeStudent(over: Partial<Student> & { id: string }): Student {
  return {
    code: "HV-01",
    fullName: "Trần Thị B",
    dateOfBirth: "",
    email: "",
    phone: "",
    status: "active",
    note: "",
    ...META,
    ...over,
  };
}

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
    sessionCount: 10,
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
  return { ...EMPTY_SNAPSHOT, ...over };
}

function firstMessage(result: DomainResult): string {
  if (result.ok) throw new Error("Expected the result to be rejected");
  return result.issues[0].message;
}

const TEACHER = makeStaff({ id: "gv-1" });
const ROOM = makeRoom({ id: "p-1" });
const STUDENT = makeStudent({ id: "hv-1" });

describe("canDeleteStaff", () => {
  it("blocks a teacher who still owns an unfinished course", () => {
    const s = snapshot({
      staff: [TEACHER],
      courses: [makeCourse({ id: "kh-1", status: "running" })],
    });

    expect(firstMessage(canDeleteStaff(s, "gv-1"))).toBe(
      'Không thể xóa nhân sự "Nguyễn Văn A" vì đang phụ trách 1 khóa học chưa kết thúc: KH-01 (Excel cơ bản).'
    );
  });

  it("blocks a substitute who only appears on a scheduled session", () => {
    const s = snapshot({
      staff: [TEACHER, makeStaff({ id: "gv-2", fullName: "Lê Văn C" })],
      courses: [makeCourse({ id: "kh-1", status: "open" })],
      sessions: [makeSession({ id: "bh-1", teacherId: "gv-2" })],
    });

    expect(firstMessage(canDeleteStaff(s, "gv-2"))).toBe(
      'Không thể xóa nhân sự "Lê Văn C" vì đang phụ trách 1 khóa học chưa kết thúc: KH-01 (Excel cơ bản).'
    );
  });

  it("lists every blocking course with its count", () => {
    const s = snapshot({
      staff: [TEACHER],
      courses: [
        makeCourse({ id: "kh-1", status: "running" }),
        makeCourse({
          id: "kh-4",
          code: "KH-04",
          name: "Giao tiếp",
          status: "open",
        }),
      ],
    });

    expect(firstMessage(canDeleteStaff(s, "gv-1"))).toBe(
      'Không thể xóa nhân sự "Nguyễn Văn A" vì đang phụ trách 2 khóa học chưa kết thúc: KH-01 (Excel cơ bản), KH-04 (Giao tiếp).'
    );
  });

  it("allows deleting a teacher whose courses are all finished", () => {
    const s = snapshot({
      staff: [TEACHER],
      courses: [
        makeCourse({ id: "kh-1", status: "completed" }),
        makeCourse({ id: "kh-2", code: "KH-02", status: "cancelled" }),
      ],
    });

    expect(canDeleteStaff(s, "gv-1")).toEqual({ ok: true });
  });
});

describe("canDeleteRoom", () => {
  it("blocks a room booked by scheduled sessions", () => {
    const s = snapshot({
      rooms: [ROOM],
      courses: [makeCourse({ id: "kh-1", status: "running" })],
      sessions: [
        makeSession({ id: "bh-1" }),
        makeSession({ id: "bh-2", date: "2026-09-09" }),
      ],
    });

    expect(firstMessage(canDeleteRoom(s, "p-1"))).toBe(
      'Không thể xóa phòng "P.201" vì đang được xếp lịch cho 2 buổi học của 1 khóa: KH-01.'
    );
  });

  it("ignores cancelled sessions and finished courses", () => {
    const s = snapshot({
      rooms: [ROOM],
      courses: [makeCourse({ id: "kh-1", status: "completed" })],
      sessions: [makeSession({ id: "bh-1", status: "cancelled" })],
    });

    expect(canDeleteRoom(s, "p-1")).toEqual({ ok: true });
  });
});

describe("canDeleteStudent", () => {
  it("blocks a student enrolled in an unfinished course", () => {
    const s = snapshot({
      students: [STUDENT],
      courses: [makeCourse({ id: "kh-1", status: "open" })],
      enrollments: [makeEnrollment({ id: "dk-1" })],
    });

    expect(firstMessage(canDeleteStudent(s, "hv-1"))).toBe(
      'Không thể xóa học viên "Trần Thị B" vì đang đăng ký 1 khóa học chưa kết thúc: KH-01 (Excel cơ bản).'
    );
  });

  it("allows deleting when the enrolment was cancelled", () => {
    const s = snapshot({
      students: [STUDENT],
      courses: [makeCourse({ id: "kh-1", status: "open" })],
      enrollments: [makeEnrollment({ id: "dk-1", status: "cancelled" })],
    });

    expect(canDeleteStudent(s, "hv-1")).toEqual({ ok: true });
  });
});

describe("canDeleteCourse", () => {
  it("blocks a running course", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
    });

    expect(firstMessage(canDeleteCourse(s, "kh-1"))).toBe(
      'Không thể xóa khóa học "KH-01 — Excel cơ bản" vì đang diễn ra.'
    );
  });

  it("blocks an open course that already has enrolments", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open" })],
      enrollments: Array.from({ length: 8 }, (_, index) =>
        makeEnrollment({ id: `dk-${index}`, studentId: `hv-${index}` })
      ),
    });

    expect(firstMessage(canDeleteCourse(s, "kh-1"))).toBe(
      'Không thể xóa khóa học "KH-01 — Excel cơ bản" vì đã có 8 học viên đăng ký. Hãy hủy khóa học thay vì xóa.'
    );
  });

  it("allows deleting a draft course and an empty open course", () => {
    const draft = snapshot({ courses: [makeCourse({ id: "kh-1" })] });
    const open = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open" })],
      enrollments: [makeEnrollment({ id: "dk-1", status: "cancelled" })],
    });

    expect(canDeleteCourse(draft, "kh-1")).toEqual({ ok: true });
    expect(canDeleteCourse(open, "kh-1")).toEqual({ ok: true });
  });
});

describe("canDeleteSession", () => {
  const now = new Date("2026-09-05T10:00:00");

  it("blocks a past session of a running course", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-02" })],
    });

    expect(firstMessage(canDeleteSession(s, "bh-1", now))).toBe(
      "Không thể xóa buổi học đã diễn ra ngày 02/09/2026."
    );
  });

  it("allows deleting a future session of a running course", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "running" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-09" })],
    });

    expect(canDeleteSession(s, "bh-1", now)).toEqual({ ok: true });
  });

  it("allows deleting a past session of a course that is not running", () => {
    const s = snapshot({
      courses: [makeCourse({ id: "kh-1", status: "open" })],
      sessions: [makeSession({ id: "bh-1", date: "2026-09-02" })],
    });

    expect(canDeleteSession(s, "bh-1", now)).toEqual({ ok: true });
  });
});

describe("checkAssignable", () => {
  it("rejects a suspended teacher", () => {
    const s = snapshot({
      staff: [makeStaff({ id: "gv-1", status: "suspended" })],
    });

    expect(firstMessage(checkAssignable(s, { teacherId: "gv-1" }))).toBe(
      'Giảng viên "Nguyễn Văn A" đang tạm ngừng, không thể phân công giảng dạy.'
    );
  });

  it("rejects staff whose role is not teacher", () => {
    const s = snapshot({
      staff: [makeStaff({ id: "nv-1", role: "staff", fullName: "Phạm Thị D" })],
    });

    expect(firstMessage(checkAssignable(s, { teacherId: "nv-1" }))).toBe(
      'Nhân sự "Phạm Thị D" không phải giảng viên, không thể phân công giảng dạy.'
    );
  });

  it("rejects a suspended room", () => {
    const s = snapshot({ rooms: [makeRoom({ id: "p-1", status: "suspended" })] });

    expect(firstMessage(checkAssignable(s, { roomId: "p-1" }))).toBe(
      'Phòng "P.201" đang tạm ngừng, không thể xếp lịch.'
    );
  });

  it("rejects a suspended student", () => {
    const s = snapshot({
      students: [makeStudent({ id: "hv-1", status: "suspended" })],
    });

    expect(firstMessage(checkAssignable(s, { studentId: "hv-1" }))).toBe(
      'Học viên "Trần Thị B" đang tạm ngừng, không thể đăng ký khóa học.'
    );
  });

  it("reports every suspended reference at once", () => {
    const s = snapshot({
      staff: [makeStaff({ id: "gv-1", status: "suspended" })],
      rooms: [makeRoom({ id: "p-1", status: "suspended" })],
    });

    const result = checkAssignable(s, { teacherId: "gv-1", roomId: "p-1" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues).toHaveLength(2);
  });

  it("accepts an active teacher, room and student", () => {
    const s = snapshot({ staff: [TEACHER], rooms: [ROOM], students: [STUDENT] });

    expect(
      checkAssignable(s, {
        teacherId: "gv-1",
        roomId: "p-1",
        studentId: "hv-1",
      })
    ).toEqual({ ok: true });
  });
});

describe("checkUniqueCode", () => {
  const s = snapshot({
    courses: [makeCourse({ id: "kh-1", code: "KH-01" })],
    staff: [TEACHER],
  });

  it("rejects a duplicate code regardless of casing", () => {
    expect(firstMessage(checkUniqueCode(s, "course", "kh-01"))).toBe(
      'Mã "kh-01" đã được sử dụng.'
    );
  });

  it("ignores the record being edited", () => {
    expect(checkUniqueCode(s, "course", "KH-01", "kh-1")).toEqual({ ok: true });
  });

  it("accepts a code that is free within its own entity", () => {
    expect(checkUniqueCode(s, "course", "KH-02")).toEqual({ ok: true });
    expect(checkUniqueCode(s, "staff", "KH-01")).toEqual({ ok: true });
  });
});

describe("checkRoomCapacity", () => {
  it("rejects a head count above the capacity of the room", () => {
    const result = checkRoomCapacity(
      snapshot({ rooms: [makeRoom({ id: "p-1", capacity: 12 })] }),
      ["p-1"],
      20
    );

    expect(firstMessage(result)).toBe(
      'Sĩ số tối đa 20 vượt sức chứa 12 của phòng "P.201".'
    );
  });

  it("accepts a head count equal to the capacity", () => {
    const result = checkRoomCapacity(
      snapshot({ rooms: [makeRoom({ id: "p-1", capacity: 20 })] }),
      ["p-1"],
      20
    );

    expect(result.ok).toBe(true);
  });

  it("reports every room that is too small, once each", () => {
    const result = checkRoomCapacity(
      snapshot({
        rooms: [
          makeRoom({ id: "p-1", code: "P.201", capacity: 10 }),
          makeRoom({ id: "p-2", code: "P.202", capacity: 8 }),
          makeRoom({ id: "p-3", code: "P.203", capacity: 40 }),
        ],
      }),
      ["p-1", "p-1", "p-2", "p-3"],
      20
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues).toHaveLength(2);
    expect(result.issues.map((issue) => issue.message).join(" ")).toContain(
      "P.202"
    );
  });

  it("ignores an unknown room, which checkAssignable already reports", () => {
    const result = checkRoomCapacity(snapshot({ rooms: [] }), ["p-x"], 999);

    expect(result.ok).toBe(true);
  });
});

describe("canChangeStaffRole", () => {
  const teacher = makeStaff({ id: "gv-1", role: "teacher" });

  it("blocks dropping the teacher role while an unfinished course is assigned", () => {
    const result = canChangeStaffRole(
      snapshot({
        staff: [teacher],
        courses: [makeCourse({ id: "kh-1", teacherId: "gv-1", status: "open" })],
      }),
      "gv-1",
      "staff"
    );

    expect(firstMessage(result)).toContain("KH-01");
  });

  it("blocks it for a substitute attached only to a scheduled session", () => {
    const result = canChangeStaffRole(
      snapshot({
        staff: [teacher],
        courses: [makeCourse({ id: "kh-1", teacherId: "gv-9", status: "open" })],
        sessions: [makeSession({ id: "bh-1", courseId: "kh-1", teacherId: "gv-1" })],
      }),
      "gv-1",
      "staff"
    );

    expect(result.ok).toBe(false);
  });

  it("allows it when every course is finished", () => {
    const result = canChangeStaffRole(
      snapshot({
        staff: [teacher],
        courses: [
          makeCourse({ id: "kh-1", teacherId: "gv-1", status: "completed" }),
        ],
      }),
      "gv-1",
      "staff"
    );

    expect(result.ok).toBe(true);
  });

  it("allows keeping the teacher role", () => {
    const result = canChangeStaffRole(
      snapshot({
        staff: [teacher],
        courses: [makeCourse({ id: "kh-1", teacherId: "gv-1", status: "open" })],
      }),
      "gv-1",
      "teacher"
    );

    expect(result.ok).toBe(true);
  });
});

describe("canChangeRoomCapacity", () => {
  const room = makeRoom({ id: "p-1", code: "P.201", capacity: 30 });

  it("blocks a capacity below the head count of a course using the room", () => {
    const result = canChangeRoomCapacity(
      snapshot({
        rooms: [room],
        courses: [
          makeCourse({
            id: "kh-1",
            roomId: "p-1",
            status: "open",
            maxStudents: 20,
          }),
        ],
      }),
      "p-1",
      10
    );

    expect(firstMessage(result)).toContain("P.201");
  });

  it("blocks it for a room reached only through a scheduled session", () => {
    const result = canChangeRoomCapacity(
      snapshot({
        rooms: [room],
        courses: [
          makeCourse({
            id: "kh-1",
            roomId: "p-9",
            status: "open",
            maxStudents: 20,
          }),
        ],
        sessions: [makeSession({ id: "bh-1", courseId: "kh-1", roomId: "p-1" })],
      }),
      "p-1",
      10
    );

    expect(result.ok).toBe(false);
  });

  it("ignores finished courses", () => {
    const result = canChangeRoomCapacity(
      snapshot({
        rooms: [room],
        courses: [
          makeCourse({
            id: "kh-1",
            roomId: "p-1",
            status: "cancelled",
            maxStudents: 20,
          }),
        ],
      }),
      "p-1",
      10
    );

    expect(result.ok).toBe(true);
  });

  it("allows a capacity that still fits every course", () => {
    const result = canChangeRoomCapacity(
      snapshot({
        rooms: [room],
        courses: [
          makeCourse({
            id: "kh-1",
            roomId: "p-1",
            status: "open",
            maxStudents: 20,
          }),
        ],
      }),
      "p-1",
      20
    );

    expect(result.ok).toBe(true);
  });
});
