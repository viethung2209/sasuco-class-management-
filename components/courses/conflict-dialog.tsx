"use client";

import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { formatConflictLines, type Conflict } from "@/lib/domain/conflict";

/**
 * Schedule clashes are shown in a dialog rather than a toast: business-rules
 * §3.4 requires every line to stay readable, so the list scrolls in place.
 */
export function ConflictDialog({
  open,
  onOpenChange,
  conflicts,
  title = "Lịch bị trùng",
  description = "Thao tác đã bị chặn, dữ liệu chưa thay đổi. Hãy xử lý các xung đột dưới đây rồi thử lại.",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conflicts: Conflict[];
  title?: string;
  description?: string;
}) {
  return (
    <ConstraintErrorDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      issues={formatConflictLines(conflicts)}
    />
  );
}
