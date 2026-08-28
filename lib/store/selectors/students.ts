import type { Student } from "@/lib/types";

import type { AppStore } from "../app-store";

export const selectStudents = (state: AppStore) => state.students;

/** See `selectors/staff.ts` for why the derived list is cached. */
const activeStudentsCache = new WeakMap<Student[], Student[]>();

/** Students eligible for enrolment — business-rules §1 excludes suspended. */
export const selectActiveStudents = (state: AppStore): Student[] => {
  const cached = activeStudentsCache.get(state.students);
  if (cached) return cached;

  const students = state.students.filter((item) => item.status === "active");
  activeStudentsCache.set(state.students, students);
  return students;
};

export const selectStudentById =
  (id: string) =>
  (state: AppStore): Student | undefined =>
    state.students.find((item) => item.id === id);
