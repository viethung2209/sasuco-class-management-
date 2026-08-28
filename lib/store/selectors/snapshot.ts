import type { DomainSnapshot } from "@/lib/domain/snapshot";

import type { AppStore } from "../app-store";

/**
 * Builds a fresh object on every call, so callers must memoise it (or read it
 * with `useAppStore.getState()` inside an action) rather than subscribe to it.
 */
export const selectSnapshot = (state: AppStore): DomainSnapshot => ({
  staff: state.staff,
  rooms: state.rooms,
  students: state.students,
  courses: state.courses,
  sessions: state.sessions,
  enrollments: state.enrollments,
});
