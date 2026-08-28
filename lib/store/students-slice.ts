import type { StateCreator } from "zustand";

import { canDeleteStudent, checkUniqueCode } from "@/lib/domain/constraints";
import { OK, fail, type DomainResult } from "@/lib/domain/result";
import type { StudentFormValues } from "@/lib/schemas/student-schema";
import type { Student } from "@/lib/types";

import type { AppStore } from "./app-store";
import { selectSnapshot } from "./selectors/snapshot";

export type StudentsSlice = {
  students: Student[];
  addStudent: (values: StudentFormValues) => DomainResult;
  updateStudent: (id: string, values: StudentFormValues) => DomainResult;
  removeStudent: (id: string) => DomainResult;
};

export const createStudentsSlice: StateCreator<
  AppStore,
  [],
  [],
  StudentsSlice
> = (set, get) => ({
  students: [],

  addStudent: (values) => {
    const unique = checkUniqueCode(
      selectSnapshot(get()),
      "student",
      values.code
    );
    if (!unique.ok) return unique;

    const now = new Date().toISOString();
    const record: Student = {
      ...values,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({ students: [...state.students, record] }));
    return OK;
  },

  updateStudent: (id, values) => {
    if (!get().students.some((record) => record.id === id)) {
      return fail({
        code: "student-not-found",
        message: "Không tìm thấy học viên cần cập nhật.",
      });
    }

    const unique = checkUniqueCode(
      selectSnapshot(get()),
      "student",
      values.code,
      id
    );
    if (!unique.ok) return unique;

    const now = new Date().toISOString();
    set((state) => ({
      students: state.students.map((record) =>
        record.id === id ? { ...record, ...values, updatedAt: now } : record
      ),
    }));
    return OK;
  },

  removeStudent: (id) => {
    const allowed = canDeleteStudent(selectSnapshot(get()), id);
    if (!allowed.ok) return allowed;

    set((state) => ({
      students: state.students.filter((record) => record.id !== id),
    }));
    return OK;
  },
});
