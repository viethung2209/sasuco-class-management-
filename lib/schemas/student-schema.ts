import { z } from "zod";

import {
  DATE_PATTERN,
  entityStatusSchema,
  optionalEmail,
  optionalPhone,
} from "./common";

const optionalDateOfBirth = z.union([
  z.literal(""),
  z.string().regex(DATE_PATTERN, "Ngày sinh không hợp lệ"),
]);

export const studentFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập mã học viên")
      .max(20, "Mã học viên tối đa 20 ký tự"),
    fullName: z
      .string()
      .trim()
      .min(2, "Họ tên tối thiểu 2 ký tự")
      .max(80, "Họ tên tối đa 80 ký tự"),
    dateOfBirth: optionalDateOfBirth,
    email: optionalEmail,
    phone: optionalPhone,
    status: entityStatusSchema,
    note: z.string().max(300, "Ghi chú tối đa 300 ký tự"),
  })
  .superRefine((value, ctx) => {
    if (!value.dateOfBirth) return;
    // "yyyy-MM-dd" is zero-padded, so string comparison is chronological.
    const today = new Date().toISOString().slice(0, 10);
    if (value.dateOfBirth > today) {
      ctx.addIssue({
        code: "custom",
        message: "Ngày sinh không được ở tương lai",
        path: ["dateOfBirth"],
      });
    }
  });

export type StudentFormValues = z.infer<typeof studentFormSchema>;

export const emptyStudentForm: StudentFormValues = {
  code: "",
  fullName: "",
  dateOfBirth: "",
  email: "",
  phone: "",
  status: "active",
  note: "",
};
