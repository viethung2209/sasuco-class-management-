"use client";

import * as React from "react";
import { toast } from "sonner";

import { evaluateCourseLifecycle } from "@/lib/domain/lifecycle";
import { COURSE_STATUS_LABELS } from "@/lib/schemas/course-schema";
import { useAppStore } from "@/lib/store/app-store";
import { selectSnapshot } from "@/lib/store/selectors/snapshot";

/**
 * Applies the automatic status changes that are due right now.
 *
 * `evaluateCourseLifecycle` is idempotent — once a change is applied it is no
 * longer due — so repeated focus events produce no repeated toast.
 */
function runLifecycle(): void {
  const state = useAppStore.getState();
  const changes = evaluateCourseLifecycle(selectSnapshot(state), new Date());
  if (changes.length === 0) return;

  const statusBefore = new Map(
    state.courses.map((course) => [course.id, course.status])
  );
  state.applyLifecycleChanges(changes);

  // The toast reports what the store actually holds now, not what was
  // proposed: a change whose `from` no longer matched is silently skipped and
  // must not be announced.
  const applied = useAppStore
    .getState()
    .courses.filter((course) => statusBefore.get(course.id) !== course.status);
  if (applied.length === 0) return;

  // One course can walk two steps in a single sweep (open → running →
  // completed), so the summary counts courses, not steps.
  if (applied.length > 1) {
    toast.info(`${applied.length} khóa học vừa được cập nhật trạng thái.`);
    return;
  }

  const course = applied[0];
  toast.info(
    `Khóa học "${course.code} — ${course.name}" chuyển sang trạng thái "${COURSE_STATUS_LABELS[course.status]}".`,
    { description: course.status === "cancelled" ? course.cancelReason : undefined }
  );
}

/**
 * Reads the persisted IndexedDB state into the store after mount.
 *
 * Rehydrating in an effect (rather than at module load) guarantees the first
 * client render is identical to the server render, which is what keeps SSR
 * hydration stable for a client-only datastore.
 */
export function StoreHydrationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  React.useEffect(() => {
    let cancelled = false;

    // The lifecycle sweep must see the persisted data, so it waits for the
    // rehydrate promise instead of running alongside it.
    void Promise.resolve(useAppStore.persist.rehydrate())
      .then(() => {
        if (!cancelled) runLifecycle();
      })
      .catch((error: unknown) => {
        console.error(error);
        toast.error("Không đọc được dữ liệu đã lưu trong trình duyệt.");
      });

    // A tab left open overnight has to catch up on the days it missed.
    const onFocus = () => runLifecycle();
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return <>{children}</>;
}
