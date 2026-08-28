"use client";

import * as React from "react";
import { addDays, format } from "date-fns";

import { ExportButton } from "@/components/reports/export-button";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { todayIso } from "@/lib/datetime";
import type { DomainSnapshot } from "@/lib/domain/snapshot";
import {
  buildCourseRoster,
  courseRosterFileName,
} from "@/lib/export/course-roster";
import {
  buildTeacherSchedule,
  teacherScheduleFileName,
} from "@/lib/export/teacher-schedule";
import { useAppStore } from "@/lib/store/app-store";

/** Default reporting window for the teaching schedule. */
const DEFAULT_RANGE_DAYS = 30;

export function ReportsView() {
  const hydrated = useAppStore((state) => state.hydrated);
  const courses = useAppStore((state) => state.courses);
  const staff = useAppStore((state) => state.staff);

  const [courseId, setCourseId] = React.useState("");
  const [teacherId, setTeacherId] = React.useState("");
  const [fromDate, setFromDate] = React.useState(() => todayIso());
  const [toDate, setToDate] = React.useState(() =>
    format(addDays(new Date(), DEFAULT_RANGE_DAYS), "yyyy-MM-dd")
  );

  const teachers = React.useMemo(
    () => staff.filter((person) => person.role === "teacher"),
    [staff]
  );

  const selectedCourse = courses.find((course) => course.id === courseId);
  const selectedTeacher = teachers.find((person) => person.id === teacherId);

  const buildRoster = React.useCallback(
    (snapshot: DomainSnapshot) => buildCourseRoster(snapshot, courseId),
    [courseId]
  );

  const buildSchedule = React.useCallback(
    (snapshot: DomainSnapshot) =>
      buildTeacherSchedule(snapshot, teacherId, fromDate, toDate),
    [teacherId, fromDate, toDate]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Báo cáo"
        description="Xuất danh sách học viên và lịch dạy ra file Excel."
      />

      {!hydrated ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="bg-muted h-56 animate-pulse rounded-lg" />
          <div className="bg-muted h-56 animate-pulse rounded-lg" />
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Danh sách học viên theo khóa</CardTitle>
              <CardDescription>
                Gồm cả học viên đã hủy đăng ký, có ghi rõ trạng thái.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {courses.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Chưa có khóa học nào để xuất báo cáo.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="report-course">Khóa học</Label>
                    <Select value={courseId} onValueChange={setCourseId}>
                      <SelectTrigger id="report-course" className="w-full">
                        <SelectValue placeholder="Chọn khóa học" />
                      </SelectTrigger>
                      <SelectContent>
                        {courses.map((course) => (
                          <SelectItem key={course.id} value={course.id}>
                            {course.code} — {course.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedCourse ? (
                    <ExportButton
                      label="Xuất Excel"
                      fileName={courseRosterFileName(selectedCourse.code)}
                      build={buildRoster}
                    />
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      Chọn một khóa học để xuất danh sách học viên.
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lịch dạy giảng viên</CardTitle>
              <CardDescription>
                Buổi học trong khoảng ngày đã chọn, gồm cả buổi đã hủy.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {teachers.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Chưa có giảng viên nào để xuất báo cáo.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="report-teacher">Giảng viên</Label>
                    <Select value={teacherId} onValueChange={setTeacherId}>
                      <SelectTrigger id="report-teacher" className="w-full">
                        <SelectValue placeholder="Chọn giảng viên" />
                      </SelectTrigger>
                      <SelectContent>
                        {teachers.map((person) => (
                          <SelectItem key={person.id} value={person.id}>
                            {person.code} — {person.fullName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="report-from">Từ ngày</Label>
                      <Input
                        id="report-from"
                        type="date"
                        value={fromDate}
                        max={toDate}
                        onChange={(event) => setFromDate(event.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="report-to">Đến ngày</Label>
                      <Input
                        id="report-to"
                        type="date"
                        value={toDate}
                        min={fromDate}
                        onChange={(event) => setToDate(event.target.value)}
                      />
                    </div>
                  </div>

                  {selectedTeacher && fromDate && toDate ? (
                    <ExportButton
                      label="Xuất Excel"
                      fileName={teacherScheduleFileName(selectedTeacher.code)}
                      build={buildSchedule}
                    />
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      Chọn giảng viên và khoảng ngày để xuất lịch dạy.
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
