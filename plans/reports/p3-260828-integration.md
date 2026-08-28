# P3 — Tích hợp cửa ngõ ghi & cổng chất lượng

Ngày: 2026-08-28 · Đơn luồng, một chủ sở hữu.

## 1. Rà 5 cửa ngõ ghi (business-rules §3.3)

| # | Cửa ngõ | Nơi | Kết quả rà |
|---|---|---|---|
| 1 | Sinh lịch khi tạo khóa | `courses-slice.addCourse` | Gọi `checkUniqueCode` → `checkAssignable` → `checkRoomCapacity` (mới) → `generateSessions` → `detectConflicts` trên toàn tập, `fail()` trước `set()`. Ghi khóa + buổi trong MỘT `set()`. Không stub. |
| 2 | Thêm / sửa / dời buổi | `sessions-slice.addSession`, `updateSession` | Gọi `checkAssignable` rồi `detectConflicts`; `updateSession` loại chính bản ghi bằng `excludeSessionIds`. Không stub. |
| 3 | Đổi giảng viên / phòng của khóa | `courses-slice.updateCourse` | **Đã sửa lỗi** — xem §2. Nay lan giá trị mới xuống buổi chưa diễn ra rồi `detectConflicts` trên toàn tập, loại các buổi cũ của chính khóa. |
| 4 | Đăng ký học viên | `enrollments-slice.enroll` | Gọi `validateEnrollment` (5 lý do §5.3 + `detectStudentScheduleConflicts` trên toàn bộ buổi chưa diễn ra). Không stub. |
| 5 | `draft` → `open` | `courses-slice.changeCourseStatus` | Gọi `validateTransition` (≥1 buổi, giảng viên/phòng `active`, không xung đột). Không stub. |

Mỗi cửa ngõ có test tích hợp tại `lib/store/gateways.test.ts`, chạy trên store mới tạo
(`create<AppStore>()(createAppStoreState)`, không persist, không DOM), giờ hệ thống cố định
`2026-09-01` bằng `vi.setSystemTime`. Mỗi ca vi phạm khẳng định hai vế: hàm trả `fail` với
thông báo tiếng Việt đúng mẫu, **và** ảnh chụp toàn bộ 6 bộ sưu tập trước/sau bằng nhau.

## 2. Lỗi đã sửa: "Giữ lịch hiện tại" không lan giảng viên/phòng

`updateCourse(..., "keep")` trước đây chỉ ghi bản ghi khóa; các buổi chưa diễn ra vẫn giữ
`teacherId`/`roomId` cũ, nên việc kiểm lại xung đột không có đối tượng thật để kiểm.

Nay: giữ nguyên `date`/`startTime`/`endTime` của buổi hiện có, nhưng nếu `teacherId` (hoặc
`roomId`) **của khóa** đổi thì giá trị mới lan xuống mọi buổi `date >= hôm nay` và
`status !== "cancelled"`; sau đó `detectConflicts` chạy trên toàn tập, có xung đột thì `fail()`
và không ghi gì.

**Quyết định về buổi dạy thay:** GHI ĐÈ. Một buổi từng được đổi giảng viên/phòng riêng lẻ sẽ bị
đưa về giá trị mới của khóa, vì người dùng vừa ra quyết định ở cấp khóa — đó là tuyên bố ý định
rộng hơn. Hai giới hạn giữ cho việc ghi đè không phá dữ liệu:

- chỉ lan trường **thực sự đổi** ở cấp khóa (đổi phòng không đụng tới giảng viên dạy thay);
- buổi **đã diễn ra** và buổi **đã hủy** không bao giờ bị viết lại.

Ba test phủ: lan xuống + giữ quá khứ, ghi đè dạy thay khi khóa đổi giảng viên, không đụng dạy
thay khi khóa không đổi gì.

## 3. Ràng buộc I6 xuống tầng domain

Thêm hàm thuần `checkRoomCapacity(snapshot, roomIds, maxStudents)` vào `lib/domain/constraints.ts`
(trả `Issue` cho từng phòng quá nhỏ, khử trùng lặp, bỏ qua phòng không tồn tại vì `checkAssignable`
đã báo). Gọi từ:

- `addCourse` — phòng của khóa (buổi sinh ra đều kế thừa phòng này);
- `updateCourse` — phòng của khóa **và** phòng của mọi buổi chưa diễn ra sau thay đổi.

