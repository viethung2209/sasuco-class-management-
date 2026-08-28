# P2-B — Khóa học, buổi học, đăng ký

**Phụ thuộc:** P0-A, P0-B. **Song song với:** P1-A/B, P2-A/C/D. **Nghiệm thu CN2.**
Đây là **đường găng** — bắt đầu sớm nhất, ưu tiên tài nguyên cao nhất.

## Tệp sở hữu

`app/courses/**` · `components/courses/**` ·
thân `lib/store/courses-slice.ts`, `sessions-slice.ts`, `enrollments-slice.ts` ·
`lib/store/selectors/{courses,sessions,enrollments}.ts` ·
**xóa** `app/classes/**`, `components/classes/**`

## 1. Đổi tên (làm trước tiên)

`ClassRecord`→`Course`, `/classes`→`/courses`, nhãn "Lớp học"→"Khóa học", `classId`→`courseId`.
Sau bước này `grep -ri "class-record\|ClassRecord\|/classes" app components lib` không còn kết quả
(trừ `className` của React — cẩn thận khi thay hàng loạt).

## 2. Danh sách khóa học `app/courses/page.tsx`

Khuôn `list-page-shell` như P2-A. Cột: Mã · Tên khóa · Kỹ năng · Giảng viên · Phòng · Bắt đầu · Sĩ số (`8/20`) · Trạng thái · Thao tác.
Lọc theo trạng thái (5 giá trị) và theo giảng viên. Tìm kiếm bỏ dấu trên mã, tên, kỹ năng.

`components/courses/course-status-badge.tsx` — 5 trạng thái, nhãn tiếng Việt theo domain-model §5.

## 3. Form khóa học `course-form-dialog.tsx`

Trường theo domain-model §4.4. Điểm cần chú ý:

- `teacherId`: chỉ liệt kê `selectActiveTeachers`; nếu giá trị hiện tại đã `suspended` thì vẫn hiện kèm `(Tạm ngừng)`, không cho chọn lại (business-rules §1).
- `roomId`: `selectActiveRooms`, cùng quy tắc.
- `maxStudents` ≤ sức chứa phòng đã chọn → lỗi tại chỗ.
- `weeklyPattern`: mảng động, thêm/bớt khung giờ, mỗi khung là thứ + giờ bắt đầu + giờ kết thúc.
- Sửa khóa đã có buổi → hộp chọn bắt buộc **Giữ lịch hiện tại** / **Sinh lại toàn bộ buổi chưa diễn ra** (business-rules §4). Không bao giờ ghi đè ngầm.

## 4. Chi tiết khóa `app/courses/[courseId]/page.tsx`

Ba khối, dùng `tabs`:

1. **Thông tin** — trường của khóa, nút đổi trạng thái (Mở tuyển sinh / Khai giảng / Kết thúc / Hủy). Hủy bắt buộc nhập lý do.
2. **Buổi học** — bảng theo ngày: Ngày · Giờ · Phòng · Giảng viên · Trạng thái · Thao tác. Thêm/sửa/dời buổi, đổi phòng và giảng viên cho một buổi, hủy buổi, xóa buổi.
3. **Đăng ký** — danh sách học viên `active`, nút Đăng ký (chọn học viên `active`), nút Hủy đăng ký. Hiển thị cả đăng ký `cancelled` ở phần lịch sử thu gọn.

## 5. `conflict-dialog.tsx`

Nhận `Conflict[]`, hiển thị theo `formatConflictLines` — đọc được hết trong dialog, có thể cuộn.
Mọi thao tác bị chặn đều mở dialog này thay vì chỉ toast.

## 6. Slice

Cài theo hợp đồng P0-A §4. Gọi domain (stub cũng được, P3 xác nhận):

| Action | Gọi |
|---|---|
| `addCourse` | `checkUniqueCode` → `checkAssignable` → `generateSessions` → `detectConflicts` → ghi khóa + buổi trong **một** `set()` |
| `updateCourse` | như trên, `scheduleMode = "regenerate"` thì loại buổi chưa diễn ra rồi sinh lại; `excludeSessionIds` = buổi của chính khóa |
| `changeCourseStatus` | `validateTransition` |
| `removeCourse` | `canDeleteCourse` → xóa khóa + buổi + đăng ký của nó |
| `addSession`/`updateSession` | `checkAssignable` → `detectConflicts` với `excludeSessionIds: [id]` |
| `removeSession` | `canDeleteSession` |
| `enroll` | `validateEnrollment` |
| `unenroll` | `validateUnenrollment` → đặt `status="cancelled"`, ghi `cancelledAt`, **giữ bản ghi** |

**Bất biến:** có vi phạm → `return fail(...)` trước mọi `set()`. Không ghi một phần.

## 7. Selectors

```ts
export const selectCourses, selectSessions, selectEnrollments;
export const selectSessionsByCourse = (courseId: string) => ...;      // sắp theo (date, startTime)
export const selectActiveEnrollmentCount = (courseId: string) => ...;
export const selectEnrolledStudentIds = (courseId: string) => ...;
```

Hợp đồng liên nhánh với P2-C và P2-D — đúng tên, tạo sớm.

## Nghiệm thu

- Tạo khóa → buổi học được sinh đúng số lượng và đúng thứ trong tuần.
- Dời một buổi vào giờ đã có buổi khác của cùng phòng → bị chặn, dialog nêu rõ, dữ liệu không đổi.
- Đăng ký vượt sĩ số / khóa không `open` → bị chặn kèm thông báo đúng mẫu.
- Không còn `/classes` trong toàn bộ mã nguồn.
- `pnpm typecheck`, `pnpm lint`, `pnpm build` sạch.

## Rủi ro

- Thay hàng loạt `class` → `course` dễ đụng `className`. Thay theo từng định danh cụ thể, không regex rộng.
- `updateCourse` với `regenerate` là chỗ dễ ghi một phần nhất → dựng trọn state mới rồi mới `set()` một lần.
