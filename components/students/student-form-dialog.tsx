"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Alert, AlertTitle } from "@/components/ui/alert";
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
import { ENTITY_STATUSES, ENTITY_STATUS_LABELS } from "@/lib/schemas/common";
import {
  emptyStudentForm,
  studentFormSchema,
  type StudentFormValues,
} from "@/lib/schemas/student-schema";
import { useAppStore } from "@/lib/store/app-store";
import type { Student } from "@/lib/types";

function toFormValues(student?: Student): StudentFormValues {
  if (!student) return emptyStudentForm;
  return {
    code: student.code,
    fullName: student.fullName,
    dateOfBirth: student.dateOfBirth,
    email: student.email,
    phone: student.phone,
    status: student.status,
    note: student.note,
  };
}

/**
 * Mounted only while the dialog is open, so every open starts from the record
 * being edited without an effect that re-synchronises form state.
 */
function StudentForm({
  student,
  onDone,
  onCancel,
}: {
  student?: Student;
  onDone: () => void;
  onCancel: () => void;
}) {
  const addStudent = useAppStore((state) => state.addStudent);
  const updateStudent = useAppStore((state) => state.updateStudent);

  // Constraint messages returned by the store, listed at the top of the form.
  const [issues, setIssues] = React.useState<string[]>([]);

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: toFormValues(student),
  });

  const onSubmit = (values: StudentFormValues) => {
    const result = student
      ? updateStudent(student.id, values)
      : addStudent(values);

    if (!result.ok) {
      // Keep the dialog open: the user has to read and fix each message.
      setIssues(result.issues.map((issue) => issue.message));
      return;
    }

    toast.success(
      student
        ? `Đã cập nhật học viên "${values.fullName}".`
        : `Đã thêm học viên "${values.fullName}".`
    );
    onDone();
  };

  return (
    <>
      {issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden />
          <AlertTitle>Không thể lưu học viên</AlertTitle>
          <ul className="col-start-2 mt-1 list-disc space-y-1 pl-4 text-sm">
            {issues.map((issue, index) => (
              <li key={`${index}-${issue}`}>{issue}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <Form {...form}>
        <form
          id="student-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mã học viên *</FormLabel>
                  <FormControl>
                    <Input placeholder="HV-001" aria-required {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Họ và tên *</FormLabel>
                  <FormControl>
                    <Input placeholder="Trần Thị B" aria-required {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="dateOfBirth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ngày sinh</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trạng thái *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ENTITY_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {ENTITY_STATUS_LABELS[status]}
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
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="b@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Số điện thoại</FormLabel>
                  <FormControl>
                    <Input inputMode="tel" placeholder="0901234567" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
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

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          type="submit"
          form="student-form"
          disabled={form.formState.isSubmitting}
        >
          {student ? "Lưu thay đổi" : "Thêm học viên"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function StudentFormDialog({
  open,
  onOpenChange,
  student,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Omit to create a new record, pass one to edit it. */
  student?: Student;
}) {
  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {student ? "Sửa học viên" : "Thêm học viên"}
          </DialogTitle>
          <DialogDescription>
            Dữ liệu được lưu trên trình duyệt của bạn (IndexedDB).
          </DialogDescription>
        </DialogHeader>

        <StudentForm student={student} onDone={close} onCancel={close} />
      </DialogContent>
    </Dialog>
  );
}
