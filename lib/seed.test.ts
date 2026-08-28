/**
 * The demo dataset is written through the real store actions, so this suite is
 * also a proof that every business rule accepts it: if a conflict check or a
 * lifecycle precondition rejected a record, `applySeedData` would report it.
 */

import { create } from "zustand";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildAlerts } from "@/lib/domain/alerts";
import { evaluateCourseLifecycle } from "@/lib/domain/lifecycle";
import { applySeedData, buildSeedPlan } from "@/lib/seed";
import { createAppStoreState, type AppStore } from "@/lib/store/app-store";
import { selectSnapshot } from "@/lib/store/selectors/snapshot";

/** A Wednesday, so no weekday of the plan lands on a boundary by accident. */
const NOW = new Date("2026-08-26T09:00:00.000Z");

function makeStore() {
  return create<AppStore>()(createAppStoreState);
}

function seeded() {
  const store = makeStore();
  const result = applySeedData(store, NOW);
  if (!result.ok) {
    throw new Error(result.issues.map((issue) => issue.message).join("\n"));
  }
  return store;
}

function courseByCode(store: ReturnType<typeof makeStore>, code: string) {
  const course = store.getState().courses.find((item) => item.code === code);
  if (!course) throw new Error(`Missing seeded course ${code}`);
  return course;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("buildSeedPlan", () => {
  it("describes the promised head count of records", () => {
    const plan = buildSeedPlan(NOW);

    expect(plan.rooms).toHaveLength(3);
    expect(plan.staff).toHaveLength(4);
    expect(plan.staff.filter((item) => item.role === "teacher")).toHaveLength(3);
    expect(plan.students).toHaveLength(15);
    expect(plan.courses).toHaveLength(6);
  });

  it("is deterministic for a given clock", () => {
    expect(buildSeedPlan(NOW)).toEqual(buildSeedPlan(NOW));
  });
});

describe("applySeedData", () => {
  it("is accepted by every write gate", () => {
    const store = makeStore();

    expect(applySeedData(store, NOW)).toEqual({ ok: true });
  });

  it("produces courses in all five lifecycle states", () => {
    const store = seeded();

    const statuses = store.getState().courses.map((course) => course.status);
    expect(new Set(statuses)).toEqual(
      new Set(["draft", "open", "running", "completed", "cancelled"])
    );
  });

  it("leaves a dataset the automatic lifecycle sweep does not want to change", () => {
    const store = seeded();

    expect(
      evaluateCourseLifecycle(selectSnapshot(store.getState()), NOW)
    ).toEqual([]);
  });

  it("raises the cancel-risk and almost-full warnings on the overview", () => {
    const store = seeded();

    const titles = buildAlerts(selectSnapshot(store.getState()), NOW).map(
      (alert) => alert.title
    );

    expect(titles).toContain("Nguy cơ hủy khóa");
    expect(titles).toContain("Sắp đầy chỗ");
    expect(titles).toContain("Dùng hồ sơ tạm ngừng");
  });

  it("keeps the at-risk course under its minimum and the full one near its maximum", () => {
    const store = seeded();
    const enrollments = store.getState().enrollments;
    const countOf = (courseId: string) =>
      enrollments.filter(
        (item) => item.courseId === courseId && item.status === "active"
      ).length;

    const atRisk = courseByCode(store, "KH-04");
    const almostFull = courseByCode(store, "KH-03");

    expect(countOf(atRisk.id)).toBeLessThan(atRisk.minStudents);
    expect(countOf(almostFull.id)).toBeGreaterThanOrEqual(
      almostFull.maxStudents * 0.9
    );
  });

  it("replaces any data already present", () => {
    const store = seeded();
    const first = store.getState().courses.length;

    const result = applySeedData(store, NOW);

    expect(result).toEqual({ ok: true });
    expect(store.getState().courses).toHaveLength(first);
  });
});
