import { z } from "zod";

import { DATE_PATTERN, weeklySlotSchema } from "./common";

export const COURSE_STATUSES = [
  "draft",
  "open",
  "running",
  "completed",
  "cancelled",
] as const;

export const COURSE_STATUS_LABELS: Record<
  (typeof COURSE_STATUSES)[number],
  string
> = {
  draft: "Nháp",
  open: "Đang tuyển sinh",
  running: "Đang diễn ra",
  completed: "Đã hoàn thành",
  cancelled: "Đã hủy",
};

export const courseStatusSchema = z.enum(COURSE_STATUSES);

export const courseFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập mã khóa học")
      .max(20, "Mã khóa học tối đa 20 ký tự"),
    name: z
      .string()
      .trim()
      .min(2, "Tên khóa học tối thiểu 2 ký tự")
      .max(120, "Tên khóa học tối đa 120 ký tự"),
    skill: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập kỹ năng đào tạo")
      .max(80, "Kỹ năng đào tạo tối đa 80 ký tự"),
    teacherId: z.string().min(1, "Vui lòng chọn giảng viên"),
    roomId: z.string().min(1, "Vui lòng chọn phòng học"),
    minStudents: z.coerce
      .number<number>({ error: "Vui lòng nhập sĩ số tối thiểu bằng số" })
      .int("Sĩ số tối thiểu phải là số nguyên")
      .min(1, "Sĩ số tối thiểu là 1"),
    maxStudents: z.coerce
      .number<number>({ error: "Vui lòng nhập sĩ số tối đa bằng số" })
      .int("Sĩ số tối đa phải là số nguyên")
      .min(1, "Sĩ số tối đa là 1"),
    startDate: z.string().regex(DATE_PATTERN, "Ngày khai giảng không hợp lệ"),
    sessionCount: z.coerce
      .number<number>({ error: "Vui lòng nhập số buổi học bằng số" })
      .int("Số buổi phải là số nguyên")
      .min(1, "Cần ít nhất 1 buổi học")
      .max(200, "Tối đa 200 buổi học"),
    weeklyPattern: z
      .array(weeklySlotSchema)
      .min(1, "Cần ít nhất một khung giờ trong tuần"),
    note: z.string().max(500, "Ghi chú tối đa 500 ký tự"),
  })
  .superRefine((value, ctx) => {
    if (value.minStudents > value.maxStudents) {
      ctx.addIssue({
        code: "custom",
        message: "Sĩ số tối thiểu không được lớn hơn sĩ số tối đa",
        path: ["minStudents"],
      });
    }
  });

export type CourseFormValues = z.infer<typeof courseFormSchema>;

export const emptyCourseForm: CourseFormValues = {
  code: "",
  name: "",
  skill: "",
  teacherId: "",
  roomId: "",
  minStudents: 5,
  maxStudents: 20,
  startDate: "",
  sessionCount: 10,
  weeklyPattern: [{ weekday: "mon", startTime: "18:00", endTime: "19:30" }],
  note: "",
};
