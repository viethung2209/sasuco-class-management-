# P0-A — Đóng băng hợp đồng

**Phụ thuộc:** không. **Song song với:** P0-B. **Chặn:** toàn bộ P1, P2.

Pha này **chỉ định nghĩa hình dạng**, không cài đặt logic. Mọi hàm miền trả về giá trị rỗng/`{ ok: true }`
kèm `// TODO(P1-x)`. Mục tiêu: sau pha này `pnpm typecheck` sạch và mọi nhánh sau import được mà không chờ nhau.

## Tệp sở hữu

`lib/types.ts` · `lib/schemas/**` · `lib/domain/*.ts` (stub) · `lib/store/app-store.ts` · `lib/store/*-slice.ts` (khung) · `lib/store/selectors/snapshot.ts`

## 1. `lib/types.ts`

Khai báo đúng [domain-model.md](../../docs/domain-model.md) §4–§5:

```ts
export type EntityStatus = "active" | "suspended";
export type StaffRole = "teacher" | "staff";
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type CourseStatus = "draft" | "open" | "running" | "completed" | "cancelled";
export type SessionStatus = "scheduled" | "cancelled";
export type EnrollmentStatus = "active" | "cancelled";

type RecordMeta = { id: string; createdAt: string; updatedAt: string };

export type Staff      = StaffFormValues   & RecordMeta;
export type Room       = RoomFormValues    & RecordMeta;
export type Student    = StudentFormValues & RecordMeta;
export type Course     = CourseFormValues  & RecordMeta & { status: CourseStatus; cancelReason?: string };
export type Session    = SessionFormValues & RecordMeta & { courseId: string; status: SessionStatus };
export type Enrollment = RecordMeta & {
  courseId: string; studentId: string; enrolledAt: string;
  status: EnrollmentStatus; cancelledAt?: string;
};
export type WeeklySlot = { weekday: Weekday; startTime: string; endTime: string };
```

`ClassRecord` bị xóa. Không giữ alias tương thích ngược — P2-B dọn nơi dùng cũ.

## 2. `lib/schemas/`

Một tệp mỗi thực thể, mọi thông báo lỗi bằng tiếng Việt có dấu:
`staff-schema.ts`, `room-schema.ts`, `student-schema.ts`, `course-schema.ts`, `session-schema.ts`.

Ràng buộc lấy nguyên từ domain-model §4. Điểm cần chú ý:

- `code`: `/^[A-Z0-9-]{2,20}$/` cho `Staff`; `Room` / `Student` / `Course` theo bảng của tài liệu.
- Kiểm tra `endTime > startTime` bằng `superRefine` trên `WeeklySlot` và `Session`.
- `minStudents <= maxStudents` bằng `superRefine` trên `Course`.
- **Không** kiểm tra trùng mã ở zod (cần nhìn toàn bộ dữ liệu → thuộc `lib/domain`).
- `weeklyPattern`: `z.array(weeklySlotSchema).min(1, "Cần ít nhất một khung giờ trong tuần")`.

Xóa `class-schema.ts` sau khi `course-schema.ts` sẵn sàng.

## 3. `lib/domain/` — chữ ký khóa (KHÔNG đổi sau pha này)

```ts
// lib/domain/snapshot.ts
export type DomainSnapshot = {
  staff: Staff[]; rooms: Room[]; students: Student[];
  courses: Course[]; sessions: Session[]; enrollments: Enrollment[];
};

// lib/domain/result.ts
export type Issue = { code: string; message: string };   // message: tiếng Việt, sẵn sàng hiển thị
export type DomainResult = { ok: true } | { ok: false; issues: Issue[] };
export const OK: DomainResult;
export function fail(...issues: Issue[]): DomainResult;
```

