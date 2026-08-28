"use client";

import * as React from "react";
import Link from "next/link";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ListPageShell } from "@/components/shared/list-page-shell";
import { SearchInput } from "@/components/shared/search-input";
import { SortableHeader } from "@/components/shared/sortable-header";
import { TableSkeleton } from "@/components/shared/table-skeleton";
import { CourseFormDialog } from "@/components/courses/course-form-dialog";
import { CourseStatusBadge } from "@/components/courses/course-status-badge";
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
import { countActiveEnrollments } from "@/lib/domain/constraints";
import { usePagination } from "@/lib/hooks/use-pagination";
import { useSearch } from "@/lib/hooks/use-search";
import { useTableSort } from "@/lib/hooks/use-table-sort";
import {
  COURSE_STATUSES,
  COURSE_STATUS_LABELS,
} from "@/lib/schemas/course-schema";
import { useAppStore } from "@/lib/store/app-store";
import { selectCourses } from "@/lib/store/selectors/courses";
import { selectEnrollments } from "@/lib/store/selectors/enrollments";
import { selectRooms } from "@/lib/store/selectors/rooms";
import { selectStaff } from "@/lib/store/selectors/staff";
import type { Course, CourseStatus } from "@/lib/types";

const ALL = "all";

type StatusFilter = CourseStatus | typeof ALL;

function searchFields(course: Course): string[] {
  return [course.code, course.name, course.skill];
}

export function CoursesView() {
  const hydrated = useAppStore((state) => state.hydrated);
  const courses = useAppStore(selectCourses);
  const enrollments = useAppStore(selectEnrollments);
  const staff = useAppStore(selectStaff);
  const rooms = useAppStore(selectRooms);
  const removeCourse = useAppStore((state) => state.removeCourse);

  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>(ALL);
  const [teacherFilter, setTeacherFilter] = React.useState<string>(ALL);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Course | undefined>();
  const [pendingDelete, setPendingDelete] = React.useState<Course | undefined>();
  const [blockedIssues, setBlockedIssues] = React.useState<string[]>([]);

  const teacherNames = React.useMemo(
    () => new Map(staff.map((item) => [item.id, item.fullName])),
    [staff]
  );
  const roomCodes = React.useMemo(
    () => new Map(rooms.map((item) => [item.id, item.code])),
    [rooms]
  );

  const teachers = React.useMemo(
    () => staff.filter((item) => item.role === "teacher"),
    [staff]
  );

  const filtered = React.useMemo(
    () =>
      courses.filter(
        (course) =>
          (statusFilter === ALL || course.status === statusFilter) &&
          (teacherFilter === ALL || course.teacherId === teacherFilter)
      ),
    [courses, statusFilter, teacherFilter]
  );

  const { query, setQuery, deferredQuery, results } = useSearch(
    filtered,
    searchFields
  );
  const { sorted, sort, toggle } = useTableSort<Course>(results, {
    key: "code",
    direction: "asc",
  });
  const { page, setPage, pageItems, totalPages, total, from, to } =
    usePagination(sorted, `${deferredQuery}|${statusFilter}|${teacherFilter}`);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };

  const openEdit = (course: Course) => {
    setEditing(course);
    setFormOpen(true);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const result = removeCourse(pendingDelete.id);
    setPendingDelete(undefined);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      return;
    }
    toast.success(`Đã xóa khóa học "${pendingDelete.code}".`);
  };

  const hasFilters =
    query.trim() !== "" || statusFilter !== ALL || teacherFilter !== ALL;

  const clearFilters = () => {
    setQuery("");
    setStatusFilter(ALL);
    setTeacherFilter(ALL);
  };

  return (
    <ListPageShell
      title="Khóa học"
      description="Tạo khóa, sinh lịch buổi học và theo dõi sĩ số."
      action={
        <Button onClick={openCreate}>
          <Plus aria-hidden />
          Thêm khóa học
        </Button>
      }
      filters={
        <>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Tìm theo mã, tên khóa hoặc kỹ năng..."
          />

          <Select
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as StatusFilter)}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label="Lọc trạng thái">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả trạng thái</SelectItem>
              {COURSE_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {COURSE_STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={teacherFilter} onValueChange={setTeacherFilter}>
            <SelectTrigger className="w-full sm:w-56" aria-label="Lọc giảng viên">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả giảng viên</SelectItem>
              {teachers.map((teacher) => (
                <SelectItem key={teacher.id} value={teacher.id}>
                  {teacher.fullName}
                </SelectItem>
              ))}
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
      ) : courses.length === 0 ? (
        <EmptyState
          title="Chưa có khóa học nào"
          description="Tạo khóa học đầu tiên để sinh lịch buổi học và nhận đăng ký."
          action={
            <Button onClick={openCreate}>
              <Plus aria-hidden />
              Thêm khóa học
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
              <SortableHeader<Course>
                columnKey="code"
                label="Mã"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Course>
                columnKey="name"
                label="Tên khóa"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Course>
                columnKey="skill"
                label="Kỹ năng"
                sort={sort}
                onToggle={toggle}
              />
              <TableHead scope="col">Giảng viên</TableHead>
              <TableHead scope="col">Phòng</TableHead>
              <SortableHeader<Course>
                columnKey="startDate"
                label="Bắt đầu"
                sort={sort}
                onToggle={toggle}
              />
              <TableHead scope="col">Sĩ số</TableHead>
              <SortableHeader<Course>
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
            {pageItems.map((course) => (
              <TableRow key={course.id}>
                <TableCell className="font-medium">
                  <Link
                    href={`/courses/${course.id}`}
                    className="hover:underline"
                  >
                    {course.code}
                  </Link>
                </TableCell>
                <TableCell>{course.name}</TableCell>
                <TableCell>{course.skill}</TableCell>
                <TableCell>
                  {teacherNames.get(course.teacherId) ?? "—"}
                </TableCell>
                <TableCell>{roomCodes.get(course.roomId) ?? "—"}</TableCell>
                <TableCell>{formatDate(course.startDate)}</TableCell>
                <TableCell>
                  {countActiveEnrollments(enrollments, course.id)}/
                  {course.maxStudents}
                </TableCell>
                <TableCell>
                  <CourseStatusBadge status={course.status} />
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Thao tác với khóa học ${course.code}`}
                      >
                        <MoreHorizontal aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/courses/${course.id}`}>Xem chi tiết</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => openEdit(course)}>
                        <Pencil aria-hidden />
                        Sửa
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setPendingDelete(course)}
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

      <CourseFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        course={editing}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(undefined)}
        title="Xóa khóa học?"
        description={
          pendingDelete
            ? `Khóa học "${pendingDelete.code} — ${pendingDelete.name}" cùng toàn bộ buổi học và đăng ký của khóa sẽ bị xóa vĩnh viễn.`
            : undefined
        }
        confirmLabel="Xóa khóa học"
        onConfirm={confirmDelete}
      />

      <ConstraintErrorDialog
        open={blockedIssues.length > 0}
        onOpenChange={(open) => !open && setBlockedIssues([])}
        title="Không thể xóa khóa học"
        issues={blockedIssues}
      />
    </ListPageShell>
  );
}
