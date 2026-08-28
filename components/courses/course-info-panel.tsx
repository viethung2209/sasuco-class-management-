"use client";

import * as React from "react";
import { toast } from "sonner";

import { CourseStatusBadge } from "@/components/courses/course-status-badge";
import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatTimeRange } from "@/lib/datetime";
import { WEEKDAY_LABELS } from "@/lib/constants";
import { COURSE_TRANSITIONS } from "@/lib/domain/lifecycle";
import { COURSE_STATUS_LABELS } from "@/lib/schemas/course-schema";
import { useAppStore } from "@/lib/store/app-store";
import { selectRoomById } from "@/lib/store/selectors/rooms";
import { selectStaffById } from "@/lib/store/selectors/staff";
import type { Course, CourseStatus } from "@/lib/types";

/** Button wording per transition — business-rules §5.1. */
const TRANSITION_LABELS: Record<CourseStatus, string> = {
  draft: "Chuyển về nháp",
  open: "Mở tuyển sinh",
  running: "Khai giảng",
  completed: "Kết thúc",
  cancelled: "Hủy khóa học",
};

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}

export function CourseInfoPanel({
  course,
  enrolledCount,
}: {
  course: Course;
  enrolledCount: number;
}) {
  const changeCourseStatus = useAppStore((state) => state.changeCourseStatus);
  const teacher = useAppStore(selectStaffById(course.teacherId));
  const room = useAppStore(selectRoomById(course.roomId));

  const [blockedIssues, setBlockedIssues] = React.useState<string[]>([]);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState("");

  const applyStatus = (to: CourseStatus, reason?: string) => {
    const result = changeCourseStatus(course.id, to, reason);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      return false;
    }
    toast.success(
      `Đã chuyển khóa học "${course.code}" sang "${COURSE_STATUS_LABELS[to]}".`
    );
    return true;
  };

  const nextStatuses = COURSE_TRANSITIONS[course.status];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {nextStatuses.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Khóa học đã ở trạng thái kết thúc, không chuyển tiếp được nữa.
          </p>
        ) : (
          nextStatuses.map((status) =>
            status === "cancelled" ? (
              <Button
                key={status}
                variant="destructive"
                onClick={() => {
                  setCancelReason("");
                  setCancelOpen(true);
                }}
              >
                {TRANSITION_LABELS.cancelled}
              </Button>
            ) : (
              <Button key={status} onClick={() => applyStatus(status)}>
                {TRANSITION_LABELS[status]}
              </Button>
            )
          )
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Mã khóa học" value={course.code} />
        <Field label="Tên khóa học" value={course.name} />
        <Field label="Kỹ năng đào tạo" value={course.skill} />
        <Field
          label="Giảng viên"
          value={teacher ? teacher.fullName : "Chưa xác định"}
        />
        <Field
          label="Phòng học"
          value={room ? `${room.code} — ${room.name}` : "Chưa xác định"}
        />
        <Field label="Ngày khai giảng" value={formatDate(course.startDate)} />
        <Field label="Số buổi theo kế hoạch" value={`${course.sessionCount} buổi`} />
        <Field
          label="Sĩ số"
          value={`${enrolledCount}/${course.maxStudents} chỗ (tối thiểu ${course.minStudents})`}
        />
        <Field
          label="Trạng thái"
          value={<CourseStatusBadge status={course.status} />}
        />
        <div className="space-y-1 sm:col-span-2 lg:col-span-3">
          <p className="text-muted-foreground text-sm">Khung giờ trong tuần</p>
          <ul className="font-medium">
            {course.weeklyPattern.map((slot, index) => (
              <li key={`${slot.weekday}-${slot.startTime}-${index}`}>
                {WEEKDAY_LABELS[slot.weekday]} ·{" "}
                {formatTimeRange(slot.startTime, slot.endTime)}
              </li>
            ))}
          </ul>
        </div>
        {course.cancelReason ? (
          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Lý do hủy" value={course.cancelReason} />
          </div>
        ) : null}
        {course.note ? (
          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Ghi chú" value={course.note} />
          </div>
        ) : null}
      </div>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hủy khóa học?</DialogTitle>
            <DialogDescription>
              Khóa học {`"${course.code} — ${course.name}"`} sẽ chuyển sang trạng
              thái Đã hủy và không nhận đăng ký nữa.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="cancel-reason">Lý do hủy *</Label>
            <Textarea
              id="cancel-reason"
              rows={3}
              aria-required
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Ví dụ: không đủ sĩ số tối thiểu."
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              Đóng
            </Button>
            <Button
              variant="destructive"
              disabled={cancelReason.trim() === ""}
              onClick={() => {
                if (applyStatus("cancelled", cancelReason)) setCancelOpen(false);
              }}
            >
              Xác nhận hủy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConstraintErrorDialog
        open={blockedIssues.length > 0}
        onOpenChange={(open) => !open && setBlockedIssues([])}
        title="Không thể đổi trạng thái khóa học"
        issues={blockedIssues}
      />
    </div>
  );
}
