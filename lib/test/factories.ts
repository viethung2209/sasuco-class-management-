/**
 * Record factories shared by the integration and invariant test suites.
 *
 * Test-only: nothing in the application imports this module. Each factory
 * fills a valid, conflict-free default so a test only states the field it is
 * actually about.
 */

import type {
  Course,
  Enrollment,
  Room,
  Session,
  Staff,
  Student,
} from "@/lib/types";

const META = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

export function makeStaff(over: Partial<Staff> & { id: string }): Staff {
  return {
    code: "NV-01",
    fullName: "Nguyễn Văn A",
    role: "teacher",
    email: "",
    phone: "",
    specialties: [],
    status: "active",
    note: "",
    ...META,
    ...over,
  };
}

export function makeRoom(over: Partial<Room> & { id: string }): Room {
  return {
    code: "P.201",
    name: "Phòng 201",
    capacity: 30,
    location: "",
    status: "active",
    note: "",
    ...META,
    ...over,
  };
}

export function makeStudent(over: Partial<Student> & { id: string }): Student {
  return {
    code: "HV-01",
    fullName: "Trần Thị B",
    dateOfBirth: "",
    email: "",
    phone: "",
    status: "active",
    note: "",
    ...META,
    ...over,
  };
}

export function makeCourse(over: Partial<Course> & { id: string }): Course {
  return {
    code: "KH-01",
    name: "Excel cơ bản",
    skill: "Excel",
    teacherId: "gv-1",
    roomId: "p-1",
    minStudents: 5,
    maxStudents: 20,
    startDate: "2026-09-02",
    sessionCount: 10,
    weeklyPattern: [{ weekday: "wed", startTime: "18:00", endTime: "19:30" }],
    note: "",
    status: "draft",
    ...META,
    ...over,
  };
}

export function makeSession(over: Partial<Session> & { id: string }): Session {
  return {
    courseId: "kh-1",
    date: "2026-09-02",
    startTime: "18:00",
    endTime: "19:30",
    roomId: "p-1",
    teacherId: "gv-1",
    status: "scheduled",
    note: "",
    ...META,
    ...over,
  };
}

export function makeEnrollment(
  over: Partial<Enrollment> & { id: string }
): Enrollment {
  return {
    courseId: "kh-1",
    studentId: "hv-1",
    enrolledAt: "2026-08-01T00:00:00.000Z",
    status: "active",
    ...META,
    ...over,
  };
}
