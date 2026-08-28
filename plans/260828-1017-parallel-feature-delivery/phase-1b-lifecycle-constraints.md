# P1-B — Vòng đời, ràng buộc, đăng ký, cảnh báo

**Phụ thuộc:** P0-A. **Song song với:** P1-A, mọi P2. **Nghiệm thu CN1 (phần ràng buộc), CN4, CN5 (phần dữ liệu).**

Hàm thuần. Được phép import kiểu và `conflict.ts` của P1-A **chỉ qua chữ ký đã đóng băng** —
nếu P1-A chưa xong, stub vẫn trả `[]` nên viết và chạy test độc lập vẫn được (test tự dựng snapshot,
các ca cần xung đột đánh dấu `it.todo` rồi bật ở P3).

## Tệp sở hữu

`lib/domain/constraints.ts` · `lifecycle.ts` · `enrollment.ts` · `alerts.ts` + 4 tệp `.test.ts` tương ứng

## 1. `constraints.ts` — business-rules §1, §2

`canDelete*`: trả `fail` với **thông báo đúng nguyên văn mẫu ở §2**, gồm số lượng và mã/tên bản ghi vướng.

| Hàm | Chặn khi |
|---|---|
| `canDeleteStaff` | Là `teacherId` của khóa chưa kết thúc, hoặc của buổi `scheduled` |
| `canDeleteRoom` | Gán cho khóa chưa kết thúc hoặc buổi `scheduled` |
| `canDeleteStudent` | Có `Enrollment` `active` ở khóa chưa kết thúc |
| `canDeleteCourse` | `status === "running"`; hoặc `open` và có đăng ký `active` |
| `canDeleteSession` | Buổi ngày < hôm nay của khóa `running` |

"Chưa kết thúc" = `status ∉ { completed, cancelled }`.

`checkAssignable` — chặn dùng `Staff`/`Room`/`Student` có `status === "suspended"`, kèm thông báo §1.
Riêng `teacherId` còn phải có `role === "teacher"`.

`checkUniqueCode` — trùng `code` (so sánh không phân biệt hoa thường) trong cùng thực thể, bỏ qua `selfId`.
Thông báo: `Mã "KH-01" đã được sử dụng.`

## 2. `lifecycle.ts` — business-rules §5.1, §5.2

`COURSE_TRANSITIONS` đúng sơ đồ domain-model §5. `completed`/`cancelled` → `[]`.

`validateTransition`:

- Chuyển không có trong bảng → `Không thể chuyển khóa học từ "X" sang "Y".` (nhãn tiếng Việt).
- `draft → open`: cần ≥ 1 buổi `scheduled`; giảng viên và phòng `active`; `detectConflicts` rỗng (cửa ngõ 5).
- `open → running`: đã tới/qua ngày buổi đầu **và** đăng ký `active` ≥ `minStudents`.
- `* → cancelled`: bắt buộc `reason` không rỗng.
- `running → completed`: đã qua ngày buổi `scheduled` cuối.

`evaluateCourseLifecycle(s, now)` — thuần, không side effect, trả danh sách chuyển:

- `open` + đã tới ngày buổi đầu + đủ sĩ số → `running`.
- `open` + đã tới ngày buổi đầu + thiếu sĩ số → `cancelled` kèm
  `cancelReason = 'Tự động hủy ngày 02/09/2026: chỉ có 3/8 học viên đăng ký, không đạt sĩ số tối thiểu.'`
- `running` + qua buổi cuối → `completed`.

Hàm phải **idempotent**: gọi hai lần trên state đã áp dụng → trả `[]`.

## 3. `enrollment.ts` — business-rules §5.3

`validateEnrollment` kiểm theo đúng thứ tự, dừng ở lỗi đầu, thông báo nguyên mẫu:

1. Khóa tồn tại và `status === "open"`.
2. Học viên tồn tại, `status === "active"`.
3. Chưa có đăng ký `active` cho cặp này.
4. Đăng ký `active` < `maxStudents`.
5. `detectStudentScheduleConflicts` rỗng.

`validateUnenrollment` — cho phép khi khóa chưa `completed`.

## 4. `alerts.ts` — business-rules §6

`buildAlerts(s, now)` sinh đủ 5 loại theo bảng, mỗi `Alert` có `href` dẫn tới nơi xử lý
(`/courses/{id}`, `/staff`, `/rooms`). Sắp xếp `danger` → `warning` → `info`. `id` ổn định (không random).

## 5. Kiểm thử bắt buộc

- `constraints.test.ts` — mỗi `canDelete*` có ca chặn và ca cho phép; kiểm nội dung thông báo có tên/mã.
- `lifecycle.test.ts` — mọi chuyển hợp lệ; ít nhất 3 chuyển bị chặn; tự động hủy thiếu sĩ số sinh đúng `cancelReason`; idempotent.
- `enrollment.test.ts` — đủ 5 lý do từ chối, mỗi lý do một ca.
- `alerts.test.ts` — mỗi loại cảnh báo một ca; ca biên 7 ngày và 90% sĩ số.

## Nghiệm thu

- `pnpm test` xanh. Không import React/store/component.
- Thông báo khớp mẫu tài liệu (assert chuỗi).

## Rủi ro

`evaluateCourseLifecycle` không idempotent sẽ gây vòng lặp toast mỗi lần focus cửa sổ → test idempotent là bắt buộc.
