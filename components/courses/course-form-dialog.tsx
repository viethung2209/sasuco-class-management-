"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { buildAssignableOptions } from "@/components/courses/assignable-options";
import { WeeklyPatternField } from "@/components/courses/weekly-pattern-field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CAPACITY_ISSUE_CODE } from "@/lib/domain/constraints";
import type { Issue } from "@/lib/domain/result";
import {
  courseFormSchema,
  emptyCourseForm,
  type CourseFormValues,
} from "@/lib/schemas/course-schema";
import { useAppStore } from "@/lib/store/app-store";
import { selectActiveRooms, selectRooms } from "@/lib/store/selectors/rooms";
import { selectSessions } from "@/lib/store/selectors/sessions";
import { selectActiveTeachers, selectStaff } from "@/lib/store/selectors/staff";
import type { Course } from "@/lib/types";

type ScheduleMode = "keep" | "regenerate";

function toFormValues(course?: Course): CourseFormValues {
  if (!course) return emptyCourseForm;
  return {
    code: course.code,
    name: course.name,
    skill: course.skill,
    teacherId: course.teacherId,
    roomId: course.roomId,
    minStudents: course.minStudents,
    maxStudents: course.maxStudents,
    startDate: course.startDate,
    sessionCount: course.sessionCount,
    weeklyPattern: course.weeklyPattern.map((slot) => ({ ...slot })),
    note: course.note,
  };
}

/**
 * Mounted only while the dialog is open, so every open starts from the record
 * being edited without an effect that re-synchronises form state.
 */
