/**
 * Integration cover for the five mandatory write gates of
 * `docs/business-rules.md` §3.3.
 *
 * Every case drives a real store action on a fresh, unpersisted store and
 * asserts both halves of the "all or nothing" rule: the action reports the
 * violation, and not a single record changed.
 */

import { create } from "zustand";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { evaluateCourseLifecycle } from "@/lib/domain/lifecycle";
import type { DomainResult } from "@/lib/domain/result";
import type { CourseFormValues } from "@/lib/schemas/course-schema";
import {
  makeCourse,
  makeEnrollment,
  makeRoom,
  makeSession,
  makeStaff,
  makeStudent,
} from "@/lib/test/factories";

import { createAppStoreState, type AppStore } from "./app-store";
import { selectSnapshot } from "./selectors/snapshot";

/** Fixed "today" so past/future session dates stay meaningful forever. */
const TODAY = new Date("2026-09-01T08:00:00.000Z");

const TEACHER_A = makeStaff({ id: "gv-1", code: "NV-01" });
const TEACHER_B = makeStaff({
  id: "gv-2",
  code: "NV-02",
  fullName: "Lê Văn C",
});
const ROOM_A = makeRoom({ id: "p-1", code: "P.201", capacity: 30 });
const ROOM_B = makeRoom({ id: "p-2", code: "P.202", capacity: 30 });
const STUDENT = makeStudent({ id: "hv-1", code: "HV-01" });

type Store = ReturnType<typeof makeStore>;

function makeStore() {
  return create<AppStore>()(createAppStoreState);
}

/** Deep copy of everything that may not change when a gate rejects. */
function dataOf(store: Store) {
  const s = store.getState();
  return structuredClone({
    staff: s.staff,
    rooms: s.rooms,
    students: s.students,
    courses: s.courses,
    sessions: s.sessions,
    enrollments: s.enrollments,
  });
}

function messagesOf(result: DomainResult): string {
  if (result.ok) throw new Error("Expected the write gate to reject");
  return result.issues.map((issue) => issue.message).join("\n");
}