Kiểm tra ở form (`course-form-dialog`) được giữ nguyên làm phản hồi sớm; luật thật nay nằm ở domain.
4 test đơn vị + 1 test cửa ngõ.

## 4. Vòng đời tự động

`components/providers/store-hydration-provider.tsx`: sau khi promise `persist.rehydrate()` hoàn tất
thì gọi `evaluateCourseLifecycle` + `applyLifecycleChanges`; đăng ký `window.addEventListener("focus")`
và gỡ khi unmount; lỗi đọc IndexedDB có `catch` + toast riêng, không nuốt lặng.

Toast: 1 khóa đổi → nêu tên khóa và trạng thái mới, `description` là `cancelReason` nếu có;
>1 khóa → `N khóa học vừa được cập nhật trạng thái.` Đếm theo **số khóa**, không theo số bước, vì
một khóa có thể đi `open → running → completed` trong cùng một lượt quét.

Idempotent: `evaluateCourseLifecycle` chỉ trả về các bước còn *đến hạn*, và `applyLifecycleChanges`
bỏ qua thay đổi có `from` không còn khớp trạng thái hiện tại (đã có test tại
`lib/domain/lifecycle.test.ts`). Sau lượt đầu, focus lặp trả về danh sách rỗng → `runLifecycle`
thoát sớm, không sinh toast.

## 5. ExportButton

- `components/courses/course-detail-view.tsx` — nút "Xuất danh sách học viên" ở header, dựng bằng
  `buildCourseRoster(snapshot, courseId)`, `fileName = courseRosterFileName(course.code)`.
- `components/staff/staff-view.tsx` — nút "Xuất lịch dạy" ở cột Thao tác, **chỉ** hiện với
  `role === "teacher"`; khoảng ngày suy ra từ buổi sớm nhất/muộn nhất của chính giảng viên đó nên
  không cần bộ chọn ngày; `fileName = teacherScheduleFileName(item.code)`.
- `ExportButton` được **thêm** hai prop tùy chọn `variant` / `size` (mặc định giữ nguyên hành vi cũ)
  để nút trong hàng bảng không lấn át. Hợp đồng cũ không đổi.

`fileName` cả hai chỗ là tên gốc không đuôi, không ngày — `timestampedFileName` tự thêm `_yyyyMMdd.xlsx`.

## 6. Bất biến I1–I8

`lib/domain/invariants.test.ts` cài 8 hàm `checkI1`…`checkI8` đọc snapshot và trả danh sách vi phạm,
rồi chứng minh hai chiều: bộ dữ liệu lành mạnh không vi phạm gì, và mỗi bộ dữ liệu cố tình hỏng đều
bị bắt.

| # | Cách kiểm | Kết quả |
|---|---|---|
| I1 | Tự động — khóa `open`/`running`/`completed` không có buổi | Đạt |
| I2 | Tự động — phát lại toàn bộ buổi `scheduled` qua `detectConflicts`, lọc `kind === "room"` | Đạt |
| I3 | Như trên, `kind === "teacher"` | Đạt |
| I4 | Như trên, `kind === "student"` | Đạt |
| I5 | Tự động — đếm đăng ký `active` so với `maxStudents` | Đạt |
| I6 | Tự động — `maxStudents` so với sức chứa mọi phòng khóa dùng | Đạt |
| I7 | Tự động — khóa chưa kết thúc dùng giảng viên/phòng `suspended` | Đạt |
| I8 | Tự động — buổi/đăng ký trỏ tới bản ghi không còn tồn tại | Đạt |

I2–I4 dùng lại `detectConflicts` thay vì cài lại luật giao giờ lần thứ hai, nên không có nguy cơ hai
cài đặt trôi khác nhau.

**Không kiểm tự động được (phải kiểm tay):**

- **I7 ở mức thời điểm.** Bộ kiểm chỉ đọc trạng thái *hiện tại*. Nếu một giảng viên bị chuyển sang
  `suspended` sau khi lịch đã xếp, dữ liệu vi phạm I7 một cách hợp lệ theo §1 (buổi đã xếp giữ nguyên).
  Kiểm tay: mở màn hình tổng quan, xác nhận khối cảnh báo "Dùng hồ sơ tạm ngừng" nêu đúng khóa đó.
