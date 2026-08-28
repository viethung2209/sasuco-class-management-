"use client";

import * as React from "react";
import { UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
import { formatDateTime } from "@/lib/datetime";
import { usePagination } from "@/lib/hooks/use-pagination";
import { useSearch } from "@/lib/hooks/use-search";
import { useAppStore } from "@/lib/store/app-store";
import { selectEnrollments } from "@/lib/store/selectors/enrollments";
import {
  selectActiveStudents,
  selectStudents,
} from "@/lib/store/selectors/students";
import type { Course, Enrollment, Student } from "@/lib/types";

type EnrollmentRow = { enrollment: Enrollment; student: Student | undefined };

function searchFields(row: EnrollmentRow): string[] {
  const student = row.student;
  if (!student) return [];
  return [student.code, student.fullName, student.email, student.phone];
}

export function CourseEnrollmentsPanel({ course }: { course: Course }) {
  const enrollments = useAppStore(selectEnrollments);
  const students = useAppStore(selectStudents);
  const activeStudents = useAppStore(selectActiveStudents);
  const enroll = useAppStore((state) => state.enroll);
  const unenroll = useAppStore((state) => state.unenroll);

  const [selectedStudentId, setSelectedStudentId] = React.useState("");
  const [blockedIssues, setBlockedIssues] = React.useState<string[]>([]);
  const [historyOpen, setHistoryOpen] = React.useState(false);

  const studentsById = React.useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students]
  );

  const courseEnrollments = React.useMemo(
    () => enrollments.filter((item) => item.courseId === course.id),
    [enrollments, course.id]
  );

  const activeRows = React.useMemo<EnrollmentRow[]>(
    () =>
      courseEnrollments
        .filter((item) => item.status === "active")
        .map((enrollment) => ({
          enrollment,
          student: studentsById.get(enrollment.studentId),
        })),
    [courseEnrollments, studentsById]
  );

  const cancelledRows = React.useMemo<EnrollmentRow[]>(
    () =>
      courseEnrollments
        .filter((item) => item.status === "cancelled")
        .map((enrollment) => ({
          enrollment,
          student: studentsById.get(enrollment.studentId),
        })),
    [courseEnrollments, studentsById]
  );

  const enrolledIds = React.useMemo(
    () => new Set(activeRows.map((row) => row.enrollment.studentId)),
    [activeRows]
  );

  const candidates = React.useMemo(
    () => activeStudents.filter((student) => !enrolledIds.has(student.id)),
    [activeStudents, enrolledIds]
  );

  const { query, setQuery, deferredQuery, results } = useSearch(
    activeRows,
    searchFields
  );
  const { page, setPage, pageItems, totalPages, total, from, to } =
    usePagination(results, deferredQuery);

  const handleEnroll = () => {
    if (!selectedStudentId) return;
    const result = enroll(course.id, selectedStudentId);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      return;
    }
    const student = studentsById.get(selectedStudentId);
    toast.success(`Đã đăng ký học viên "${student?.fullName ?? ""}".`);
    setSelectedStudentId("");
  };

  const handleUnenroll = (row: EnrollmentRow) => {
    const result = unenroll(row.enrollment.id);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      return;
    }
    toast.success(
      `Đã hủy đăng ký của học viên "${row.student?.fullName ?? ""}".`
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-2">
          <Label htmlFor="enroll-student">Đăng ký học viên</Label>
          <Select
            value={selectedStudentId}
            onValueChange={setSelectedStudentId}
          >
            <SelectTrigger id="enroll-student" className="w-full sm:w-72">
              <SelectValue placeholder="Chọn học viên..." />
            </SelectTrigger>
            <SelectContent>
              {candidates.map((student) => (
                <SelectItem key={student.id} value={student.id}>
                  {student.code} — {student.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleEnroll} disabled={!selectedStudentId}>
          <UserPlus aria-hidden />
          Đăng ký
        </Button>

        <p className="text-muted-foreground ml-auto text-sm">
          Sĩ số hiện tại: {activeRows.length}/{course.maxStudents} chỗ
        </p>
      </div>

      {activeRows.length > 0 ? (
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Tìm theo mã, tên, email hoặc số điện thoại..."
        />
      ) : null}

      {activeRows.length === 0 ? (
        <EmptyState
          title="Khóa học chưa có học viên đăng ký"
          description={
            candidates.length === 0
              ? "Chưa có học viên hoạt động nào để đăng ký."
              : "Chọn học viên ở trên để đăng ký vào khóa này."
          }
        />
      ) : total === 0 ? (
        <EmptyState
          title={`Không tìm thấy kết quả cho "${query}"`}
          description="Thử từ khóa khác."
          action={
            <Button variant="outline" onClick={() => setQuery("")}>
              Xóa bộ lọc
            </Button>
          }
        />
      ) : (
        <>
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Mã học viên</TableHead>
                  <TableHead scope="col">Họ và tên</TableHead>
                  <TableHead scope="col">Điện thoại</TableHead>
                  <TableHead scope="col">Ngày đăng ký</TableHead>
                  <TableHead scope="col" className="text-right">
                    Thao tác
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {pageItems.map((row) => (
                  <TableRow key={row.enrollment.id}>
                    <TableCell className="font-medium">
                      {row.student?.code ?? "—"}
                    </TableCell>
                    <TableCell>{row.student?.fullName ?? "—"}</TableCell>
                    <TableCell>{row.student?.phone || "—"}</TableCell>
                    <TableCell>
                      {formatDateTime(row.enrollment.enrolledAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleUnenroll(row)}
                      >
                        <UserMinus aria-hidden />
                        Hủy đăng ký
                      </Button>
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

      {cancelledRows.length > 0 ? (
        <div className="rounded-lg border p-3">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((value) => !value)}
          >
            {historyOpen ? "Ẩn" : "Xem"} lịch sử đăng ký đã hủy (
            {cancelledRows.length})
          </Button>

          {historyOpen ? (
            <ul className="mt-3 space-y-2 text-sm">
              {cancelledRows.map((row) => (
                <li key={row.enrollment.id} className="text-muted-foreground">
                  {row.student?.fullName ?? "Học viên đã bị xóa"} · đăng ký{" "}
                  {formatDateTime(row.enrollment.enrolledAt)} · hủy{" "}
                  {formatDateTime(row.enrollment.cancelledAt ?? "")}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <ConstraintErrorDialog
        open={blockedIssues.length > 0}
        onOpenChange={(open) => !open && setBlockedIssues([])}
        title="Không thể thực hiện đăng ký"
        description="Dữ liệu chưa thay đổi. Hãy xử lý các vấn đề dưới đây rồi thử lại."
        issues={blockedIssues}
      />
    </div>
  );
}
