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
  emptyRoomForm,
  roomFormSchema,
  type RoomFormValues,
} from "@/lib/schemas/room-schema";
import { useAppStore } from "@/lib/store/app-store";
import type { Room } from "@/lib/types";

function toFormValues(room?: Room): RoomFormValues {
  if (!room) return emptyRoomForm;
  return {
    code: room.code,
    name: room.name,
    capacity: room.capacity,
    location: room.location,
    status: room.status,
    note: room.note,
  };
}

/**
 * Mounted only while the dialog is open, so every open starts from the record
 * being edited without an effect that re-synchronises form state.
 */
function RoomForm({
  room,
  onDone,
  onCancel,
}: {
  room?: Room;
  onDone: () => void;
  onCancel: () => void;
}) {
  const addRoom = useAppStore((state) => state.addRoom);
  const updateRoom = useAppStore((state) => state.updateRoom);

  // Constraint messages returned by the store, listed at the top of the form.
  const [issues, setIssues] = React.useState<string[]>([]);

  const form = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: toFormValues(room),
  });

  const onSubmit = (values: RoomFormValues) => {
    const result = room ? updateRoom(room.id, values) : addRoom(values);

    if (!result.ok) {
      // Keep the dialog open: the user has to read and fix each message.
      setIssues(result.issues.map((issue) => issue.message));
      return;
    }

    toast.success(
      room
        ? `Đã cập nhật phòng học "${values.code}".`
        : `Đã thêm phòng học "${values.code}".`
    );
    onDone();
  };

  return (
    <>
      {issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden />
          <AlertTitle>Không thể lưu phòng học</AlertTitle>
          <ul className="col-start-2 mt-1 list-disc space-y-1 pl-4 text-sm">
            {issues.map((issue, index) => (
              <li key={`${index}-${issue}`}>{issue}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <Form {...form}>
        <form
          id="room-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mã phòng *</FormLabel>
                  <FormControl>
                    <Input placeholder="P.201" aria-required {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tên phòng *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Phòng máy tính 2"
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
              control={form.control}
              name="capacity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sức chứa *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={500}
                      inputMode="numeric"
                      aria-required
                      {...field}
                      onChange={(event) =>
                        field.onChange(
                          event.target.value === ""
                            ? ""
                            : event.target.valueAsNumber
                        )
                      }
                    />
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

          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Vị trí</FormLabel>
                <FormControl>
                  <Input placeholder="Tầng 2, tòa A" {...field} />
                </FormControl>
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
          form="room-form"
          disabled={form.formState.isSubmitting}
        >
          {room ? "Lưu thay đổi" : "Thêm phòng học"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function RoomFormDialog({
  open,
  onOpenChange,
  room,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Omit to create a new record, pass one to edit it. */
  room?: Room;
}) {
  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{room ? "Sửa phòng học" : "Thêm phòng học"}</DialogTitle>
          <DialogDescription>
            Dữ liệu được lưu trên trình duyệt của bạn (IndexedDB).
          </DialogDescription>
        </DialogHeader>

        <RoomForm room={room} onDone={close} onCancel={close} />
      </DialogContent>
    </Dialog>
  );
}
