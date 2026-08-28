import type { StateCreator } from "zustand";

import {
  canChangeStaffRole,
  canDeleteStaff,
  checkUniqueCode,
} from "@/lib/domain/constraints";
import { OK, fail, type DomainResult } from "@/lib/domain/result";
import type { StaffFormValues } from "@/lib/schemas/staff-schema";
import type { Staff } from "@/lib/types";

import type { AppStore } from "./app-store";
import { selectSnapshot } from "./selectors/snapshot";

export type StaffSlice = {
  staff: Staff[];
  addStaff: (values: StaffFormValues) => DomainResult;
  updateStaff: (id: string, values: StaffFormValues) => DomainResult;
  removeStaff: (id: string) => DomainResult;
};

export const createStaffSlice: StateCreator<AppStore, [], [], StaffSlice> = (
  set,
  get
) => ({
  staff: [],

  addStaff: (values) => {
    const unique = checkUniqueCode(selectSnapshot(get()), "staff", values.code);
    if (!unique.ok) return unique;

    const now = new Date().toISOString();
    const record: Staff = {
      ...values,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({ staff: [...state.staff, record] }));
    return OK;
  },

  updateStaff: (id, values) => {
    if (!get().staff.some((record) => record.id === id)) {
      return fail({
        code: "staff-not-found",
        message: "Không tìm thấy nhân sự cần cập nhật.",
      });
    }

    const snapshot = selectSnapshot(get());

    const unique = checkUniqueCode(snapshot, "staff", values.code, id);
    if (!unique.ok) return unique;

    // Losing the teacher role is as constrained as being deleted: both would
    // strand courses and sessions on someone who may no longer be assigned.
    const role = canChangeStaffRole(snapshot, id, values.role);
    if (!role.ok) return role;

    const now = new Date().toISOString();
    set((state) => ({
      staff: state.staff.map((record) =>
        record.id === id ? { ...record, ...values, updatedAt: now } : record
      ),
    }));
    return OK;
  },

  removeStaff: (id) => {
    // The domain gate owns both the "missing record" and the "still assigned"
    // messages, so nothing is written unless it returns ok.
    const allowed = canDeleteStaff(selectSnapshot(get()), id);
    if (!allowed.ok) return allowed;

    set((state) => ({
      staff: state.staff.filter((record) => record.id !== id),
    }));
    return OK;
  },
});
