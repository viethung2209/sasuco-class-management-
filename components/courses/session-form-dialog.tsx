"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { buildAssignableOptions } from "@/components/courses/assignable-options";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  emptySessionForm,
  sessionFormSchema,
  type SessionFormValues,
} from "@/lib/schemas/session-schema";
import { useAppStore } from "@/lib/store/app-store";
import { selectActiveRooms, selectRooms } from "@/lib/store/selectors/rooms";
import { selectActiveTeachers, selectStaff } from "@/lib/store/selectors/staff";
import type { Course, Session } from "@/lib/types";

/** A new session inherits the course defaults; an existing one keeps its own. */
function toFormValues(course: Course, session?: Session): SessionFormValues {
  if (!session) {
    return {
      ...emptySessionForm,
      date: course.startDate,
      roomId: course.roomId,
      teacherId: course.teacherId,
    };
  }
  return {
    date: session.date,
    startTime: session.startTime,
    endTime: session.endTime,
    roomId: session.roomId,
    teacherId: session.teacherId,
    note: session.note,
  };
}

/**
 * Mounted only while the dialog is open, so every open starts from the record
 * being edited without an effect that re-synchronises form state.
 */
function SessionForm({
  course,
  session,
  onDone,
  onCancel,
}: {
  course: Course;
  session?: Session;
  onDone: () => void;
  onCancel: () => void;
}) {
  const addSession = useAppStore((state) => state.addSession);
  const updateSession = useAppStore((state) => state.updateSession);
  const staff = useAppStore(selectStaff);
  const activeTeachers = useAppStore(selectActiveTeachers);
  const rooms = useAppStore(selectRooms);
  const activeRooms = useAppStore(selectActiveRooms);

  // Conflict and constraint messages from the store, listed above the fields.
  const [issues, setIssues] = React.useState<string[]>([]);

  const form = useForm<SessionFormValues>({
    resolver: zodResolver(sessionFormSchema),
    defaultValues: toFormValues(course, session),
  });

  const teacherOptions = React.useMemo(
    () =>
      buildAssignableOptions(
        activeTeachers,
        staff,
        session?.teacherId ?? course.teacherId,
        (item) => item.fullName
      ),
    [activeTeachers, staff, session?.teacherId, course.teacherId]
  );

  const roomOptions = React.useMemo(
    () =>
      buildAssignableOptions(
        activeRooms,
        rooms,
        session?.roomId ?? course.roomId,
        (item) => `${item.code} — ${item.name} (${item.capacity} chỗ)`
      ),
    [activeRooms, rooms, session?.roomId, course.roomId]
  );

  const onSubmit = (values: SessionFormValues) => {
    const result = session
      ? updateSession(session.id, values)
      : addSession({ ...values, courseId: course.id });

    if (!result.ok) {
      setIssues(result.issues.map((issue) => issue.message));
      return;
    }

    toast.success(session ? "Đã cập nhật buổi học." : "Đã thêm buổi học.");
    onDone();
  };

  return (
    <>
      {issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể lưu buổi học</AlertTitle>
          <AlertDescription>
            <ul className="list-inside list-disc space-y-1">
              {issues.map((issue, index) => (
                <li key={`${index}-${issue}`}>{issue}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      <Form {...form}>
        <form
          id="session-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-4"
        >
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Ngày học *</FormLabel>
                <FormControl>
                  <Input type="date" aria-required {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="startTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Giờ bắt đầu *</FormLabel>
                  <FormControl>
                    <Input type="time" aria-required {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="endTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Giờ kết thúc *</FormLabel>
                  <FormControl>
                    <Input type="time" aria-required {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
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
            control={form.control}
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

          <FormField
            control={form.control}
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Ghi chú</FormLabel>
                <FormControl>
                  <Textarea rows={2} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          type="submit"
          form="session-form"
          disabled={form.formState.isSubmitting}
        >
          {session ? "Lưu thay đổi" : "Thêm buổi học"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function SessionFormDialog({
  open,
  onOpenChange,
  course,
  session,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course: Course;
  /** Omit to add a session, pass a record to edit or move it. */
  session?: Session;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{session ? "Sửa buổi học" : "Thêm buổi học"}</DialogTitle>
          <DialogDescription>
            Đổi ngày, giờ, phòng hoặc giảng viên dạy thay cho riêng buổi này.
          </DialogDescription>
        </DialogHeader>

        {/* Radix unmounts the content when the dialog closes, so mounting the
            form as a child gives every open a fresh instance seeded from the
            current record. */}
        {open ? (
          <SessionForm
            course={course}
            session={session}
            onDone={() => onOpenChange(false)}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
