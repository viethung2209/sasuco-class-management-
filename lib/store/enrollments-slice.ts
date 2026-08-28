import type { StateCreator } from "zustand";

import {
  validateEnrollment,
  validateUnenrollment,
} from "@/lib/domain/enrollment";
import { OK, type DomainResult } from "@/lib/domain/result";
import type { Enrollment } from "@/lib/types";

import type { AppStore } from "./app-store";
import { selectSnapshot } from "./selectors/snapshot";

export type EnrollmentsSlice = {
  enrollments: Enrollment[];
  enroll: (courseId: string, studentId: string) => DomainResult;
  unenroll: (enrollmentId: string) => DomainResult;
};

export const createEnrollmentsSlice: StateCreator<
  AppStore,
  [],
  [],
  EnrollmentsSlice
> = (set, get) => ({
  enrollments: [],

  enroll: (courseId, studentId) => {
    const snapshot = selectSnapshot(get());

    const allowed = validateEnrollment(
      snapshot,
      courseId,
      studentId,
      new Date()
    );
    if (!allowed.ok) return allowed;

    const now = new Date().toISOString();
    const enrollment: Enrollment = {
      id: crypto.randomUUID(),
      courseId,
      studentId,
      enrolledAt: now,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };

    set((state) => ({ enrollments: [...state.enrollments, enrollment] }));
    return OK;
  },

  unenroll: (enrollmentId) => {
    const snapshot = selectSnapshot(get());

    const allowed = validateUnenrollment(snapshot, enrollmentId);
    if (!allowed.ok) return allowed;

    const now = new Date().toISOString();
    // The record is kept so a cancelled enrolment stays auditable.
    set((state) => ({
      enrollments: state.enrollments.map((item) =>
        item.id === enrollmentId
          ? { ...item, status: "cancelled", cancelledAt: now, updatedAt: now }
          : item
      ),
    }));
    return OK;
  },
});
