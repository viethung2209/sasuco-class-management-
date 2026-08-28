"use client";

import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { applySeedData } from "@/lib/seed";
import { useAppStore } from "@/lib/store/app-store";

type Action = "seed" | "clear";

const COUNT_LABELS = [
  ["Nhân sự", "staff"],
  ["Phòng học", "rooms"],
  ["Học viên", "students"],
  ["Khóa học", "courses"],
  ["Buổi học", "sessions"],
  ["Đăng ký", "enrollments"],
] as const;

export function DataManagementPanel() {
  const hydrated = useAppStore((state) => state.hydrated);
  const staffCount = useAppStore((state) => state.staff.length);
  const roomCount = useAppStore((state) => state.rooms.length);
  const studentCount = useAppStore((state) => state.students.length);
  const courseCount = useAppStore((state) => state.courses.length);
  const sessionCount = useAppStore((state) => state.sessions.length);
  const enrollmentCount = useAppStore((state) => state.enrollments.length);

  const counts: Record<(typeof COUNT_LABELS)[number][1], number> = {
    staff: staffCount,
    rooms: roomCount,
    students: studentCount,
    courses: courseCount,
    sessions: sessionCount,
    enrollments: enrollmentCount,
  };

  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);

  const [pending, setPending] = React.useState<Action | null>(null);
  const [issues, setIssues] = React.useState<string[]>([]);

  const handleSeed = React.useCallback(() => {
    const result = applySeedData(useAppStore);
    if (!result.ok) {
      setIssues(result.issues.map((issue) => issue.message));
      return;
    }
    toast.success(
      "Đã nạp dữ liệu mẫu: 4 nhân sự, 3 phòng học, 15 học viên và 6 khóa học."
    );
  }, []);

  const handleClear = React.useCallback(() => {
    useAppStore.getState().resetAllData();
    toast.success("Đã xóa toàn bộ dữ liệu trên trình duyệt này.");
  }, []);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Dữ liệu hiện có</CardTitle>
          <CardDescription>
            Số bản ghi đang lưu trong IndexedDB của trình duyệt này.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {hydrated ? (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {COUNT_LABELS.map(([label, key]) => (
                <div key={key} className="rounded-md border px-3 py-2">
                  <dt className="text-muted-foreground text-xs">{label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    {counts[key]}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="bg-muted h-28 animate-pulse rounded-md" aria-hidden />
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Dữ liệu mẫu</CardTitle>
            <CardDescription>
              Nạp một bộ dữ liệu minh họa gồm 4 nhân sự (3 giảng viên), 3 phòng
              học, 15 học viên và 6 khóa học ở đủ các trạng thái, kèm buổi học
              và đăng ký. Dùng để xem thử toàn bộ hệ thống.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button
              type="button"
              disabled={!hydrated}
              onClick={() => setPending("seed")}
            >
              Nạp dữ liệu mẫu
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle>Xóa toàn bộ dữ liệu</CardTitle>
            <CardDescription>
              Xóa sạch nhân sự, phòng học, học viên, khóa học, buổi học và đăng
              ký khỏi trình duyệt này. Thao tác không thể hoàn tác và không có
              bản sao lưu trên máy chủ.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button
              type="button"
              variant="destructive"
              disabled={!hydrated || total === 0}
              onClick={() => setPending("clear")}
            >
              Xóa toàn bộ dữ liệu
            </Button>
          </CardFooter>
        </Card>
      </div>

      <ConfirmDialog
        open={pending === "seed"}
        onOpenChange={(open) => setPending(open ? "seed" : null)}
        title="Nạp dữ liệu mẫu?"
        description={
          total === 0
            ? "Bộ dữ liệu minh họa sẽ được thêm vào trình duyệt này."
            : `Toàn bộ ${total} bản ghi hiện có sẽ bị xóa và thay bằng bộ dữ liệu minh họa. Thao tác không thể hoàn tác.`
        }
        confirmLabel="Nạp dữ liệu mẫu"
        onConfirm={handleSeed}
      />

      <ConfirmDialog
        open={pending === "clear"}
        onOpenChange={(open) => setPending(open ? "clear" : null)}
        title="Xóa toàn bộ dữ liệu?"
        description={`Toàn bộ ${total} bản ghi sẽ bị xóa vĩnh viễn khỏi trình duyệt này và không thể khôi phục. Hãy xuất báo cáo Excel trước nếu cần sao lưu.`}
        confirmLabel="Xóa toàn bộ"
        onConfirm={handleClear}
      />

      <ConstraintErrorDialog
        open={issues.length > 0}
        onOpenChange={(open) => {
          if (!open) setIssues([]);
        }}
        title="Không nạp được dữ liệu mẫu"
        description="Dữ liệu mẫu bị luật nghiệp vụ từ chối, không có thay đổi nào được ghi lại."
        issues={issues}
      />
    </div>
  );
}