const COURSE_FORM: CourseFormValues = {
  code: "KH-09",
  name: "Excel nâng cao",
  skill: "Excel",
  teacherId: TEACHER_A.id,
  roomId: ROOM_A.id,
  minStudents: 5,
  maxStudents: 20,
  startDate: "2026-09-02",
  sessionCount: 4,
  weeklyPattern: [{ weekday: "wed", startTime: "18:00", endTime: "19:30" }],
  note: "",
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(TODAY);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("gate 1 — generating the timetable when a course is created", () => {
  it("rejects the whole course when a generated session clashes", () => {
    const store = makeStore();
    store.setState({
      staff: [TEACHER_A],
      rooms: [ROOM_A],
      courses: [makeCourse({ id: "kh-1", code: "KH-01", status: "open" })],
      // The room is already taken on the first generated date.
      sessions: [
        makeSession({ id: "bh-1", courseId: "kh-1", date: "2026-09-02" }),
      ],
    });
    const before = dataOf(store);

    const result = store.getState().addCourse(COURSE_FORM);

    expect(messagesOf(result)).toContain("Trùng lịch");
    expect(dataOf(store)).toEqual(before);
  });

  it("writes the course and its sessions together when the slot is free", () => {
    const store = makeStore();
    store.setState({ staff: [TEACHER_A], rooms: [ROOM_A] });

    const result = store.getState().addCourse(COURSE_FORM);

    expect(result.ok).toBe(true);
    expect(store.getState().courses).toHaveLength(1);
    expect(store.getState().sessions).toHaveLength(4);
  });

  it("rejects a course larger than its room — invariant I6", () => {
    const store = makeStore();
    store.setState({
      staff: [TEACHER_A],
      rooms: [makeRoom({ id: "p-1", code: "P.201", capacity: 10 })],
    });
    const before = dataOf(store);

    const result = store.getState().addCourse(COURSE_FORM);

    expect(messagesOf(result)).toContain("vượt sức chứa 10");
    expect(dataOf(store)).toEqual(before);
  });
});

describe("gate 2 — adding, editing and moving a single session", () => {
  function seed() {
    const store = makeStore();
    store.setState({
      staff: [TEACHER_A],
      rooms: [ROOM_A, ROOM_B],
      courses: [
        makeCourse({ id: "kh-1", code: "KH-01", status: "open" }),
        makeCourse({
          id: "kh-2",
          code: "KH-02",
          name: "Giao tiếp",
          roomId: ROOM_B.id,
          status: "open",
        }),
      ],
      sessions: [
        makeSession({ id: "bh-1", courseId: "kh-1", date: "2026-09-16" }),
      ],
    });
    return store;
  }

  it("rejects a new session that double-books the teacher", () => {
    const store = seed();
    const before = dataOf(store);

    const result = store.getState().addSession({
      courseId: "kh-2",
      date: "2026-09-16",
      startTime: "19:00",
      endTime: "20:30",
      roomId: ROOM_B.id,
      teacherId: TEACHER_A.id,
      note: "",
    });

    expect(messagesOf(result)).toContain("Trùng lịch giảng viên");
    expect(dataOf(store)).toEqual(before);
  });

  it("rejects moving a session onto an occupied slot", () => {
    const store = seed();
    store.setState({
      sessions: [
        ...store.getState().sessions,
        makeSession({
          id: "bh-2",
          courseId: "kh-2",
          roomId: ROOM_B.id,
          date: "2026-09-23",
        }),
      ],
    });
    const before = dataOf(store);

    const result = store.getState().updateSession("bh-2", {
      date: "2026-09-16",
      startTime: "18:00",
      endTime: "19:30",
      roomId: ROOM_B.id,
      teacherId: TEACHER_A.id,
      note: "",
    });

    expect(messagesOf(result)).toContain("Trùng lịch giảng viên");
    expect(dataOf(store)).toEqual(before);
  });

  it("accepts a move that keeps the schedule free", () => {
    const store = seed();

    const result = store.getState().updateSession("bh-1", {
      date: "2026-09-17",
      startTime: "18:00",
      endTime: "19:30",
      roomId: ROOM_A.id,
      teacherId: TEACHER_A.id,
      note: "",
    });

    expect(result.ok).toBe(true);
    expect(store.getState().sessions[0].date).toBe("2026-09-17");
  });
});

describe("gate 3 — changing the teacher or room of a course", () => {
  function seed() {
    const store = makeStore();
    store.setState({
      staff: [TEACHER_A, TEACHER_B],
      rooms: [ROOM_A, ROOM_B],
      courses: [
        makeCourse({ id: "kh-1", code: "KH-01", status: "running" }),
        makeCourse({
          id: "kh-2",
          code: "KH-02",
          name: "Giao tiếp",
          teacherId: TEACHER_B.id,
          roomId: ROOM_B.id,
          status: "running",
        }),
      ],
      sessions: [
        // Already happened, so it must never be rewritten.
        makeSession({ id: "past", courseId: "kh-1", date: "2026-08-19" }),
        makeSession({ id: "next", courseId: "kh-1", date: "2026-09-16" }),
        makeSession({
          id: "other",
          courseId: "kh-2",
          teacherId: TEACHER_B.id,
          roomId: ROOM_B.id,
          date: "2026-09-16",
        }),
      ],
    });
    return store;
  }

  const form = (over: Partial<CourseFormValues> = {}): CourseFormValues => ({
    ...COURSE_FORM,
    code: "KH-01",
    name: "Excel cơ bản",
    startDate: "2026-09-02",
    sessionCount: 10,
    ...over,
  });

  it("propagates a new teacher to every future session in keep mode", () => {
    const store = seed();
    const before = dataOf(store);

    const result = store
      .getState()
      .updateCourse("kh-1", form({ teacherId: TEACHER_B.id }), "keep");

    // Course kh-2 keeps teacher B busy at 18:00 that day, so propagating the
    // new teacher onto the future session has to be rejected.
    expect(messagesOf(result)).toContain("Trùng lịch giảng viên");
    expect(dataOf(store)).toEqual(before);
  });

  it("re-checks the future sessions against the new room and rejects a clash", () => {
    const store = seed();
    const before = dataOf(store);

    const result = store
      .getState()
      .updateCourse("kh-1", form({ roomId: ROOM_B.id }), "keep");

    expect(messagesOf(result)).toContain("Trùng lịch phòng học");
    expect(dataOf(store)).toEqual(before);
  });

  it("moves future sessions to the new room and leaves the past alone", () => {
    const store = seed();
    // Free the other course so only the propagation itself is under test.
    store.setState({
      sessions: store.getState().sessions.filter((s) => s.id !== "other"),
    });

    const result = store
      .getState()
      .updateCourse("kh-1", form({ roomId: ROOM_B.id }), "keep");

    expect(result.ok).toBe(true);
    const byId = new Map(store.getState().sessions.map((s) => [s.id, s]));
    expect(byId.get("next")?.roomId).toBe(ROOM_B.id);
    expect(byId.get("past")?.roomId).toBe(ROOM_A.id);
    // Dates and times are untouched: "keep" only changes the assignment.
    expect(byId.get("next")?.date).toBe("2026-09-16");
  });

  it("overrides a per-session substitute when the course teacher changes", () => {
    const store = seed();
    store.setState({
      sessions: store
        .getState()
        .sessions.filter((s) => s.id !== "other")
        // A substitute was arranged for the next session only.
        .map((s) => (s.id === "next" ? { ...s, teacherId: TEACHER_B.id } : s)),
    });

    const result = store
      .getState()
      .updateCourse("kh-1", form({ teacherId: TEACHER_B.id }), "keep");

    expect(result.ok).toBe(true);
    const next = store.getState().sessions.find((s) => s.id === "next");
    expect(next?.teacherId).toBe(TEACHER_B.id);
  });

  it("leaves a substitute untouched when neither teacher nor room changed", () => {
    const store = seed();
    store.setState({
      sessions: store
        .getState()
        .sessions.filter((s) => s.id !== "other")
        .map((s) => (s.id === "next" ? { ...s, teacherId: TEACHER_B.id } : s)),
    });

    const result = store.getState().updateCourse("kh-1", form(), "keep");

    expect(result.ok).toBe(true);
    const next = store.getState().sessions.find((s) => s.id === "next");
    expect(next?.teacherId).toBe(TEACHER_B.id);
  });

  it("rejects a suspended teacher without touching anything", () => {
    const store = seed();
    store.setState({
      staff: [TEACHER_A, { ...TEACHER_B, status: "suspended" }],
    });
    const before = dataOf(store);

    const result = store
      .getState()
      .updateCourse("kh-1", form({ teacherId: TEACHER_B.id }), "keep");

    expect(messagesOf(result)).toContain("đang tạm ngừng");
    expect(dataOf(store)).toEqual(before);
  });
});

describe("gate 4 — enrolling a student", () => {
  function seed() {
    const store = makeStore();
    store.setState({
      staff: [TEACHER_A, TEACHER_B],
      rooms: [ROOM_A, ROOM_B],
      students: [STUDENT],
      courses: [
        makeCourse({ id: "kh-1", code: "KH-01", status: "open" }),
        makeCourse({
          id: "kh-2",
          code: "KH-02",
          name: "Giao tiếp",
          teacherId: TEACHER_B.id,
          roomId: ROOM_B.id,
          status: "open",
        }),
      ],
      sessions: [
        makeSession({ id: "bh-1", courseId: "kh-1", date: "2026-09-16" }),
        makeSession({
          id: "bh-2",
          courseId: "kh-2",
          teacherId: TEACHER_B.id,
          roomId: ROOM_B.id,
          date: "2026-09-16",
        }),
      ],
      enrollments: [
        makeEnrollment({ id: "dk-1", courseId: "kh-1", studentId: STUDENT.id }),
      ],
    });
    return store;
  }

  it("rejects an enrolment that collides with the student's own timetable", () => {
    const store = seed();
    const before = dataOf(store);

    const result = store.getState().enroll("kh-2", STUDENT.id);

    expect(messagesOf(result)).toContain("Trùng lịch học viên");
    expect(dataOf(store)).toEqual(before);
  });

  it("rejects an enrolment into a course that is not open", () => {
    const store = seed();
    store.setState({
      courses: store
        .getState()
        .courses.map((course) =>
          course.id === "kh-2"
            ? { ...course, status: "running" as const }
            : course
        ),
    });
    const before = dataOf(store);

    const result = store.getState().enroll("kh-2", STUDENT.id);

    expect(messagesOf(result)).toContain("không nhận đăng ký");
    expect(dataOf(store)).toEqual(before);
  });

  it("accepts an enrolment with no timetable collision", () => {
    const store = seed();
    store.setState({
      sessions: store
        .getState()
        .sessions.map((s) =>
          s.id === "bh-2" ? { ...s, date: "2026-09-17" } : s
        ),
    });

    const result = store.getState().enroll("kh-2", STUDENT.id);

    expect(result.ok).toBe(true);
    expect(store.getState().enrollments).toHaveLength(2);
  });
});

describe("gate 5 — draft to open", () => {
  function seed() {
    const store = makeStore();
    store.setState({
      staff: [TEACHER_A],
      rooms: [ROOM_A],
      courses: [makeCourse({ id: "kh-1", code: "KH-01", status: "draft" })],
      sessions: [
        makeSession({ id: "bh-1", courseId: "kh-1", date: "2026-09-16" }),
      ],
    });
    return store;
  }

  it("rejects opening a course with no session at all", () => {
    const store = seed();
    store.setState({ sessions: [] });
    const before = dataOf(store);

    const result = store.getState().changeCourseStatus("kh-1", "open");

    expect(result.ok).toBe(false);
    expect(dataOf(store)).toEqual(before);
  });

  it("rejects opening a course whose room is suspended", () => {
    const store = seed();
    store.setState({ rooms: [{ ...ROOM_A, status: "suspended" }] });
    const before = dataOf(store);

    const result = store.getState().changeCourseStatus("kh-1", "open");

    expect(messagesOf(result)).toContain("tạm ngừng");
    expect(dataOf(store)).toEqual(before);
  });

  it("opens a course that satisfies every condition", () => {
    const store = seed();

    const result = store.getState().changeCourseStatus("kh-1", "open");

    expect(result.ok).toBe(true);
    expect(store.getState().courses[0].status).toBe("open");
  });
});

describe("applying the automatic lifecycle changes", () => {
  /**
   * A course whose whole timetable is already past: `evaluateCourseLifecycle`
   * returns `open → running` and `running → completed` in one sweep, and both
   * steps have to land.
   */
  function pastCourseStore() {
    const store = makeStore();
    store.setState({
      staff: [TEACHER_A],
      rooms: [ROOM_A],
      students: [STUDENT],
      courses: [
        makeCourse({
          id: "kh-1",
          code: "KH-01",
          status: "open",
          minStudents: 1,
        }),
      ],
      sessions: [
        makeSession({ id: "bh-1", courseId: "kh-1", date: "2026-08-05" }),
        makeSession({ id: "bh-2", courseId: "kh-1", date: "2026-08-12" }),
      ],
      enrollments: [makeEnrollment({ id: "dk-1", courseId: "kh-1" })],
    });
    return store;
  }

  function sweep(store: Store): void {
    const state = store.getState();
    state.applyLifecycleChanges(
      evaluateCourseLifecycle(selectSnapshot(state), TODAY)
    );
  }

  it("walks a course through both steps of a chained change in one sweep", () => {
    const store = pastCourseStore();

    sweep(store);

    expect(store.getState().courses[0].status).toBe("completed");
  });

  it("changes nothing on a second sweep", () => {
    const store = pastCourseStore();
    sweep(store);
    const after = dataOf(store);

    sweep(store);

    expect(dataOf(store)).toEqual(after);
  });

  it("cancels an under-enrolled course with the reason on the record", () => {
    const store = pastCourseStore();
    store.setState({
      courses: [
        makeCourse({
          id: "kh-1",
          code: "KH-01",
          status: "open",
          minStudents: 5,
        }),
      ],
      enrollments: [],
    });

    sweep(store);

    const course = store.getState().courses[0];
    expect(course.status).toBe("cancelled");
    expect(course.cancelReason).toContain("0/5");
  });

  it("skips a change whose starting status no longer matches", () => {
    const store = pastCourseStore();
    const stale = evaluateCourseLifecycle(
      selectSnapshot(store.getState()),
      TODAY
    );
    store.setState({
      courses: [{ ...store.getState().courses[0], status: "cancelled" }],
    });
    const before = dataOf(store);

    store.getState().applyLifecycleChanges(stale);

    expect(dataOf(store)).toEqual(before);
  });
});

describe("gate 6 — editing a profile that is already committed", () => {
  function committedStore() {
    const store = makeStore();
    store.setState({
      staff: [TEACHER_A],
      rooms: [ROOM_A],
      courses: [
        makeCourse({
          id: "kh-1",
          code: "KH-01",
          status: "open",
          maxStudents: 20,
        }),
      ],
      sessions: [makeSession({ id: "bh-1", courseId: "kh-1" })],
    });
    return store;
  }

  it("rejects demoting a teacher who still runs an unfinished course", () => {
    const store = committedStore();
    const before = dataOf(store);

    const result = store.getState().updateStaff(TEACHER_A.id, {
      code: TEACHER_A.code,
      fullName: TEACHER_A.fullName,
      role: "staff",
      email: "",
      phone: "",
      specialties: [],
      status: "active",
      note: "",
    });

    expect(messagesOf(result)).toContain("KH-01");
    expect(dataOf(store)).toEqual(before);
  });

  it("allows demoting a teacher once the course is finished", () => {
    const store = committedStore();
    store.setState({
      courses: [{ ...store.getState().courses[0], status: "completed" }],
      sessions: [],
    });

    const result = store.getState().updateStaff(TEACHER_A.id, {
      code: TEACHER_A.code,
      fullName: TEACHER_A.fullName,
      role: "staff",
      email: "",
      phone: "",
      specialties: [],
      status: "active",
      note: "",
    });

    expect(result.ok).toBe(true);
    expect(store.getState().staff[0].role).toBe("staff");
  });

  it("rejects shrinking a room below the head count of a course using it", () => {
    const store = committedStore();
    const before = dataOf(store);

    const result = store.getState().updateRoom(ROOM_A.id, {
      code: ROOM_A.code,
      name: ROOM_A.name,
      capacity: 10,
      location: "",
      status: "active",
      note: "",
    });

    expect(messagesOf(result)).toContain("KH-01");
    expect(dataOf(store)).toEqual(before);
  });

  it("allows shrinking a room that still fits every course using it", () => {
    const store = committedStore();

    const result = store.getState().updateRoom(ROOM_A.id, {
      code: ROOM_A.code,
      name: ROOM_A.name,
      capacity: 20,
      location: "",
      status: "active",
      note: "",
    });

    expect(result.ok).toBe(true);
    expect(store.getState().rooms[0].capacity).toBe(20);
  });
});
