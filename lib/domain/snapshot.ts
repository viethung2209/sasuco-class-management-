import type {
  Course,
  Enrollment,
  Room,
  Session,
  Staff,
  Student,
} from "@/lib/types";

/**
 * Read-only view of all persisted collections. Domain rules take this instead
 * of the store so they stay pure and testable without React or zustand.
 */
export type DomainSnapshot = {
  staff: Staff[];
  rooms: Room[];
  students: Student[];
  courses: Course[];
  sessions: Session[];
  enrollments: Enrollment[];
};

export const EMPTY_SNAPSHOT: DomainSnapshot = {
  staff: [],
  rooms: [],
  students: [],
  courses: [],
  sessions: [],
  enrollments: [],
};
