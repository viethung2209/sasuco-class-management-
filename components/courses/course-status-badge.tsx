import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import { COURSE_STATUS_LABELS } from "@/lib/schemas/course-schema";
import type { CourseStatus } from "@/lib/types";

const STATUS_TONES: Record<CourseStatus, StatusTone> = {
  draft: "outline",
  open: "info",
  running: "success",
  completed: "neutral",
  cancelled: "danger",
};

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return (
    <StatusBadge
      label={COURSE_STATUS_LABELS[status]}
      tone={STATUS_TONES[status]}
    />
  );
}
