import type { CourseFormValues } from "@/lib/schemas/course-schema";
import type { RoomFormValues } from "@/lib/schemas/room-schema";
import type { SessionFormValues } from "@/lib/schemas/session-schema";
import type { StaffFormValues } from "@/lib/schemas/staff-schema";
import type { StudentFormValues } from "@/lib/schemas/student-schema";

export type EntityStatus = "active" | "suspended";
export type StaffRole = "teacher" | "staff";
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type CourseStatus =
  | "draft"
  | "open"
  | "running"
  | "completed"
  | "cancelled";
export type SessionStatus = "scheduled" | "cancelled";
export type EnrollmentStatus = "active" | "cancelled";

/** Fields every persisted record carries on top of its form values. */
type RecordMeta = {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export type Staff = StaffFormValues & RecordMeta;

export type Room = RoomFormValues & RecordMeta;

export type Student = StudentFormValues & RecordMeta;

export type Course = CourseFormValues &
  RecordMeta & {
    status: CourseStatus;
    cancelReason?: string;
  };

export type Session = SessionFormValues &
  RecordMeta & {
    courseId: string;
    status: SessionStatus;
  };

export type Enrollment = RecordMeta & {
  courseId: string;
  studentId: string;
  enrolledAt: string;
  status: EnrollmentStatus;
  cancelledAt?: string;
};

export type WeeklySlot = {
  weekday: Weekday;
  startTime: string;
  endTime: string;
};
