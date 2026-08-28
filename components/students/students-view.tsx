"use client";

import * as React from "react";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ListPageShell } from "@/components/shared/list-page-shell";
import { SearchInput } from "@/components/shared/search-input";
import { SortableHeader } from "@/components/shared/sortable-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/table-skeleton";
import { StudentFormDialog } from "@/components/students/student-form-dialog";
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
import { formatDate } from "@/lib/datetime";
import { canDeleteStudent } from "@/lib/domain/constraints";
import { usePagination } from "@/lib/hooks/use-pagination";
import { useSearch } from "@/lib/hooks/use-search";
import { useTableSort } from "@/lib/hooks/use-table-sort";
import { ENTITY_STATUS_LABELS } from "@/lib/schemas/common";
import { useAppStore } from "@/lib/store/app-store";
import { selectSnapshot } from "@/lib/store/selectors/snapshot";
import { selectStudents } from "@/lib/store/selectors/students";
import type { Student } from "@/lib/types";

type StatusFilter = "all" | "active" | "suspended";

const ALL = "all";

function searchFields(item: Student): string[] {
  return [item.code, item.fullName, item.email, item.phone, item.note];
}

export function StudentsView() {
  const hydrated = useAppStore((state) => state.hydrated);
  const students = useAppStore(selectStudents);
  const removeStudent = useAppStore((state) => state.removeStudent);

  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>(ALL);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Student | undefined>();
  const [pendingDelete, setPendingDelete] = React.useState<
    Student | undefined
  >();
  const [blockedIssues, setBlockedIssues] = React.useState<string[]>([]);

  const filtered = React.useMemo(
    () =>
      students.filter(
        (item) => statusFilter === ALL || item.status === statusFilter
      ),
    [students, statusFilter]
  );

  const { query, setQuery, deferredQuery, results } = useSearch(
    filtered,
    searchFields
  );
  const { sorted, sort, toggle } = useTableSort<Student>(results, {
    key: "code",
    direction: "asc",
  });
  const { page, setPage, pageItems, totalPages, total, from, to } =
    usePagination(sorted, `${deferredQuery}|${statusFilter}`);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };

  const openEdit = (item: Student) => {
    setEditing(item);
    setFormOpen(true);
  };

  /**
   * The constraint is checked before the confirmation box opens, so a blocked
   * record never reaches a dialog that implies it can be removed.
   */
  const requestDelete = (item: Student) => {
    const allowed = canDeleteStudent(
      selectSnapshot(useAppStore.getState()),
      item.id
    );
    if (!allowed.ok) {
      setBlockedIssues(allowed.issues.map((issue) => issue.message));
      return;
    }
    setPendingDelete(item);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const result = removeStudent(pendingDelete.id);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      setPendingDelete(undefined);
      return;
    }
    toast.success(`Đã xóa học viên "${pendingDelete.fullName}".`);
    setPendingDelete(undefined);
  };

  const hasFilters = query.trim() !== "" || statusFilter !== ALL;

  const clearFilters = () => {
    setQuery("");
    setStatusFilter(ALL);
  };

  return (
    <ListPageShell
      title="Học viên"
      description="Hồ sơ học viên của trung tâm."
      action={
        <Button onClick={openCreate}>
          <Plus aria-hidden />
          Thêm học viên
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
            <SelectTrigger
              className="w-full sm:w-44"
              aria-label="Lọc trạng thái"
            >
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
      ) : students.length === 0 ? (
        <EmptyState
          title="Chưa có học viên nào"
          description="Thêm học viên đầu tiên để bắt đầu quản lý đăng ký khóa học."
          action={
            <Button onClick={openCreate}>
              <Plus aria-hidden />
              Thêm học viên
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
              <SortableHeader<Student>
                columnKey="code"
                label="Mã"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Student>
                columnKey="fullName"
                label="Họ tên"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Student>
                columnKey="dateOfBirth"
                label="Ngày sinh"
                sort={sort}
                onToggle={toggle}
              />
              <TableHead scope="col">Điện thoại</TableHead>
              <TableHead scope="col">Email</TableHead>
              <SortableHeader<Student>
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
                <TableCell>
                  {item.dateOfBirth ? formatDate(item.dateOfBirth) : "—"}
                </TableCell>
                <TableCell>{item.phone || "—"}</TableCell>
                <TableCell>{item.email || "—"}</TableCell>
                <TableCell>
                  <StatusBadge
                    label={ENTITY_STATUS_LABELS[item.status]}
                    tone={item.status === "active" ? "success" : "muted"}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Thao tác với học viên ${item.fullName}`}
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
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <StudentFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        student={editing}
      />

      <ConfirmDialog
        open={pendingDelete !== undefined}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(undefined);
        }}
        title="Xóa học viên?"
        description={
          pendingDelete
            ? `Học viên "${pendingDelete.fullName}" sẽ bị xóa khỏi hệ thống. Thao tác này không thể hoàn tác.`
            : undefined
        }
        confirmLabel="Xóa học viên"
        onConfirm={confirmDelete}
      />

      <ConstraintErrorDialog
        open={blockedIssues.length > 0}
        onOpenChange={(open) => {
          if (!open) setBlockedIssues([]);
        }}
        title="Không thể xóa học viên"
        description="Hồ sơ đang bị ràng buộc nên dữ liệu chưa thay đổi."
        issues={blockedIssues}
      />
    </ListPageShell>
  );
}
