import { z } from "zod";

import { WEEKDAYS as WEEKDAY_VALUES } from "@/lib/constants";

/** 24h clock, matches the value produced by <input type="time">. */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Storage format for calendar dates, matches <input type="date">. */
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const ENTITY_STATUSES = ["active", "suspended"] as const;

export const ENTITY_STATUS_LABELS: Record<
  (typeof ENTITY_STATUSES)[number],
  string
> = {
  active: "Hoạt động",
  suspended: "Tạm ngừng",
};

/**
 * Week order and labels have a single definition in `lib/constants.ts`; they
 * are re-exported here so schema callers keep one import, and so the form
 * pickers and the schedule tables can never drift apart.
 */
export { WEEKDAYS, WEEKDAY_LABELS } from "@/lib/constants";

/**
 * Optional free-text fields are modelled as `"" | value` rather than `undefined`
 * so react-hook-form can keep every input controlled with a plain string.
 */
export const optionalEmail = z.union([z.literal(""), z.email("Email không hợp lệ")]);

export const optionalPhone = z.union([
  z.literal(""),
  z.string().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số và bắt đầu bằng 0"),
]);

export const entityStatusSchema = z.enum(ENTITY_STATUSES);

export const weekdaySchema = z.enum(WEEKDAY_VALUES);

export const weeklySlotSchema = z
  .object({
    weekday: weekdaySchema,
    startTime: z.string().regex(TIME_PATTERN, "Giờ bắt đầu không hợp lệ"),
    endTime: z.string().regex(TIME_PATTERN, "Giờ kết thúc không hợp lệ"),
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
