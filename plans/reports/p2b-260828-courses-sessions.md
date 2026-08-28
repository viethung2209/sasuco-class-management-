# P2-B — Khóa học, buổi học, đăng ký

Ngày: 2026-08-28 · Pha: `phase-2b-courses-sessions.md` · Trạng thái: hoàn thành

## Cổng chất lượng

| Cổng | Kết quả |
|---|---|
| `pnpm typecheck` | sạch |
| `pnpm lint` | sạch (0 error, 0 warning) |
| `pnpm build` | xanh, 8 tuyến, gồm `/courses` và `ƒ /courses/[courseId]` |
| `pnpm test` | 111/111 xanh |

`grep -ri "ClassRecord\|/classes\|classId"` trên `app components lib` chỉ còn **một** kết quả:
`lib/store/app-store.ts:64` — bình luận lịch sử của `migrate` (v1 dữ liệu scaffold). Tệp đó
không thuộc quyền sửa của pha này.

## Tệp đã xóa

- `app/classes/**` (2 tệp)
- `components/classes/**` (4 tệp) — đang import `lib/store/selectors.ts` đã bị gỡ nên làm đỏ typecheck.

## Tệp đã tạo

| Tệp | Vai trò |
|---|---|
| `app/courses/page.tsx` | Server Component mỏng |
| `app/courses/[courseId]/page.tsx` | Server Component, `await params` |
| `components/courses/courses-view.tsx` | Danh sách, lọc, tìm kiếm, phân trang |
| `components/courses/course-form-dialog.tsx` | Form thêm/sửa khóa |
| `components/courses/weekly-pattern-field.tsx` | Mảng động khung giờ (`useFieldArray`) |
| `components/courses/assignable-options.ts` | Dựng option giảng viên/phòng theo business-rules §1 |
| `components/courses/course-detail-view.tsx` | Vỏ `tabs` của trang chi tiết |
| `components/courses/course-info-panel.tsx` | Tab Thông tin + đổi trạng thái + hủy có lý do |
| `components/courses/course-sessions-panel.tsx` | Tab Buổi học |
| `components/courses/session-form-dialog.tsx` | Thêm/sửa/dời buổi, đổi phòng & giảng viên |
| `components/courses/course-enrollments-panel.tsx` | Tab Đăng ký + lịch sử `cancelled` thu gọn |
| `components/courses/course-status-badge.tsx` | 5 trạng thái |
| `components/courses/conflict-dialog.tsx` | Nhận `Conflict[]`, hiển thị `formatConflictLines` |
| `lib/store/selectors/courses.ts` | `selectCourses`, `selectCourseById` |
| `lib/store/selectors/sessions.ts` | `selectSessions`, `selectSessionsByCourse` |
| `lib/store/selectors/enrollments.ts` | `selectEnrollments`, `selectActiveEnrollmentCount`, `selectEnrolledStudentIds` |

## Tệp đã sửa (chỉ thân, giữ nguyên chữ ký)

`lib/store/courses-slice.ts`, `lib/store/sessions-slice.ts`, `lib/store/enrollments-slice.ts`

## Chữ ký selectors đã export

```ts
// lib/store/selectors/courses.ts
selectCourses(state): Course[]
selectCourseById(id): (state) => Course | undefined

// lib/store/selectors/sessions.ts
selectSessions(state): Session[]
selectSessionsByCourse(courseId): (state) => Session[]   // sắp theo (date, startTime)

// lib/store/selectors/enrollments.ts
selectEnrollments(state): Enrollment[]
selectActiveEnrollmentCount(courseId): (state) => number
selectEnrolledStudentIds(courseId): (state) => string[]  // chỉ đăng ký active
```

`selectSessionsByCourse` và `selectEnrolledStudentIds` nhớ kết quả theo `WeakMap<mảng nguồn, Map<id, kết quả>>`
để trả về tham chiếu ổn định — cùng cách nhánh P2-A dùng cho `selectActiveTeachers`.

## Bất biến tất-cả-hoặc-không trong slice

Mọi action `return fail(...)` trước mọi `set()`, dựng trọn state mới rồi `set()` một lần.
Snapshot lấy bằng `selectSnapshot(get())`.

