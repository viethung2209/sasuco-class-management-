import type { Staff } from "@/lib/types";

import type { AppStore } from "../app-store";

export const selectStaff = (state: AppStore) => state.staff;

/**
 * Derived lists are cached per source array so the selector returns a stable
 * reference: zustand compares with `Object.is`, and a fresh array on every
 * render would re-render (or loop) the subscribing component.
 */
const activeTeachersCache = new WeakMap<Staff[], Staff[]>();

/** Teachers eligible for assignment — business-rules §1 excludes suspended. */
export const selectActiveTeachers = (state: AppStore): Staff[] => {
  const cached = activeTeachersCache.get(state.staff);
  if (cached) return cached;

  const teachers = state.staff.filter(
    (item) => item.role === "teacher" && item.status === "active"
  );
  activeTeachersCache.set(state.staff, teachers);
  return teachers;
};

export const selectStaffById =
  (id: string) =>
  (state: AppStore): Staff | undefined =>
    state.staff.find((item) => item.id === id);
