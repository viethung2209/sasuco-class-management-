# P0-A — Đóng băng hợp đồng

**Ngày:** 28/08/2026 · **Trạng thái:** hoàn thành

## 1. Tệp đã tạo / sửa / xóa

### Tạo
| Tệp | Nội dung |
|---|---|
| `lib/schemas/common.ts` | `TIME_PATTERN`, `DATE_PATTERN`, `ENTITY_STATUSES`/`_LABELS`, `WEEKDAYS`/`WEEKDAY_LABELS`, `optionalEmail`, `optionalPhone`, `entityStatusSchema`, `weekdaySchema`, `weeklySlotSchema` |
| `lib/schemas/staff-schema.ts` | `STAFF_ROLES`, `STAFF_ROLE_LABELS`, `staffFormSchema`, `StaffFormValues`, `emptyStaffForm` |
| `lib/schemas/room-schema.ts` | `roomFormSchema`, `RoomFormValues`, `emptyRoomForm` |
| `lib/schemas/course-schema.ts` | `COURSE_STATUSES`, `COURSE_STATUS_LABELS`, `courseStatusSchema`, `courseFormSchema`, `CourseFormValues`, `emptyCourseForm` |
| `lib/schemas/session-schema.ts` | `SESSION_STATUSES`, `SESSION_STATUS_LABELS`, `sessionStatusSchema`, `sessionFormSchema`, `SessionFormValues`, `emptySessionForm` |
| `lib/domain/snapshot.ts` | `DomainSnapshot`, `EMPTY_SNAPSHOT` |
| `lib/domain/result.ts` | `Issue`, `DomainResult`, `OK`, `fail` |
| `lib/domain/schedule.ts` | `SessionDraft`, `generateSessions` — stub `TODO(P1-A)` |
| `lib/domain/conflict.ts` | `ConflictKind`, `Conflict`, `detectConflicts`, `detectStudentScheduleConflicts`, `formatConflictLines`, `conflictsToResult` — stub `TODO(P1-A)` |
| `lib/domain/constraints.ts` | 5 hàm `canDelete*`, `checkAssignable`, `checkUniqueCode` — stub `TODO(P1-B)` |
| `lib/domain/lifecycle.ts` | `COURSE_TRANSITIONS` (bảng thật), `validateTransition`, `LifecycleChange`, `evaluateCourseLifecycle` — stub `TODO(P1-B)` |
| `lib/domain/enrollment.ts` | `validateEnrollment`, `validateUnenrollment` — stub `TODO(P1-B)` |
| `lib/domain/alerts.ts` | `AlertLevel`, `Alert`, `buildAlerts` — stub `TODO(P1-B)` |
| `lib/store/staff-slice.ts` | `StaffSlice`, `createStaffSlice` — thân thật |
| `lib/store/rooms-slice.ts` | `RoomsSlice`, `createRoomsSlice` — thân thật |
| `lib/store/courses-slice.ts` | `CoursesSlice`, `createCoursesSlice` — khung `TODO(P2-B)` |
| `lib/store/sessions-slice.ts` | `SessionsSlice`, `createSessionsSlice` — khung `TODO(P2-B)` |
| `lib/store/selectors/snapshot.ts` | `selectSnapshot` |

### Sửa
| Tệp | Thay đổi |
|---|---|
| `lib/types.ts` | 6 union trạng thái + `Staff`/`Room`/`Student`/`Course`/`Session`/`Enrollment`/`WeeklySlot`; bỏ `ClassRecord` |
| `lib/schemas/student-schema.ts` | Viết lại: thêm `code`, `status`, `dateOfBirth` không ở tương lai (`superRefine`) |
| `lib/store/students-slice.ts` | Action trả `DomainResult`, bỏ xóa lan truyền enrollment |
| `lib/store/enrollments-slice.ts` | Viết lại theo hợp đồng `enroll(courseId, studentId)` / `unenroll(enrollmentId)` |
| `lib/store/app-store.ts` | Gộp 6 slice, `version: 2`, `migrate` từ v1 → state rỗng, `partialize` 6 mảng |

### Xóa
- `lib/schemas/class-schema.ts`
- `lib/store/classes-slice.ts`

