"use client";

import * as React from "react";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ExportButton } from "@/components/reports/export-button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ListPageShell } from "@/components/shared/list-page-shell";
import { SearchInput } from "@/components/shared/search-input";
import { SortableHeader } from "@/components/shared/sortable-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/table-skeleton";
import { StaffFormDialog } from "@/components/staff/staff-form-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { canDeleteStaff } from "@/lib/domain/constraints";
import type { DomainSnapshot } from "@/lib/domain/snapshot";
import {
  buildTeacherSchedule,
  teacherScheduleFileName,
} from "@/lib/export/teacher-schedule";
import { usePagination } from "@/lib/hooks/use-pagination";
import { useSearch } from "@/lib/hooks/use-search";
import { useTableSort } from "@/lib/hooks/use-table-sort";
import { ENTITY_STATUS_LABELS } from "@/lib/schemas/common";
import { STAFF_ROLE_LABELS } from "@/lib/schemas/staff-schema";
import { useAppStore } from "@/lib/store/app-store";
import { selectStaff } from "@/lib/store/selectors/staff";
import { selectSnapshot } from "@/lib/store/selectors/snapshot";
import type { Staff } from "@/lib/types";

type StatusFilter = "all" | "active" | "suspended";
type RoleFilter = "all" | "teacher" | "staff";

const ALL = "all";

/**
 * Full teaching history of one teacher: the range is derived from the sessions
 * that exist, so the row-level export needs no date picker. An empty range
 * means the teacher has no session at all and the button warns instead.
 */
function buildFullSchedule(teacherId: string) {
  return (s: DomainSnapshot) => {
    const dates = s.sessions
      .filter((session) => session.teacherId === teacherId)
      .map((session) => session.date)
      .sort();

    if (dates.length === 0) return [];
    return buildTeacherSchedule(s, teacherId, dates[0], dates[dates.length - 1]);
  };
}

function searchFields(item: Staff): string[] {
  return [
    item.code,
    item.fullName,
    item.email,
    item.phone,
    item.note,
    ...item.specialties,
  ];
}

