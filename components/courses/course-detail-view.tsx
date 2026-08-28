"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";

import { CourseEnrollmentsPanel } from "@/components/courses/course-enrollments-panel";
import { CourseFormDialog } from "@/components/courses/course-form-dialog";
import { CourseInfoPanel } from "@/components/courses/course-info-panel";
import { CourseSessionsPanel } from "@/components/courses/course-sessions-panel";
import { CourseStatusBadge } from "@/components/courses/course-status-badge";
import { ExportButton } from "@/components/reports/export-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/table-skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppStore } from "@/lib/store/app-store";
import { selectCourseById } from "@/lib/store/selectors/courses";
import { selectActiveEnrollmentCount } from "@/lib/store/selectors/enrollments";
import { selectSessionsByCourse } from "@/lib/store/selectors/sessions";
import {
  buildCourseRoster,
  courseRosterFileName,
} from "@/lib/export/course-roster";
import type { DomainSnapshot } from "@/lib/domain/snapshot";

export function CourseDetailView({ courseId }: { courseId: string }) {
  const hydrated = useAppStore((state) => state.hydrated);
  const course = useAppStore(selectCourseById(courseId));
  const sessions = useAppStore(selectSessionsByCourse(courseId));
  const enrolledCount = useAppStore(selectActiveEnrollmentCount(courseId));

  const [formOpen, setFormOpen] = React.useState(false);

  const buildRoster = React.useCallback(
    (snapshot: DomainSnapshot) => buildCourseRoster(snapshot, courseId),
    [courseId]
  );

  if (!hydrated) return <TableSkeleton rows={6} />;

  if (!course) {
    return (
      <EmptyState
        title="Không tìm thấy khóa học"
        description="Khóa học này có thể đã bị xóa khỏi trình duyệt."
        action={
          <Button asChild variant="outline">
            <Link href="/courses">
              <ArrowLeft aria-hidden />
              Về danh sách khóa học
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/courses">
          <ArrowLeft aria-hidden />
          Danh sách khóa học
        </Link>
      </Button>

      <PageHeader
        title={`${course.code} — ${course.name}`}
        description={`${course.skill} · ${enrolledCount}/${course.maxStudents} chỗ · ${sessions.length} buổi học`}
        action={
          <div className="flex items-center gap-3">
            <CourseStatusBadge status={course.status} />
            <ExportButton
              label="Xuất danh sách học viên"
              fileName={courseRosterFileName(course.code)}
              build={buildRoster}
            />
            <Button variant="outline" onClick={() => setFormOpen(true)}>
              <Pencil aria-hidden />
              Sửa khóa học
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Thông tin</TabsTrigger>
          <TabsTrigger value="sessions">
            Buổi học ({sessions.length})
          </TabsTrigger>
          <TabsTrigger value="enrollments">
            Đăng ký ({enrolledCount})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="pt-4">
          <CourseInfoPanel course={course} enrolledCount={enrolledCount} />
        </TabsContent>

        <TabsContent value="sessions" className="pt-4">
          <CourseSessionsPanel course={course} />
        </TabsContent>

        <TabsContent value="enrollments" className="pt-4">
          <CourseEnrollmentsPanel course={course} />
        </TabsContent>
      </Tabs>

      <CourseFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        course={course}
      />
    </div>
  );
}
