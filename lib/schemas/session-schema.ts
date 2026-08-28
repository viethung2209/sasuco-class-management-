import { z } from "zod";

import { DATE_PATTERN, TIME_PATTERN } from "./common";

export const SESSION_STATUSES = ["scheduled", "cancelled"] as const;

export const SESSION_STATUS_LABELS: Record<
  (typeof SESSION_STATUSES)[number],
  string
> = {
  scheduled: "Đã xếp lịch",
  cancelled: "Đã hủy",
};

export const sessionStatusSchema = z.enum(SESSION_STATUSES);

export const sessionFormSchema = z
  .object({
    date: z.string().regex(DATE_PATTERN, "Ngày học không hợp lệ"),
    startTime: z.string().regex(TIME_PATTERN, "Giờ bắt đầu không hợp lệ"),
    endTime: z.string().regex(TIME_PATTERN, "Giờ kết thúc không hợp lệ"),
    roomId: z.string().min(1, "Vui lòng chọn phòng học"),
    teacherId: z.string().min(1, "Vui lòng chọn giảng viên"),
    note: z.string().max(200, "Ghi chú tối đa 200 ký tự"),
  })
  // "HH:mm" is zero-padded, so lexicographic comparison is chronological.
  .superRefine((value, ctx) => {
    if (value.endTime <= value.startTime) {
      ctx.addIssue({
        code: "custom",
        message: "Giờ kết thúc phải sau giờ bắt đầu",
        path: ["endTime"],
      });
    }
  });

export type SessionFormValues = z.infer<typeof sessionFormSchema>;

export const emptySessionForm: SessionFormValues = {
  date: "",
  startTime: "18:00",
  endTime: "19:30",
  roomId: "",
  teacherId: "",
  note: "",
};