export function StaffView() {
  const hydrated = useAppStore((state) => state.hydrated);
  const staff = useAppStore(selectStaff);
  const removeStaff = useAppStore((state) => state.removeStaff);

  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>(ALL);
  const [roleFilter, setRoleFilter] = React.useState<RoleFilter>(ALL);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Staff | undefined>();
  const [pendingDelete, setPendingDelete] = React.useState<Staff | undefined>();
  const [blockedIssues, setBlockedIssues] = React.useState<string[]>([]);

  const filtered = React.useMemo(
    () =>
      staff.filter(
        (item) =>
          (statusFilter === ALL || item.status === statusFilter) &&
          (roleFilter === ALL || item.role === roleFilter)
      ),
    [staff, statusFilter, roleFilter]
  );

  const { query, setQuery, deferredQuery, results } = useSearch(
    filtered,
    searchFields
  );
  const { sorted, sort, toggle } = useTableSort<Staff>(results, {
    key: "code",
    direction: "asc",
  });
  const { page, setPage, pageItems, totalPages, total, from, to } =
    usePagination(sorted, `${deferredQuery}|${statusFilter}|${roleFilter}`);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };

  const openEdit = (item: Staff) => {
    setEditing(item);
    setFormOpen(true);
  };

  /**
   * The constraint is checked before the confirmation box opens, so a blocked
   * record never reaches a dialog that implies it can be removed.
   */
  const requestDelete = (item: Staff) => {
    const allowed = canDeleteStaff(selectSnapshot(useAppStore.getState()), item.id);
    if (!allowed.ok) {
      setBlockedIssues(allowed.issues.map((issue) => issue.message));
      return;
    }
    setPendingDelete(item);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const result = removeStaff(pendingDelete.id);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      setPendingDelete(undefined);
      return;
    }
    toast.success(`Đã xóa nhân sự "${pendingDelete.fullName}".`);
    setPendingDelete(undefined);
  };

  const hasFilters =
    query.trim() !== "" || statusFilter !== ALL || roleFilter !== ALL;

  const clearFilters = () => {
    setQuery("");
    setStatusFilter(ALL);
    setRoleFilter(ALL);
  };

  return (
    <ListPageShell
      title="Nhân sự"
      description="Giảng viên và nhân viên của trung tâm."
      action={
        <Button onClick={openCreate}>
          <Plus aria-hidden />
          Thêm nhân sự
        </Button>
      }
      filters={
        <>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Tìm theo tên, mã, email hoặc số điện thoại..."
          />

          <Select
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as StatusFilter)}
          >
            <SelectTrigger className="w-full sm:w-44" aria-label="Lọc trạng thái">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="active">
                {ENTITY_STATUS_LABELS.active}
              </SelectItem>
              <SelectItem value="suspended">
                {ENTITY_STATUS_LABELS.suspended}
              </SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={roleFilter}
            onValueChange={(value) => setRoleFilter(value as RoleFilter)}
          >
            <SelectTrigger className="w-full sm:w-44" aria-label="Lọc vai trò">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả vai trò</SelectItem>
              <SelectItem value="teacher">
                {STAFF_ROLE_LABELS.teacher}
              </SelectItem>
              <SelectItem value="staff">{STAFF_ROLE_LABELS.staff}</SelectItem>
            </SelectContent>
          </Select>
        </>
      }
      pagination={
        <DataTablePagination
          page={page}
          totalPages={totalPages}
          total={total}
          from={from}
          to={to}
          onPageChange={setPage}
        />
      }
    >
      {!hydrated ? (
        <TableSkeleton />
      ) : staff.length === 0 ? (
        <EmptyState
          title="Chưa có nhân sự nào"
          description="Thêm giảng viên hoặc nhân viên đầu tiên để bắt đầu xếp lịch."
          action={
            <Button onClick={openCreate}>
              <Plus aria-hidden />
              Thêm nhân sự
            </Button>
          }
        />
      ) : total === 0 ? (
        <EmptyState
          title={`Không tìm thấy kết quả cho "${query}"`}
          description="Thử từ khóa khác hoặc bỏ bớt bộ lọc."
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Xóa bộ lọc
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHeader<Staff>
                columnKey="code"
                label="Mã"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Staff>
                columnKey="fullName"
                label="Họ tên"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Staff>
                columnKey="role"
                label="Vai trò"
                sort={sort}
                onToggle={toggle}
              />
              <TableHead scope="col">Chuyên môn</TableHead>
              <TableHead scope="col">Điện thoại</TableHead>
              <SortableHeader<Staff>
                columnKey="status"
                label="Trạng thái"
                sort={sort}
                onToggle={toggle}
              />
              <TableHead scope="col" className="text-right">
                Thao tác
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {pageItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.code}</TableCell>
                <TableCell>{item.fullName}</TableCell>
                <TableCell>{STAFF_ROLE_LABELS[item.role]}</TableCell>
                <TableCell>
                  {item.specialties.length > 0
                    ? item.specialties.join(", ")
                    : "—"}
                </TableCell>
                <TableCell>{item.phone || "—"}</TableCell>
                <TableCell>
                  <StatusBadge
                    label={ENTITY_STATUS_LABELS[item.status]}
                    tone={item.status === "active" ? "success" : "muted"}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    {item.role === "teacher" ? (
                      <ExportButton
                        label="Xuất lịch dạy"
                        variant="outline"
                        size="sm"
                        fileName={teacherScheduleFileName(item.code)}
                        build={buildFullSchedule(item.id)}
                      />
                    ) : null}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Thao tác với nhân sự ${item.fullName}`}
                        >
                          <MoreHorizontal aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => openEdit(item)}>
                          <Pencil aria-hidden />
                          Sửa
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => requestDelete(item)}
                        >
                          <Trash2 aria-hidden />
                          Xóa
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <StaffFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        staff={editing}
      />

      <ConfirmDialog
        open={pendingDelete !== undefined}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(undefined);
        }}
        title="Xóa nhân sự?"
        description={
          pendingDelete
            ? `Nhân sự "${pendingDelete.fullName}" sẽ bị xóa khỏi hệ thống. Thao tác này không thể hoàn tác.`
            : undefined
        }
        confirmLabel="Xóa nhân sự"
        onConfirm={confirmDelete}
      />

      <ConstraintErrorDialog
        open={blockedIssues.length > 0}
        onOpenChange={(open) => {
          if (!open) setBlockedIssues([]);
        }}
        title="Không thể xóa nhân sự"
        description="Hồ sơ đang bị ràng buộc nên dữ liệu chưa thay đổi."
        issues={blockedIssues}
      />
    </ListPageShell>
  );
}
