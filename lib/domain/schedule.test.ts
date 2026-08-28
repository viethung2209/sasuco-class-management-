import { describe, expect, it } from "vitest";

import { generateSessions } from "@/lib/domain/schedule";
import type { Course, WeeklySlot } from "@/lib/types";

function makeCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: "c1",
    createdAt: "2026-08-01T00:00:00.000Z",
    updatedAt: "2026-08-01T00:00:00.000Z",
    code: "KH-01",
    name: "Excel cơ bản",
    skill: "Tin học văn phòng",
    teacherId: "t1",
    roomId: "r1",
    minStudents: 5,
    maxStudents: 20,
    // 2026-09-01 is a Tuesday.
    startDate: "2026-09-01",
    sessionCount: 5,
    weeklyPattern: [{ weekday: "wed", startTime: "18:00", endTime: "19:30" }],
    note: "",
    status: "draft",
    ...overrides,
  };
}

describe("generateSessions", () => {
  it("spaces one slot per week seven days apart", () => {
    const sessions = generateSessions(makeCourse());

    expect(sessions).toHaveLength(5);
    expect(sessions.map((s) => s.date)).toEqual([
      "2026-09-02",
      "2026-09-09",
      "2026-09-16",
      "2026-09-23",
      "2026-09-30",
    ]);
    expect(sessions[0]).toMatchObject({
      courseId: "c1",
      startTime: "18:00",
      endTime: "19:30",
      roomId: "r1",
      teacherId: "t1",
      status: "scheduled",
    });
  });

  it("alternates two weekly slots in weekday order", () => {
    const weeklyPattern: WeeklySlot[] = [
      { weekday: "sat", startTime: "08:00", endTime: "09:30" },
      { weekday: "wed", startTime: "18:00", endTime: "19:30" },
    ];
    const sessions = generateSessions(
      makeCourse({ weeklyPattern, sessionCount: 5 })
    );

    expect(sessions).toHaveLength(5);
    expect(sessions.map((s) => `${s.date} ${s.startTime}`)).toEqual([
      "2026-09-02 18:00",
      "2026-09-05 08:00",
      "2026-09-09 18:00",
      "2026-09-12 08:00",
      "2026-09-16 18:00",
    ]);
  });

  it("orders same-day slots by start time", () => {
    const weeklyPattern: WeeklySlot[] = [
      { weekday: "wed", startTime: "18:00", endTime: "19:30" },
      { weekday: "wed", startTime: "08:00", endTime: "09:30" },
    ];
    const sessions = generateSessions(
      makeCourse({ weeklyPattern, sessionCount: 4 })
    );

    expect(sessions.map((s) => `${s.date} ${s.startTime}`)).toEqual([
      "2026-09-02 08:00",
      "2026-09-02 18:00",
      "2026-09-09 08:00",
      "2026-09-09 18:00",
    ]);
  });

  it("counts startDate itself when it matches a slot", () => {
    // 2026-09-02 is a Wednesday, the same weekday as the only slot.
    const sessions = generateSessions(
      makeCourse({ startDate: "2026-09-02", sessionCount: 3 })
    );

    expect(sessions.map((s) => s.date)).toEqual([
      "2026-09-02",
      "2026-09-09",
      "2026-09-16",
    ]);
  });

  it("stops at the 730-day scan cap instead of hanging", () => {
    const sessions = generateSessions(makeCourse({ sessionCount: 100_000 }));

    // One slot a week over at most 730 scanned days.
    expect(sessions.length).toBeLessThanOrEqual(105);
    expect(sessions.length).toBeGreaterThan(100);
    // 730 days after 2026-09-01 lands in 2028-08.
    expect(sessions[sessions.length - 1].date < "2028-09-01").toBe(true);
  });

  it("returns nothing for an unusable course setup", () => {
    expect(generateSessions(makeCourse({ sessionCount: 0 }))).toEqual([]);
    expect(generateSessions(makeCourse({ weeklyPattern: [] }))).toEqual([]);
    expect(generateSessions(makeCourse({ startDate: "" }))).toEqual([]);
  });
});