## 2. Sai lệch so với đặc tả

| Sai lệch | Lý do |
|---|---|
| Thêm `lib/schemas/common.ts` ngoài 5 tệp thực thể | DRY: `optionalEmail`, `optionalPhone`, `TIME_PATTERN`, `weeklySlotSchema`, `WEEKDAY_LABELS`, nhãn trạng thái dùng chung ở ≥2 schema. Vẫn nằm trong `lib/schemas/**` do P0-A sở hữu. `WEEKDAYS`/`WEEKDAY_LABELS` trước ở `class-schema.ts` nên phải có nơi mới. |
| Slice `courses`/`sessions`/`enrollments` trả `fail({ code: "not-implemented", ... })` thay vì `OK` rỗng | Trả `OK` mà không ghi gì là báo thành công giả. Trả lỗi tường minh bảo đảm "tất cả hoặc không" ngay ở pha khung. P2-B thay thân. |
| `applyLifecycleChanges` cài đặt thật (không stub) | Chỉ là ánh xạ state thuần, thay đổi đã do `lib/domain` tính; no-op `void` sẽ là lỗi im lặng. Có bảo vệ: chỉ áp dụng khi `change.from` khớp trạng thái hiện tại. |
| `COURSE_TRANSITIONS` điền bảng thật ngay | Là hằng số hình dạng (domain-model §5), không phải logic; P1-B cần nó làm mốc. |
| `update*`/`remove*` của staff/rooms/students trả `fail(...not-found)` | Hành vi thật, không phải luật nghiệp vụ; tránh ghi im lặng vào bản ghi không tồn tại. |
| Stub dùng `void param;` trước `return` | Giữ nguyên tên tham số theo §3 mà không vi phạm `no-unused-vars`. P1 xóa dòng `void` khi cài đặt. |

## 3. Cổng chất lượng

| Kiểm tra | Kết quả |
|---|---|
| `pnpm lint` | Sạch |
| `pnpm typecheck` — tệp P0-A sở hữu | 0 lỗi |
| `grep -r "ClassRecord" lib/` | Không kết quả |
| Mọi export §3, §4 | Có đủ, đúng tên |
| `lib/domain/` không import React / store / component | Đúng — chỉ import `@/lib/types` và các tệp cùng thư mục |

### Lỗi typecheck còn lại (KHÔNG thuộc P0-A, không tự sửa)

Đều do scaffold `ClassRecord` cũ, P2-B dọn:

- `components/classes/class-detail-view.tsx` — 5 lỗi
- `components/classes/class-form-dialog.tsx` — 6 lỗi
- `components/classes/classes-view.tsx` — 6 lỗi
- `components/classes/class-status-badge.tsx` — 1 lỗi
- `lib/store/selectors.ts` — 4 lỗi (tệp cũ, được yêu cầu để nguyên)

## 4. Yêu cầu đổi hợp đồng

Không có. Mọi chữ ký ở §3 và §4 cài đặt được nguyên văn.

Ba điểm cần P1/P2 lưu ý (không phải yêu cầu đổi):

1. `selectSnapshot` tạo object mới mỗi lần gọi → không dùng trực tiếp trong `useAppStore(selectSnapshot)` nếu không có `useShallow`; trong action nên dùng `selectSnapshot(useAppStore.getState())`.
2. `OK` được khai báo `const OK: DomainResult` theo §3. Muốn thu hẹp kiểu tại nơi gọi thì kiểm tra `result.ok` như bình thường — không cần đổi khai báo.
3. `lib/store/selectors.ts` (tệp cũ) chưa xóa được vì nằm ngoài quyền sở hữu P0-A; P2 cần xóa hoặc viết lại thành `lib/store/selectors/*.ts`.

Status: DONE_WITH_CONCERNS
Summary: Toàn bộ hợp đồng types / schemas / domain stub / store slice đã đóng băng; lint sạch và typecheck không còn lỗi nào trong tệp P0-A sở hữu.
Concerns/Blockers: `pnpm typecheck` toàn dự án vẫn đỏ do `components/classes/**` và `lib/store/selectors.ts` còn tham chiếu scaffold `ClassRecord` — đúng như dự kiến, thuộc P2-B.
