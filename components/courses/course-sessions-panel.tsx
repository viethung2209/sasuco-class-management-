"use client";

import * as React from "react";
import { Ban, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { SessionFormDialog } from "@/components/courses/session-form-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatTimeRange } from "@/lib/datetime";
import { usePagination } from "@/lib/hooks/use-pagination";
import { SESSION_STATUS_LABELS } from "@/lib/schemas/session-schema";
import { useAppStore } from "@/lib/store/app-store";
import { selectRooms } from "@/lib/store/selectors/rooms";
import { selectSessionsByCourse } from "@/lib/store/selectors/sessions";
import { selectStaff } from "@/lib/store/selectors/staff";
import type { Course, Session } from "@/lib/types";

export function CourseSessionsPanel({ course }: { course: Course }) {
  const sessions = useAppStore(selectSessionsByCourse(course.id));
  const staff = useAppStore(selectStaff);
  const rooms = useAppStore(selectRooms);
  const cancelSession = useAppStore((state) => state.cancelSession);
  const removeSession = useAppStore((state) => state.removeSession);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Session | undefined>();
  const [pendingDelete, setPendingDelete] = React.useState<Session | undefined>();
  const [blockedIssues, setBlockedIssues] = React.useState<string[]>([]);

  const teacherNames = React.useMemo(
    () => new Map(staff.map((item) => [item.id, item.fullName])),
    [staff]
  );
  const roomCodes = React.useMemo(
    () => new Map(rooms.map((item) => [item.id, item.code])),
    [rooms]
  );

  const { page, setPage, pageItems, totalPages, total, from, to } =
    usePagination(sessions, course.id);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };

  const openEdit = (session: Session) => {
    setEditing(session);
    setFormOpen(true);
  };

  const handleCancel = (session: Session) => {
    const result = cancelSession(session.id);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      return;
    }
    toast.success(`Đã hủy buổi học ngày ${formatDate(session.date)}.`);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const result = removeSession(pendingDelete.id);
    const date = pendingDelete.date;
    setPendingDelete(undefined);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      return;
    }
    toast.success(`Đã xóa buổi học ngày ${formatDate(date)}.`);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus aria-hidden />
          Thêm buổi học
        </Button>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          title="Khóa học chưa có buổi học nào"
          description="Thêm buổi học thủ công, hoặc sửa khóa và chọn sinh lại lịch."
          action={
            <Button onClick={openCreate}>
              <Plus aria-hidden />
              Thêm buổi học
            </Button>
          }
        />
      ) : (
        <>
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Ngày</TableHead>
                  <TableHead scope="col">Giờ</TableHead>
                  <TableHead scope="col">Phòng</TableHead>
                  <TableHead scope="col">Giảng viên</TableHead>
                  <TableHead scope="col">Trạng thái</TableHead>
                  <TableHead scope="col" className="text-right">
                    Thao tác
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {pageItems.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell className="font-medium">
                      {formatDate(session.date)}
                    </TableCell>
                    <TableCell>
                      {formatTimeRange(session.startTime, session.endTime)}
                    </TableCell>
                    <TableCell>{roomCodes.get(session.roomId) ?? "—"}</TableCell>
                    <TableCell>
                      {teacherNames.get(session.teacherId) ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        label={SESSION_STATUS_LABELS[session.status]}
                        tone={
                          session.status === "scheduled" ? "success" : "danger"
                        }
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Thao tác với buổi học ngày ${formatDate(session.date)}`}
                          >
                            <MoreHorizontal aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => openEdit(session)}>
                            <Pencil aria-hidden />
                            Sửa / dời buổi
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={session.status === "cancelled"}
                            onSelect={() => handleCancel(session)}
                          >
                            <Ban aria-hidden />
                            Hủy buổi
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => setPendingDelete(session)}
                          >
                            <Trash2 aria-hidden />
                            Xóa buổi
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <DataTablePagination
            page={page}
            totalPages={totalPages}
            total={total}
            from={from}
            to={to}
            onPageChange={setPage}
          />
        </>
      )}

      <SessionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        course={course}
        session={editing}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(undefined)}
        title="Xóa buổi học?"
        description={
          pendingDelete
            ? `Buổi học ngày ${formatDate(pendingDelete.date)} sẽ bị xóa khỏi lịch của khóa.`
            : undefined
        }
        confirmLabel="Xóa buổi học"
        onConfirm={confirmDelete}
      />

      <ConstraintErrorDialog
        open={blockedIssues.length > 0}
        onOpenChange={(open) => !open && setBlockedIssues([])}
        title="Thao tác bị chặn"
        description="Dữ liệu chưa thay đổi. Hãy xử lý các vấn đề dưới đây rồi thử lại."
        issues={blockedIssues}
      />
    </div>
  );
}