function CourseForm({
  course,
  onDone,
  onCancel,
}: {
  course?: Course;
  onDone: () => void;
  onCancel: () => void;
}) {
  const addCourse = useAppStore((state) => state.addCourse);
  const updateCourse = useAppStore((state) => state.updateCourse);
  const staff = useAppStore(selectStaff);
  const activeTeachers = useAppStore(selectActiveTeachers);
  const rooms = useAppStore(selectRooms);
  const activeRooms = useAppStore(selectActiveRooms);
  const sessions = useAppStore(selectSessions);

  // Conflict and constraint messages from the store, listed above the fields.
  const [issues, setIssues] = React.useState<string[]>([]);
  const [scheduleMode, setScheduleMode] = React.useState<ScheduleMode | "">("");

  const form = useForm<CourseFormValues>({
    resolver: zodResolver(courseFormSchema),
    defaultValues: toFormValues(course),
  });

  const { control, setError } = form;
  const roomId = useWatch({ control, name: "roomId" });

  const teacherOptions = React.useMemo(
    () =>
      buildAssignableOptions(
        activeTeachers,
        staff,
        course?.teacherId ?? "",
        (item) => item.fullName
      ),
    [activeTeachers, staff, course?.teacherId]
  );

  const roomOptions = React.useMemo(
    () =>
      buildAssignableOptions(
        activeRooms,
        rooms,
        course?.roomId ?? "",
        (item) => `${item.code} — ${item.name} (${item.capacity} chỗ)`
      ),
    [activeRooms, rooms, course?.roomId]
  );

  const selectedRoom = rooms.find((item) => item.id === roomId);

  const existingSessionCount = course
    ? sessions.filter((session) => session.courseId === course.id).length
    : 0;
  // business-rules §4: an existing schedule is never silently overwritten.
  const needsScheduleChoice = Boolean(course) && existingSessionCount > 0;

  /**
   * Routes a rejected write back into the form. Capacity (I6) is the one rule
   * that maps onto a single field, so it is shown under `maxStudents`; every
   * other issue goes to the form-level alert block. The rule itself stays in
   * `lib/domain` — this only decides where to draw the message.
   */
  const reportIssues = (issues: Issue[]) => {
    const capacity = issues.filter(
      (issue) => issue.code === CAPACITY_ISSUE_CODE
    );
    const rest = issues.filter((issue) => issue.code !== CAPACITY_ISSUE_CODE);

    if (capacity.length > 0) {
      setError("maxStudents", {
        type: "manual",
        message: capacity.map((issue) => issue.message).join(" "),
      });
    }
    setIssues(rest.map((issue) => issue.message));
  };

  const onSubmit = (values: CourseFormValues) => {
    if (course) {
      if (needsScheduleChoice && scheduleMode === "") {
        setIssues([
          "Vui lòng chọn cách xử lý lịch buổi học trước khi lưu thay đổi.",
        ]);
        return;
      }

      const result = updateCourse(
        course.id,
        values,
        needsScheduleChoice && scheduleMode !== "" ? scheduleMode : "regenerate"
      );
      if (!result.ok) {
        reportIssues(result.issues);
        return;
      }
      toast.success(`Đã lưu khóa học "${values.code}".`);
    } else {
      const result = addCourse(values);
      if (!result.ok) {
        reportIssues(result.issues);
        return;
      }
      toast.success(`Đã tạo khóa học "${values.code}".`);
    }

    onDone();
  };

  return (
    <>
      {issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể lưu khóa học</AlertTitle>
          <AlertDescription>
            <ul className="list-inside list-disc space-y-1">
              {issues.map((issue, index) => (
                <li key={`${index}-${issue}`}>{issue}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      <ScrollArea className="max-h-[60vh] pr-3">
        <Form {...form}>
          <form
            id="course-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-4 px-1"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mã khóa học *</FormLabel>
                    <FormControl>
                      <Input aria-required placeholder="KH-01" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={control}
                name="skill"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kỹ năng đào tạo *</FormLabel>
                    <FormControl>
                      <Input
                        aria-required
                        placeholder="Tin học văn phòng"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tên khóa học *</FormLabel>
                  <FormControl>
                    <Input aria-required placeholder="Excel cơ bản" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={control}
                name="teacherId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Giảng viên *</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Chọn giảng viên..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {teacherOptions.map((option) => (
                          <SelectItem
                            key={option.value}
                            value={option.value}
                            disabled={option.disabled}
                          >
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={control}
                name="roomId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phòng học *</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Chọn phòng học..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {roomOptions.map((option) => (
                          <SelectItem
                            key={option.value}
                            value={option.value}
                            disabled={option.disabled}
                          >
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={control}
                name="minStudents"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sĩ số tối thiểu *</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} aria-required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={control}
                name="maxStudents"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Sĩ số tối đa *
                      {selectedRoom
                        ? ` (sức chứa phòng: ${selectedRoom.capacity})`
                        : ""}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={selectedRoom?.capacity}
                        aria-required
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ngày khai giảng *</FormLabel>
                    <FormControl>
                      <Input type="date" aria-required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={control}
                name="sessionCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Số buổi học *</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={200}
                        aria-required
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <WeeklyPatternField control={control} />

            {needsScheduleChoice ? (
              <div className="grid gap-2 rounded-md border border-dashed p-3">
                <label
                  htmlFor="schedule-mode"
                  className="text-sm leading-none font-medium"
                >
                  Xử lý {existingSessionCount} buổi học đã có *
                </label>
                <Select
                  value={scheduleMode}
                  onValueChange={(value) =>
                    setScheduleMode(value as ScheduleMode)
                  }
                >
                  <SelectTrigger id="schedule-mode" className="w-full">
                    <SelectValue placeholder="Chọn cách xử lý lịch..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">Giữ lịch hiện tại</SelectItem>
                    <SelectItem value="regenerate">
                      Sinh lại toàn bộ buổi chưa diễn ra
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-muted-foreground text-sm">
                  Sinh lại sẽ thay thế mọi buổi từ hôm nay trở đi; các buổi đã
                  diễn ra được giữ nguyên.
                </p>
              </div>
            ) : null}

            <FormField
              control={control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ghi chú</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </ScrollArea>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          type="submit"
          form="course-form"
          disabled={form.formState.isSubmitting}
        >
          {course ? "Lưu thay đổi" : "Tạo khóa học"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function CourseFormDialog({
  open,
  onOpenChange,
  course,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Omit to create a course, pass a record to edit it. */
  course?: Course;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{course ? "Sửa khóa học" : "Thêm khóa học"}</DialogTitle>
          <DialogDescription>
            Lịch buổi học được sinh từ ngày khai giảng, số buổi và các khung giờ
            trong tuần.
          </DialogDescription>
        </DialogHeader>

        {/* Radix unmounts the content when the dialog closes, so mounting the
            form as a child gives every open a fresh instance seeded from the
            current record. */}
        {open ? (
          <CourseForm
            course={course}
            onDone={() => onOpenChange(false)}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