- **I8 xuyên phiên trình duyệt.** Bộ kiểm chạy trên snapshot trong bộ nhớ; muốn chắc IndexedDB không
  chứa rác từ phiên cũ, kiểm tay: xóa một hồ sơ bị ràng buộc (phải bị chặn), tải lại trang, xác nhận
  dữ liệu còn nguyên.
- **Hộp thoại xung đột.** Việc "dialog nêu đủ thông tin và đọc được hết" là yêu cầu giao diện, kiểm
  bằng mắt trên `/courses` khi gây xung đột.

## 7. Dọn nợ

- `grep -rn "TODO\|FIXME" app components lib` → **không còn dòng nào**. Không có stub trả `OK` giả.
- `grep -rin "ClassRecord|/classes|classId" app components lib` → chỉ còn **một** bình luận lịch sử ở
  `lib/store/app-store.ts` giải thích vì sao `migrate` bỏ dữ liệu phiên bản 1; giữ nguyên vì nó là lý
  do tồn tại của nhánh `from < 2`.
- `selectActiveTeachers` / `selectActiveRooms` dùng ở `course-form-dialog.tsx` và
  `session-form-dialog.tsx`; `selectActiveStudents` dùng ở `course-enrollments-panel.tsx`. Đúng chỗ.
- `alert.href` chỉ sinh ba dạng: `/courses/{id}`, `/staff`, `/rooms` — cả ba đều là tuyến có thật
  (`next build` liệt kê `/courses/[courseId]`, `/staff`, `/rooms`). Không có liên kết chết.

## 8. Cổng chất lượng

| Lệnh | Kết quả |
|---|---|
| `pnpm typecheck` | Sạch |
| `pnpm lint` | Sạch, 0 cảnh báo |
| `pnpm test` | 9 tệp, **144/144** xanh |
| `pnpm build` | Thành công, 8 tuyến + `/_not-found` |

Số test: **111 trước → 144 sau** (+33: 4 `checkRoomCapacity`, 11 bất biến I1–I8, 18 cửa ngõ ghi).

## Tệp đã đổi / thêm

- Sửa: `lib/domain/constraints.ts`, `lib/store/courses-slice.ts`, `lib/store/app-store.ts`,
  `lib/domain/constraints.test.ts`, `components/providers/store-hydration-provider.tsx`,
  `components/reports/export-button.tsx`, `components/courses/course-detail-view.tsx`,
  `components/staff/staff-view.tsx`
- Thêm: `lib/test/factories.ts`, `lib/domain/invariants.test.ts`, `lib/store/gateways.test.ts`

Mở rộng hợp đồng công khai (chỉ thêm, không đổi cái cũ): `checkRoomCapacity`, `createAppStoreState`,
hai prop tùy chọn của `ExportButton`.

## Câu hỏi chưa giải quyết

1. Ghi đè buổi dạy thay khi đổi giảng viên ở cấp khóa là khuyến nghị trong lời giao việc và đã cài
   đặt như vậy. Nếu nghiệp vụ thật muốn giữ dạy thay, cần một lựa chọn thứ ba trong hộp thoại sửa
   khóa ("Giữ lịch, giữ cả phân công riêng của từng buổi") — chưa làm.
2. Nút "Xuất lịch dạy" ở màn hình Nhân sự xuất **toàn bộ** lịch của giảng viên. Nếu cần khoảng ngày
   tùy chọn ngay tại đó thì phải thêm bộ chọn ngày; hiện `/reports` đã có chức năng này.
3. `evaluateCourseLifecycle` chạy khi hydrate và khi focus. Một tab để mở qua nửa đêm mà không mất
   focus sẽ không tự cập nhật cho tới lần focus kế tiếp — có cần hẹn giờ theo mốc nửa đêm không?

Status: DONE
Summary: Sửa lỗi lan giảng viên/phòng ở chế độ "giữ lịch", đưa I6 xuống domain, nối vòng đời tự động
vào provider, gắn ExportButton ở hai màn hình, và thêm 33 test (5 cửa ngõ ghi + I1–I8); bốn cổng chất
lượng đều sạch với 144/144 test xanh.
Concerns/Blockers: Không có blocker. Ba câu hỏi mở ở trên là quyết định sản phẩm, không chặn bàn giao.