```ts
// lib/domain/schedule.ts                                   → P1-A
export type SessionDraft = Omit<Session, "id" | "createdAt" | "updatedAt">;
export function generateSessions(course: Course): SessionDraft[];

// lib/domain/conflict.ts                                   → P1-A
export type ConflictKind = "teacher" | "room" | "student";
export type Conflict = {
  kind: ConflictKind; message: string;
  courseId: string; date: string; startTime: string; endTime: string;
  sessionId?: string; subjectId: string;   // teacherId | roomId | studentId
};
export function detectConflicts(input: {
  snapshot: DomainSnapshot;
  candidates: SessionDraft[];
  excludeSessionIds?: string[];
  excludeCourseIds?: string[];
}): Conflict[];
export function detectStudentScheduleConflicts(input: {
  snapshot: DomainSnapshot; studentId: string; courseId: string; now: Date;
}): Conflict[];
export function formatConflictLines(conflicts: Conflict[]): string[]; // ≤5 dòng + "và N xung đột khác."
export function conflictsToResult(conflicts: Conflict[]): DomainResult;

// lib/domain/constraints.ts                                → P1-B
export function canDeleteStaff(s: DomainSnapshot, id: string): DomainResult;
export function canDeleteRoom(s: DomainSnapshot, id: string): DomainResult;
export function canDeleteStudent(s: DomainSnapshot, id: string): DomainResult;
export function canDeleteCourse(s: DomainSnapshot, id: string): DomainResult;
export function canDeleteSession(s: DomainSnapshot, id: string, now: Date): DomainResult;
export function checkAssignable(s: DomainSnapshot, ref: {
  teacherId?: string; roomId?: string; studentId?: string;
}): DomainResult;                        // chặn hồ sơ suspended — business-rules §1
export function checkUniqueCode(s: DomainSnapshot,
  entity: "staff" | "room" | "student" | "course",
  code: string, selfId?: string): DomainResult;

// lib/domain/lifecycle.ts                                  → P1-B
export const COURSE_TRANSITIONS: Record<CourseStatus, CourseStatus[]>;
export function validateTransition(s: DomainSnapshot, courseId: string,
  to: CourseStatus, now: Date, reason?: string): DomainResult;
export type LifecycleChange = {
  courseId: string; from: CourseStatus; to: CourseStatus; cancelReason?: string;
};
export function evaluateCourseLifecycle(s: DomainSnapshot, now: Date): LifecycleChange[];

// lib/domain/enrollment.ts                                 → P1-B
export function validateEnrollment(s: DomainSnapshot,
  courseId: string, studentId: string, now: Date): DomainResult;
export function validateUnenrollment(s: DomainSnapshot, enrollmentId: string): DomainResult;

// lib/domain/alerts.ts                                     → P1-B
export type AlertLevel = "danger" | "warning" | "info";
export type Alert = { id: string; level: AlertLevel; title: string; detail: string; href: string };
export function buildAlerts(s: DomainSnapshot, now: Date): Alert[];
```

## 4. `lib/store/`

Sáu slice: `staff-slice.ts`, `rooms-slice.ts`, `students-slice.ts`, `courses-slice.ts`, `sessions-slice.ts`, `enrollments-slice.ts`. `classes-slice.ts` bị xóa.

**Hợp đồng action — mọi action ghi trả `DomainResult`, không throw, không ghi một phần:**

```ts
export type StaffSlice = {
  staff: Staff[];
  addStaff(values: StaffFormValues): DomainResult;
  updateStaff(id: string, values: StaffFormValues): DomainResult;
  removeStaff(id: string): DomainResult;
};
// rooms / students theo cùng khuôn

export type CoursesSlice = {
  courses: Course[];
  addCourse(values: CourseFormValues): DomainResult;       // sinh luôn Session, tất cả hoặc không
  updateCourse(id: string, values: CourseFormValues,
    scheduleMode: "keep" | "regenerate"): DomainResult;    // business-rules §4
  changeCourseStatus(id: string, to: CourseStatus, reason?: string): DomainResult;
  removeCourse(id: string): DomainResult;                  // xóa kèm session + enrollment, có chủ đích
  applyLifecycleChanges(changes: LifecycleChange[]): void;
};

export type SessionsSlice = {
  sessions: Session[];
  addSession(values: SessionFormValues & { courseId: string }): DomainResult;
  updateSession(id: string, values: SessionFormValues): DomainResult;
  cancelSession(id: string): DomainResult;
  removeSession(id: string): DomainResult;
};

export type EnrollmentsSlice = {
  enrollments: Enrollment[];
  enroll(courseId: string, studentId: string): DomainResult;
  unenroll(enrollmentId: string): DomainResult;
};
```

`lib/store/selectors/snapshot.ts`:

```ts
export const selectSnapshot = (s: AppStore): DomainSnapshot => ({ ... });
```

`app-store.ts`: gộp 6 slice + `hydrated`; `partialize` liệt kê đúng 6 mảng; `version: 2`;
`migrate(persisted, from)` — từ `1` trả state rỗng kèm chú thích *dữ liệu scaffold không tương thích, bỏ*.

## 5. Cài đặt trong pha này

Chỉ phần **không cần luật nghiệp vụ**: `set()` thuần cho add/update/remove của staff/rooms/students,
gán `id = crypto.randomUUID()`, `createdAt`/`updatedAt`. Mọi chỗ cần domain: gọi stub, để lại
`// TODO(P3): nối kiểm tra ràng buộc`. P3 nối.

## Nghiệm thu

- `pnpm typecheck` sạch.
- Mọi chữ ký ở §3 và §4 tồn tại, export đúng tên.
- Không còn tham chiếu `ClassRecord` trong `lib/`.

## Rủi ro

Đổi chữ ký sau pha này làm hỏng mọi nhánh song song → coi §3 là bất biến. Thiếu thì **thêm hàm mới**, không sửa hàm cũ.
