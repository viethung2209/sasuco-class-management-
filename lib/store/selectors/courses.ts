import type { Course } from "@/lib/types";

import type { AppStore } from "../app-store";

export const selectCourses = (state: AppStore) => state.courses;

export const selectCourseById =
  (id: string) =>
  (state: AppStore): Course | undefined =>
    state.courses.find((item) => item.id === id);
