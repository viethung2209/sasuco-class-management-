import type { StateCreator } from "zustand";

import { todayIso } from "@/lib/datetime";
import { detectConflicts } from "@/lib/domain/conflict";
import {
  canDeleteCourse,
  checkAssignable,
  checkRoomCapacity,
  checkUniqueCode,
  toConflictIssues,
} from "@/lib/domain/constraints";
import {
  validateTransition,
  type LifecycleChange,
} from "@/lib/domain/lifecycle";
import { OK, fail, type DomainResult } from "@/lib/domain/result";
import { generateSessions, type SessionDraft } from "@/lib/domain/schedule";
import type { CourseFormValues } from "@/lib/schemas/course-schema";
import type { Course, CourseStatus, Session } from "@/lib/types";

import type { AppStore } from "./app-store";
import { selectSnapshot } from "./selectors/snapshot";

export type CoursesSlice = {
  courses: Course[];
  /** Creates the course together with its generated sessions — all or nothing. */
  addCourse: (values: CourseFormValues) => DomainResult;
  updateCourse: (
    id: string,
    values: CourseFormValues,
    scheduleMode: "keep" | "regenerate"
  ) => DomainResult;
  changeCourseStatus: (
    id: string,
    to: CourseStatus,
    reason?: string
  ) => DomainResult;
  /** Deliberate whole-aggregate delete: sessions and enrollments go with it. */
  removeCourse: (id: string) => DomainResult;
  applyLifecycleChanges: (changes: LifecycleChange[]) => void;
};

const EMPTY_SCHEDULE_ISSUE = {
  code: "course.schedule.empty",
  message:
    "Không sinh được buổi học nào từ mẫu lịch đã nhập. Hãy kiểm tra ngày khai giảng và khung giờ trong tuần.",
};

