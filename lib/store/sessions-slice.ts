import type { StateCreator } from "zustand";

import { detectConflicts } from "@/lib/domain/conflict";
import {
  canDeleteSession,
  checkAssignable,
  toConflictIssues,
} from "@/lib/domain/constraints";
import { OK, fail, type DomainResult } from "@/lib/domain/result";
import type { SessionFormValues } from "@/lib/schemas/session-schema";
import type { Session } from "@/lib/types";

import type { AppStore } from "./app-store";
import { selectSnapshot } from "./selectors/snapshot";

export type SessionsSlice = {
  sessions: Session[];
  addSession: (values: SessionFormValues & { courseId: string }) => DomainResult;
  updateSession: (id: string, values: SessionFormValues) => DomainResult;
  cancelSession: (id: string) => DomainResult;
  removeSession: (id: string) => DomainResult;
};

const NOT_FOUND = {
  code: "session.notFound",
  message: "Không tìm thấy buổi học.",
};

export const createSessionsSlice: StateCreator<
  AppStore,
  [],
  [],
  SessionsSlice
> = (set, get) => ({
  sessions: [],

  addSession: (values) => {
    const snapshot = selectSnapshot(get());

    if (!snapshot.courses.some((course) => course.id === values.courseId)) {
      return fail({
        code: "course.notFound",
        message: "Không tìm thấy khóa học của buổi học này.",
      });
    }

    const assignable = checkAssignable(snapshot, {
      teacherId: values.teacherId,
      roomId: values.roomId,
    });
    if (!assignable.ok) return assignable;

    const now = new Date().toISOString();
    const session: Session = {
      ...values,
      id: crypto.randomUUID(),
      status: "scheduled",
      createdAt: now,
      updatedAt: now,
    };

    const issues = toConflictIssues(
      detectConflicts({ snapshot, candidates: [session] })
    );
    if (issues.length > 0) return fail(...issues);

    set((state) => ({ sessions: [...state.sessions, session] }));
    return OK;
  },

  updateSession: (id, values) => {
    const snapshot = selectSnapshot(get());

    const existing = snapshot.sessions.find((item) => item.id === id);
    if (!existing) return fail(NOT_FOUND);

    const assignable = checkAssignable(snapshot, {
      teacherId: values.teacherId,
      roomId: values.roomId,
    });
    if (!assignable.ok) return assignable;

    const now = new Date().toISOString();
    const session: Session = { ...existing, ...values, updatedAt: now };

    const issues = toConflictIssues(
      detectConflicts({
        snapshot,
        candidates: [session],
        // A session never conflicts with its own previous version.
        excludeSessionIds: [id],
      })
    );
    if (issues.length > 0) return fail(...issues);

    set((state) => ({
      sessions: state.sessions.map((item) => (item.id === id ? session : item)),
    }));
    return OK;
  },

  cancelSession: (id) => {
    const existing = get().sessions.find((item) => item.id === id);
    if (!existing) return fail(NOT_FOUND);
    if (existing.status === "cancelled") {
      return fail({
        code: "session.alreadyCancelled",
        message: "Buổi học này đã được hủy.",
      });
    }

    const now = new Date().toISOString();
    // Cancelled sessions stay on file but stop counting for conflicts.
    set((state) => ({
      sessions: state.sessions.map((item) =>
        item.id === id ? { ...item, status: "cancelled", updatedAt: now } : item
      ),
    }));
    return OK;
  },

  removeSession: (id) => {
    const snapshot = selectSnapshot(get());

    const allowed = canDeleteSession(snapshot, id, new Date());
    if (!allowed.ok) return allowed;

    set((state) => ({
      sessions: state.sessions.filter((item) => item.id !== id),
    }));
    return OK;
  },
});
