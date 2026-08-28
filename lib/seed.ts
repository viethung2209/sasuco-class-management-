/**
 * Demo dataset for showing the whole system on an empty browser.
 *
 * `buildSeedPlan` is pure: it turns a clock reading into the exact records to
 * create, so the plan is reproducible and testable. `applySeedData` writes the
 * plan through the ordinary store actions, which means every business rule and
 * conflict check still runs — the demo data is proof the rules accept it, not
 * a way around them.
 *
 * Course dates are derived from `now` so the four lifecycle states stay stable
 * across the automatic sweep: the completed course is entirely in the past, the
 * running course still has future sessions, and both open courses start after
 * today.
 */

import { addDays, format, subDays } from "date-fns";

import type { Weekday } from "@/lib/constants";
import type { Issue } from "@/lib/domain/result";
import type { CourseFormValues } from "@/lib/schemas/course-schema";
import type { RoomFormValues } from "@/lib/schemas/room-schema";
import type { StaffFormValues } from "@/lib/schemas/staff-schema";
import type { StudentFormValues } from "@/lib/schemas/student-schema";
import type { AppStore } from "@/lib/store/app-store";
import type { CourseStatus } from "@/lib/types";

/** A course plus the lifecycle position and roster it should end up with. */
export type SeedCourse = {
  teacherCode: string;
  roomCode: string;
  values: Omit<CourseFormValues, "teacherId" | "roomId">;
  targetStatus: CourseStatus;
  /** Required by the domain when `targetStatus` is `cancelled`. */
  cancelReason?: string;
  /** Codes of the students to enrol while the course is still `open`. */
  studentCodes: string[];
};

export type SeedPlan = {
  rooms: RoomFormValues[];
  staff: StaffFormValues[];
  students: StudentFormValues[];
  courses: SeedCourse[];
  /**
   * Staff suspended only after their courses exist, so the dashboard shows the
   * "hồ sơ tạm ngừng đang được dùng" warning on real data.
   */
  suspendStaffCodes: string[];
};

export type SeedResult = { ok: true } | { ok: false; issues: Issue[] };

/** `Date.prototype.getDay()` numbering, so weekday maths stays local. */
const WEEKDAY_INDEX: Record<Weekday, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

/** First `weekday` falling on or after `base`, in storage format. */
function onOrAfter(base: Date, weekday: Weekday): string {
  const delta = (WEEKDAY_INDEX[weekday] - base.getDay() + 7) % 7;
  return format(addDays(base, delta), "yyyy-MM-dd");
}

const EVENING = { startTime: "18:00", endTime: "19:30" } as const;

function room(
  code: string,
  name: string,
  capacity: number,
  location: string
): RoomFormValues {
  return { code, name, capacity, location, status: "active", note: "" };
}

function teacher(
  code: string,
  fullName: string,
  phone: string,
  email: string,
  specialties: string[]
): StaffFormValues {
  return {
    code,
    fullName,
    role: "teacher",
    email,
    phone,
    specialties,
    status: "active",
    note: "",
  };
}

function student(
  index: number,
  fullName: string,
  dateOfBirth: string,
  phone: string,
  status: StudentFormValues["status"] = "active"
): StudentFormValues {
  const suffix = String(index).padStart(2, "0");
  return {
    code: `HV-${suffix}`,
    fullName,
    dateOfBirth,
    email: `hocvien${suffix}@sasuco.vn`,
    phone,
    status,
    note: "",
  };
}

/** `["HV-01", "HV-02", ...]` up to `count`, in creation order. */
function studentCodes(count: number): string[] {
  return Array.from({ length: count }, (_, index) =>
    `HV-${String(index + 1).padStart(2, "0")}`
  );
}

const STUDENT_NAMES: readonly [string, string, string][] = [
  ["Nguyễn Thị Mai Anh", "1998-04-12", "0901234501"],
  ["Trần Quốc Bảo", "1996-09-03", "0901234502"],
  ["Lê Thị Cẩm Tú", "2000-01-25", "0901234503"],
  ["Phạm Minh Dũng", "1994-07-18", "0901234504"],
  ["Hoàng Thị Diễm", "1999-11-30", "0901234505"],
  ["Vũ Đình Giang", "1997-02-14", "0901234506"],
  ["Đỗ Thị Hương", "2001-06-08", "0901234507"],
  ["Bùi Thanh Hải", "1995-12-21", "0901234508"],
  ["Ngô Thị Kim Ngân", "1998-08-05", "0901234509"],
  ["Dương Văn Khánh", "1993-03-27", "0901234510"],
  ["Đặng Thị Lan", "2002-05-16", "0901234511"],
  ["Lý Hoàng Long", "1996-10-09", "0901234512"],
  ["Trịnh Thị Mỹ Linh", "1999-01-02", "0901234513"],
  ["Cao Văn Nam", "1997-04-23", "0901234514"],
  ["Phan Thị Oanh", "1994-09-11", "0901234515"],
];