| Action | Chuỗi kiểm tra |
|---|---|
| `addCourse` | `checkUniqueCode` → `checkAssignable` → `generateSessions` → `detectConflicts` → một `set()` ghi khóa + buổi |
| `updateCourse` | như trên; `regenerate` giữ buổi có `date < hôm nay`, sinh lại phần còn lại; `excludeSessionIds` = toàn bộ buổi của khóa |
| `changeCourseStatus` | `validateTransition` (bao gồm bắt buộc lý do khi hủy) |
| `removeCourse` | `canDeleteCourse` → xóa khóa + buổi + đăng ký trong một `set()` |
| `addSession` | tồn tại khóa → `checkAssignable` → `detectConflicts` |
| `updateSession` | `checkAssignable` → `detectConflicts` với `excludeSessionIds: [id]` |
| `cancelSession` | chặn hủy hai lần, đặt `status = "cancelled"` |
| `removeSession` | `canDeleteSession(..., new Date())` |
| `enroll` | `validateEnrollment` |
| `unenroll` | `validateUnenrollment` → `status = "cancelled"`, ghi `cancelledAt`, giữ bản ghi |

## Sai lệch và lý do

1. **`selectSnapshot(get())` thay vì `selectSnapshot(useAppStore.getState())`.**
   `app-store.ts` import các slice, nên slice import ngược `useAppStore` sẽ tạo vòng lặp module.
   `get()` của zustand trả đúng cùng một `AppStore`.
2. **`updateCourse` chế độ `keep` không lan truyền giảng viên/phòng mới xuống các buổi đã có.**
   `Session` là nguồn sự thật sau khi sinh (domain-model §4.4); "Giữ lịch hiện tại" được hiểu
   đúng nghĩa là không đụng vào buổi nào. Muốn lan truyền thì chọn "Sinh lại".
   Xung đột vẫn được kiểm tra lại trên toàn bộ tập buổi sau thay đổi ở cả hai chế độ.
3. **`maxStudents ≤ sức chứa phòng` (I6) kiểm tra ở form, không ở slice.**
   `lib/domain/` chưa có hàm thuần cho ràng buộc này và pha này không được sửa `lib/domain/**`.
   Form báo lỗi tại chỗ trên trường `maxStudents`. Cần P3 bổ sung gate ở tầng domain.
4. **`conflict-dialog.tsx` hiện chưa có nơi gọi.** Slice trả `Issue[]` (chuỗi đã định dạng),
   nên các luồng bị chặn dùng `ConstraintErrorDialog` — cùng giao diện, cuộn được, đọc hết.
   Tệp vẫn được tạo đúng hợp đồng `Conflict[]` cho P2-C/P2-D/P3.
5. **Hai form dialog theo kiến trúc tách component** (`CourseForm` / `SessionForm` mount trong
   `{open ? ... : null}`), đồng nhất với `staff-form-dialog.tsx` và `room-form-dialog.tsx`
   của P2-A và tránh `react-hooks/set-state-in-effect`.
6. **`useWatch` thay `form.watch`** trong course form — `form.watch` bị React Compiler cảnh báo
   `incompatible-library`.
7. **Không có nút xuất Excel** — đúng phạm vi, P3 gắn.
8. **Không có selector `selectHydrated`** trong dự án; các view đọc `useAppStore((s) => s.hydrated)`
   như nhánh P2-A.

## Ghi chú xung đột ghi

`components/courses/session-form-dialog.tsx` bị điều phối viên sửa song song giữa chừng và
thành bản lai không biên dịch được. Đã đọc lại toàn bộ, chọn kiến trúc tách component, viết lại
trọn tệp và áp cùng cách cho `course-form-dialog.tsx`.

## Câu hỏi chưa giải quyết

1. Chế độ "Giữ lịch hiện tại" có nên đồng bộ giảng viên/phòng mới của khóa xuống các buổi
   **chưa diễn ra** không? Hiện đang không — cần xác nhận với nghiệp vụ.
2. I6 (`maxStudents ≤ sức chứa`) nên có hàm thuần trong `lib/domain/constraints.ts` để slice
   gọi được, thay vì chỉ chặn ở form.
3. Bình luận lịch sử ở `lib/store/app-store.ts:64` còn nhắc `classes`/`classId`. Chủ sở hữu
   tệp đó nên diễn đạt lại nếu muốn grep hoàn toàn sạch.

Status: DONE
Summary: Đã xóa toàn bộ mã `classes`, dựng trọn tính năng khóa học / buổi học / đăng ký gồm 13 tệp UI, 3 tệp selector và cài đặt thật cho 3 slice với bất biến tất-cả-hoặc-không; typecheck, lint, build và 111 test đều sạch.
Concerns/Blockers: Ràng buộc I6 hiện chỉ chặn ở form vì `lib/domain/` không thuộc quyền sửa của pha này — P3 nên đưa xuống tầng domain. Ngữ nghĩa "Giữ lịch hiện tại" đối với việc đổi giảng viên/phòng cấp khóa cần nghiệp vụ xác nhận.
