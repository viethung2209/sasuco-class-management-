import { z } from "zod";

import {
  entityStatusSchema,
  optionalEmail,
  optionalPhone,
} from "./common";

export const STAFF_ROLES = ["teacher", "staff"] as const;

export const STAFF_ROLE_LABELS: Record<(typeof STAFF_ROLES)[number], string> = {
  teacher: "Giảng viên",
  staff: "Nhân viên",
};

export const staffFormSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(
      /^[A-Z0-9-]{2,20}$/,
      "Mã gồm 2–20 ký tự chữ HOA, số hoặc gạch nối"
    ),
  fullName: z
    .string()
    .trim()
    .min(2, "Họ tên tối thiểu 2 ký tự")
    .max(80, "Họ tên tối đa 80 ký tự"),
  role: z.enum(STAFF_ROLES),
  email: optionalEmail,
  phone: optionalPhone,
  specialties: z.array(z.string().trim().min(1, "Kỹ năng không được để trống")),
  status: entityStatusSchema,
  note: z.string().max(300, "Ghi chú tối đa 300 ký tự"),
});

export type StaffFormValues = z.infer<typeof staffFormSchema>;

export const emptyStaffForm: StaffFormValues = {
  code: "",
  fullName: "",
  role: "teacher",
  email: "",
  phone: "",
  specialties: [],
  status: "active",
  note: "",
};