/**
 * The demo dataset as of `now`: 3 rooms, 4 staff (3 of them teachers),
 * 15 students and 6 courses covering all five lifecycle states, including one
 * course at risk of being cancelled and one that is almost full.
 */
export function buildSeedPlan(now: Date): SeedPlan {
  const soon = addDays(now, 1);
  const later = addDays(now, 10);

  const courses: SeedCourse[] = [
    {
      teacherCode: "GV-01",
      roomCode: "P.305",
      targetStatus: "completed",
      studentCodes: studentCodes(6),
      values: {
        code: "KH-01",
        name: "Excel cơ bản cho văn phòng",
        skill: "Tin học văn phòng",
        minStudents: 4,
        maxStudents: 12,
        startDate: onOrAfter(subDays(now, 70), "mon"),
        sessionCount: 8,
        weeklyPattern: [{ weekday: "mon", ...EVENING }],
        note: "Khóa đã kết thúc, giữ lại để tra cứu.",
      },
    },
    {
      teacherCode: "GV-02",
      roomCode: "P.201",
      targetStatus: "running",
      studentCodes: studentCodes(8),
      values: {
        code: "KH-02",
        name: "Giao tiếp và thuyết trình",
        skill: "Kỹ năng mềm",
        minStudents: 5,
        maxStudents: 18,
        startDate: onOrAfter(subDays(now, 28), "tue"),
        sessionCount: 12,
        weeklyPattern: [{ weekday: "tue", ...EVENING }],
        note: "",
      },
    },
    {
      teacherCode: "GV-01",
      roomCode: "P.305",
      targetStatus: "open",
      studentCodes: studentCodes(9),
      values: {
        code: "KH-03",
        name: "Tin học văn phòng nâng cao",
        skill: "Tin học văn phòng",
        minStudents: 5,
        maxStudents: 10,
        startDate: onOrAfter(later, "wed"),
        sessionCount: 12,
        weeklyPattern: [{ weekday: "wed", ...EVENING }],
        note: "Sắp đầy chỗ.",
      },
    },
    {
      teacherCode: "GV-03",
      roomCode: "P.202",
      targetStatus: "open",
      // Deliberately under the minimum: this is the course the dashboard has to
      // flag as at risk of automatic cancellation.
      studentCodes: ["HV-10", "HV-11", "HV-12"],
      values: {
        code: "KH-04",
        name: "Kỹ năng bán hàng",
        skill: "Kinh doanh",
        minStudents: 8,
        maxStudents: 16,
        startDate: onOrAfter(soon, "thu"),
        sessionCount: 8,
        weeklyPattern: [{ weekday: "thu", ...EVENING }],
        note: "",
      },
    },
    {
      teacherCode: "GV-02",
      roomCode: "P.201",
      targetStatus: "draft",
      studentCodes: [],
      values: {
        code: "KH-05",
        name: "Quản lý thời gian hiệu quả",
        skill: "Kỹ năng mềm",
        minStudents: 6,
        maxStudents: 14,
        startDate: onOrAfter(addDays(now, 21), "fri"),
        sessionCount: 10,
        weeklyPattern: [{ weekday: "fri", ...EVENING }],
        note: "Đang soạn chương trình.",
      },
    },
    {
      teacherCode: "GV-03",
      roomCode: "P.202",
      targetStatus: "cancelled",
      cancelReason: "Trung tâm dời lịch khai giảng sang quý sau.",
      studentCodes: [],
      values: {
        code: "KH-06",
        name: "Tiếng Anh giao tiếp",
        skill: "Ngoại ngữ",
        minStudents: 6,
        maxStudents: 12,
        startDate: onOrAfter(addDays(now, 14), "sat"),
        sessionCount: 6,
        weeklyPattern: [
          { weekday: "sat", startTime: "09:00", endTime: "11:00" },
        ],
        note: "",
      },
    },
  ];

  return {
    rooms: [
      room("P.201", "Phòng học lớn", 20, "Tầng 2"),
      room("P.202", "Phòng học vừa", 16, "Tầng 2"),
      room("P.305", "Phòng máy tính", 12, "Tầng 3"),
    ],
    staff: [
      teacher("GV-01", "Nguyễn Văn An", "0912000001", "an.nv@sasuco.vn", [
        "Tin học văn phòng",
        "Excel nâng cao",
      ]),
      teacher("GV-02", "Trần Thị Bích", "0912000002", "bich.tt@sasuco.vn", [
        "Kỹ năng mềm",
        "Thuyết trình",
      ]),
      teacher("GV-03", "Lê Hoàng Cường", "0912000003", "cuong.lh@sasuco.vn", [
        "Kinh doanh",
        "Ngoại ngữ",
      ]),
      {
        code: "NV-01",
        fullName: "Phạm Thị Dung",
        role: "staff",
        email: "dung.pt@sasuco.vn",
        phone: "0912000004",
        specialties: [],
        status: "active",
        note: "Phụ trách tuyển sinh.",
      },
    ],
    students: STUDENT_NAMES.map(([fullName, dateOfBirth, phone], index) =>
      student(
        index + 1,
        fullName,
        dateOfBirth,
        phone,
        // One suspended profile so the "Tạm ngừng" restrictions are visible.
        index === STUDENT_NAMES.length - 1 ? "suspended" : "active"
      )
    ),
    courses,
    suspendStaffCodes: ["GV-03"],
  };
}