/** Gives a generated draft the record meta it needs to be persisted. */
function materialize(draft: SessionDraft, now: string): Session {
  return { ...draft, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
}

export const createCoursesSlice: StateCreator<AppStore, [], [], CoursesSlice> = (
  set,
  get
) => ({
  courses: [],

  addCourse: (values) => {
    const snapshot = selectSnapshot(get());

    const unique = checkUniqueCode(snapshot, "course", values.code);
    if (!unique.ok) return unique;

    const assignable = checkAssignable(snapshot, {
      teacherId: values.teacherId,
      roomId: values.roomId,
    });
    if (!assignable.ok) return assignable;

    // Generated sessions all inherit the course room, so that one room is the
    // whole of invariant I6 here.
    const capacity = checkRoomCapacity(
      snapshot,
      [values.roomId],
      values.maxStudents
    );
    if (!capacity.ok) return capacity;

    const now = new Date().toISOString();
    const course: Course = {
      ...values,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      status: "draft",
    };

    const sessions = generateSessions(course).map((draft) =>
      materialize(draft, now)
    );
    if (sessions.length === 0) return fail(EMPTY_SCHEDULE_ISSUE);

    const issues = toConflictIssues(
      detectConflicts({ snapshot, candidates: sessions })
    );
    if (issues.length > 0) return fail(...issues);

    // One write for the whole aggregate: a rejected course leaves no session.
    set((state) => ({
      courses: [...state.courses, course],
      sessions: [...state.sessions, ...sessions],
    }));
    return OK;
  },

  updateCourse: (id, values, scheduleMode) => {
    const snapshot = selectSnapshot(get());

    const existing = snapshot.courses.find((item) => item.id === id);
    if (!existing) {
      return fail({
        code: "course.notFound",
        message: "Không tìm thấy khóa học cần cập nhật.",
      });
    }

    const unique = checkUniqueCode(snapshot, "course", values.code, id);
    if (!unique.ok) return unique;

    const assignable = checkAssignable(snapshot, {
      teacherId: values.teacherId,
      roomId: values.roomId,
    });
    if (!assignable.ok) return assignable;

    const now = new Date().toISOString();
    const course: Course = { ...existing, ...values, updatedAt: now };

    const ownSessions = snapshot.sessions.filter(
      (session) => session.courseId === id
    );

    // Sessions that already happened are history and are never rewritten.
    const today = todayIso();
    let nextOwnSessions: Session[];
    if (scheduleMode === "regenerate") {
      const past = ownSessions.filter((session) => session.date < today);
      const regenerated = generateSessions(course)
        .filter((draft) => draft.date >= today)
        .map((draft) => materialize(draft, now));

      if (regenerated.length === 0) return fail(EMPTY_SCHEDULE_ISSUE);
      nextOwnSessions = [...past, ...regenerated];
    } else {
      // "Keep the current timetable" keeps the dates and times, but a new
      // teacher or room chosen on the course still has to reach every session
      // that has not happened yet — otherwise the re-check below would be
      // verifying an assignment nobody is going to teach. A per-session
      // substitute is deliberately overwritten: the user just made the
      // decision at course level, which is the broader statement of intent.
      nextOwnSessions = ownSessions.map((session) => {
        const teacherChanged = session.teacherId !== course.teacherId;
        const roomChanged = session.roomId !== course.roomId;
        const propagateTeacher = existing.teacherId !== course.teacherId;
        const propagateRoom = existing.roomId !== course.roomId;

        if (
          session.date < today ||
          session.status === "cancelled" ||
          !((propagateTeacher && teacherChanged) ||
            (propagateRoom && roomChanged))
        ) {
          return session;
        }

        return {
          ...session,
          teacherId: propagateTeacher ? course.teacherId : session.teacherId,
          roomId: propagateRoom ? course.roomId : session.roomId,
          updatedAt: now,
        };
      });
    }

    // I6 covers every room the course still uses, not just the course default:
    // a session moved to a smaller room must not be left over capacity.
    const capacity = checkRoomCapacity(
      snapshot,
      [
        values.roomId,
        ...nextOwnSessions
          .filter((session) => session.date >= today)
          .map((session) => session.roomId),
      ],
      values.maxStudents
    );
    if (!capacity.ok) return capacity;

    const issues = toConflictIssues(
      detectConflicts({
        snapshot,
        candidates: nextOwnSessions,
        // The whole set of this course is being rewritten, so its previous
        // sessions must not count as pre-existing bookings.
        excludeSessionIds: ownSessions.map((session) => session.id),
      })
    );
    if (issues.length > 0) return fail(...issues);

    set((state) => ({
      courses: state.courses.map((item) => (item.id === id ? course : item)),
      sessions: [
        ...state.sessions.filter((session) => session.courseId !== id),
        ...nextOwnSessions,
      ],
    }));
    return OK;
  },

  changeCourseStatus: (id, to, reason) => {
    const snapshot = selectSnapshot(get());

    const allowed = validateTransition(snapshot, id, to, new Date(), reason);
    if (!allowed.ok) return allowed;

    const now = new Date().toISOString();
    const cancelReason = reason?.trim();

    set((state) => ({
      courses: state.courses.map((course) =>
        course.id === id
          ? {
              ...course,
              status: to,
              cancelReason:
                to === "cancelled" ? cancelReason : course.cancelReason,
              updatedAt: now,
            }
          : course
      ),
    }));
    return OK;
  },

  removeCourse: (id) => {
    const snapshot = selectSnapshot(get());

    const allowed = canDeleteCourse(snapshot, id);
    if (!allowed.ok) return allowed;

    set((state) => ({
      courses: state.courses.filter((course) => course.id !== id),
      sessions: state.sessions.filter((session) => session.courseId !== id),
      enrollments: state.enrollments.filter(
        (enrollment) => enrollment.courseId !== id
      ),
    }));
    return OK;
  },

  applyLifecycleChanges: (changes) => {
    if (changes.length === 0) return;
    const now = new Date().toISOString();

    // A course whose whole schedule is already past yields a chain of steps
    // (open → running → completed) in one sweep, so every change for a course
    // is kept in order and replayed against the status accumulated so far.
    // Collapsing them to one entry would drop the whole chain.
    const byCourseId = new Map<string, LifecycleChange[]>();
    for (const change of changes) {
      const list = byCourseId.get(change.courseId);
      if (list) list.push(change);
      else byCourseId.set(change.courseId, [change]);
    }

    set((state) => ({
      courses: state.courses.map((course) => {
        const list = byCourseId.get(course.id);
        if (!list) return course;

        let next = course;
        for (const change of list) {
          // The `from` guard keeps the sweep idempotent: a change already
          // applied no longer matches the current status and is skipped.
          if (change.from !== next.status) continue;
          next = {
            ...next,
            status: change.to,
            cancelReason: change.cancelReason ?? next.cancelReason,
            updatedAt: now,
          };
        }
        return next;
      }),
    }));
  },
});
