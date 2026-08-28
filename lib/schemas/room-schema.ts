import { z } from "zod";

import { entityStatusSchema } from "./common";

export const roomFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập mã phòng")
    .max(20, "Mã phòng tối đa 20 ký tự"),
  name: z
    .string()
    .trim()
    .min(2, "Tên phòng tối thiểu 2 ký tự")
    .max(80, "Tên phòng tối đa 80 ký tự"),
  capacity: z.coerce
    .number<number>({ error: "Vui lòng nhập sức chứa bằng số" })
    .int("Sức chứa phải là số nguyên")
    .min(1, "Sức chứa tối thiểu là 1")
    .max(500, "Sức chứa tối đa là 500"),
  location: z.string().trim().max(80, "Vị trí tối đa 80 ký tự"),
  status: entityStatusSchema,
  note: z.string().max(300, "Ghi chú tối đa 300 ký tự"),
});

export type RoomFormValues = z.infer<typeof roomFormSchema>;

export const emptyRoomForm: RoomFormValues = {
  code: "",
  name: "",
  capacity: 20,
  location: "",
  status: "active",
  note: "",
};