/** Minimal store surface the seeder needs; `useAppStore` satisfies it. */
export type SeedStore = { getState: () => AppStore };

function findByCode<T extends { id: string; code: string }>(
  items: T[],
  code: string
): T | undefined {
  return items.find((item) => item.code === code);
}

/**
 * Replaces the whole dataset with the demo plan.
 *
 * Everything is written through the normal store actions, so a rejected record
 * means the plan itself violates a business rule. The first rejection stops the
 * run and is reported: a half-written demo would be more confusing than none.
 */
export function applySeedData(store: SeedStore, now = new Date()): SeedResult {
  const plan = buildSeedPlan(now);
  const issues: Issue[] = [];

  const run = (label: string, result: { ok: boolean } & Partial<{ issues: Issue[] }>) => {
    if (result.ok) return true;
    issues.push(
      ...(result.issues ?? []).map((issue) => ({
        code: issue.code,
        message: `${label}: ${issue.message}`,
      }))
    );
    return false;
  };

  store.getState().resetAllData();

  for (const values of plan.rooms) {
    if (!run(`Phòng học ${values.code}`, store.getState().addRoom(values))) {
      return { ok: false, issues };
    }
  }

  for (const values of plan.staff) {
    if (!run(`Nhân sự ${values.code}`, store.getState().addStaff(values))) {
      return { ok: false, issues };
    }
  }

  for (const values of plan.students) {
    if (!run(`Học viên ${values.code}`, store.getState().addStudent(values))) {
      return { ok: false, issues };
    }
  }

  for (const seed of plan.courses) {
    const state = store.getState();
    const teacherRecord = findByCode(state.staff, seed.teacherCode);
    const roomRecord = findByCode(state.rooms, seed.roomCode);
    if (!teacherRecord || !roomRecord) {
      issues.push({
        code: "seed.missingReference",
        message: `Khóa học ${seed.values.code}: không tìm thấy giảng viên hoặc phòng học của dữ liệu mẫu.`,
      });
      return { ok: false, issues };
    }

    const label = `Khóa học ${seed.values.code}`;
    if (
      !run(
        label,
        state.addCourse({
          ...seed.values,
          teacherId: teacherRecord.id,
          roomId: roomRecord.id,
        })
      )
    ) {
      return { ok: false, issues };
    }

    const courseId = findByCode(store.getState().courses, seed.values.code)?.id;
    if (!courseId) {
      issues.push({
        code: "seed.missingReference",
        message: `${label}: không đọc lại được khóa học vừa tạo.`,
      });
      return { ok: false, issues };
    }

    // Enrolment only accepts an `open` course, so every course that ends up
    // beyond `draft` is opened first and only then walked to its final state.
    if (seed.targetStatus !== "draft") {
      const to = seed.targetStatus === "cancelled" ? "cancelled" : "open";
      if (
        !run(
          label,
          store
            .getState()
            .changeCourseStatus(courseId, to, seed.cancelReason)
        )
      ) {
        return { ok: false, issues };
      }
    }

    for (const code of seed.studentCodes) {
      const studentId = findByCode(store.getState().students, code)?.id;
      if (!studentId) {
        issues.push({
          code: "seed.missingReference",
          message: `${label}: không tìm thấy học viên ${code}.`,
        });
        return { ok: false, issues };
      }
      if (!run(`${label} — ${code}`, store.getState().enroll(courseId, studentId))) {
        return { ok: false, issues };
      }
    }

    if (seed.targetStatus === "running" || seed.targetStatus === "completed") {
      if (!run(label, store.getState().changeCourseStatus(courseId, "running"))) {
        return { ok: false, issues };
      }
    }
    if (seed.targetStatus === "completed") {
      if (
        !run(label, store.getState().changeCourseStatus(courseId, "completed"))
      ) {
        return { ok: false, issues };
      }
    }
  }

  for (const code of plan.suspendStaffCodes) {
    const record = findByCode(store.getState().staff, code);
    if (!record) continue;
    if (
      !run(
        `Nhân sự ${code}`,
        store.getState().updateStaff(record.id, {
          code: record.code,
          fullName: record.fullName,
          role: record.role,
          email: record.email,
          phone: record.phone,
          specialties: record.specialties,
          status: "suspended",
          note: record.note,
        })
      )
    ) {
      return { ok: false, issues };
    }
  }

  return { ok: true };
}
