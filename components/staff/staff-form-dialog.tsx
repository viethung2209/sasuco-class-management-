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
  FormDescription,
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
  STAFF_ROLES,
  STAFF_ROLE_LABELS,
  emptyStaffForm,
  staffFormSchema,
  type StaffFormValues,
} from "@/lib/schemas/staff-schema";
import { useAppStore } from "@/lib/store/app-store";
import type { Staff } from "@/lib/types";

/** `"Excel, Thuyết trình"` becomes `["Excel", "Thuyết trình"]`. */
function parseSpecialties(input: string): string[] {
  return input
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

function toFormValues(staff?: Staff): StaffFormValues {
  if (!staff) return emptyStaffForm;
  return {
    code: staff.code,
    fullName: staff.fullName,
    role: staff.role,
    email: staff.email,
    phone: staff.phone,
    specialties: staff.specialties,
    status: staff.status,
    note: staff.note,
  };
}

/**
 * Mounted only while the dialog is open, so every open starts from the record
 * being edited without an effect that re-synchronises form state.
 */
function StaffForm({
  staff,
  onDone,
  onCancel,
}: {
  staff?: Staff;
  onDone: () => void;
  onCancel: () => void;
}) {
  const addStaff = useAppStore((state) => state.addStaff);
  const updateStaff = useAppStore((state) => state.updateStaff);

  // Constraint messages returned by the store, listed at the top of the form.
  const [issues, setIssues] = React.useState<string[]>([]);
  // The comma-separated text lives in local state so typing a comma is not
  // erased by the round-trip through the string[] form value.
  const [specialtiesText, setSpecialtiesText] = React.useState(
    staff ? staff.specialties.join(", ") : ""
  );

  const form = useForm<StaffFormValues>({
    resolver: zodResolver(staffFormSchema),
    defaultValues: toFormValues(staff),
  });

  const onSubmit = (values: StaffFormValues) => {
    const result = staff ? updateStaff(staff.id, values) : addStaff(values);

    if (!result.ok) {
      // Keep the dialog open: the user has to read and fix each message.
      setIssues(result.issues.map((issue) => issue.message));
      return;
    }

    toast.success(
      staff
        ? `Đã cập nhật nhân sự "${values.fullName}".`
        : `Đã thêm nhân sự "${values.fullName}".`
    );
    onDone();
  };

  return (
    <>
      {issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden />
          <AlertTitle>Không thể lưu nhân sự</AlertTitle>
          <ul className="col-start-2 mt-1 list-disc space-y-1 pl-4 text-sm">
            {issues.map((issue, index) => (
              <li key={`${index}-${issue}`}>{issue}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <Form {...form}>
        <form
          id="staff-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mã nhân sự *</FormLabel>
                  <FormControl>
                    <Input placeholder="GV-01" aria-required {...field} />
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
                    <Input placeholder="Nguyễn Văn A" aria-required {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vai trò *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {STAFF_ROLES.map((role) => (
                        <SelectItem key={role} value={role}>
                          {STAFF_ROLE_LABELS[role]}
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
                    <Input type="email" placeholder="a@example.com" {...field} />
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
            name="specialties"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Chuyên môn</FormLabel>
                <FormControl>
                  <Input
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={specialtiesText}
                    onChange={(event) => {
                      setSpecialtiesText(event.target.value);
                      field.onChange(parseSpecialties(event.target.value));
                    }}
                    placeholder="Excel, Thuyết trình"
                  />
                </FormControl>
                <FormDescription>
                  Nhiều kỹ năng thì phân tách bằng dấu phẩy.
                </FormDescription>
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
          form="staff-form"
          disabled={form.formState.isSubmitting}
        >
          {staff ? "Lưu thay đổi" : "Thêm nhân sự"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function StaffFormDialog({
  open,
  onOpenChange,
  staff,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Omit to create a new record, pass one to edit it. */
  staff?: Staff;
}) {
  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{staff ? "Sửa nhân sự" : "Thêm nhân sự"}</DialogTitle>
          <DialogDescription>
            Dữ liệu được lưu trên trình duyệt của bạn (IndexedDB).
          </DialogDescription>
        </DialogHeader>

        <StaffForm staff={staff} onDone={close} onCancel={close} />
      </DialogContent>
    </Dialog>
  );
}
