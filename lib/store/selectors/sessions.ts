import type { Session } from "@/lib/types";

import type { AppStore } from "../app-store";

export const selectSessions = (state: AppStore) => state.sessions;

/**
 * Derived lists are cached per source array so the selector keeps returning
 * the same reference: zustand compares with `Object.is`, and a fresh array on
 * every render would re-render the subscribing component forever.
 */
const byCourseCache = new WeakMap<Session[], Map<string, Session[]>>();

/** Sessions of one course, ordered by date then start time. */
export const selectSessionsByCourse =
  (courseId: string) =>
  (state: AppStore): Session[] => {
    let cache = byCourseCache.get(state.sessions);
    if (!cache) {
      cache = new Map();
      byCourseCache.set(state.sessions, cache);
    }

    const cached = cache.get(courseId);
    if (cached) return cached;

    // "yyyy-MM-dd" and "HH:mm" are zero-padded, so string order is chronological.
    const rows = state.sessions
      .filter((session) => session.courseId === courseId)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
      );

    cache.set(courseId, rows);
    return rows;
  };
