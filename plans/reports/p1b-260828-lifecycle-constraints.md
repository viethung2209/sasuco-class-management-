# P1-B — Vòng đời, ràng buộc, đăng ký, cảnh báo

## Tệp đã sửa / tạo

| Tệp | Ghi chú |
|---|---|
| `lib/domain/constraints.ts` | Cài đặt thật 5 `canDelete*`, `checkAssignable`, `checkUniqueCode` + helper dùng chung (`isCourseUnfinished`, `countActiveEnrollments`, `courseLabel`, `toDateKey`, `toConflictIssues`) |
| `lib/domain/lifecycle.ts` | `validateTransition`, `evaluateCourseLifecycle` |
| `lib/domain/enrollment.ts` | `validateEnrollment` (5 bước), `validateUnenrollment` |
| `lib/domain/alerts.ts` | `buildAlerts` — 5 loại cảnh báo, id ổn định, sắp theo mức |
| `lib/domain/constraints.test.ts` | mới, 23 test |
| `lib/domain/lifecycle.test.ts` | mới, 27 test |
| `lib/domain/enrollment.test.ts` | mới, 15 test |
| `lib/domain/alerts.test.ts` | mới, 13 test |

Tổng 78 test của P1-B. `pnpm test` toàn dự án: **7 tệp / 111 test xanh**, 0 `it.todo`.

## Ca đã phủ

- **constraints**: mỗi `canDelete*` có ≥1 ca chặn (assert nguyên văn mẫu §2, gồm số lượng và mã/tên bản ghi vướng) và ≥1 ca cho phép; giảng viên dạy thay chỉ xuất hiện ở buổi học; buổi/khóa đã kết thúc không chặn. `checkAssignable`: giảng viên tạm ngừng, `role` không phải `teacher`, phòng tạm ngừng, học viên tạm ngừng, gộp nhiều lỗi, ca hợp lệ. `checkUniqueCode`: trùng không phân biệt hoa thường, bỏ qua `selfId`, mã tự do, tách theo thực thể.
- **lifecycle**: 6 chuyển hợp lệ theo domain-model §5 (`draft→open`, `open→running`, `running→completed`, `draft|open|running→cancelled`); 4 chuyển bị chặn với `Không thể chuyển khóa học từ "X" sang "Y".`; thiếu buổi học, giảng viên/phòng tạm ngừng, **xung đột lịch (chạy thật với `detectConflicts` của P1-A)**, chưa tới ngày khai giảng, thiếu sĩ số, còn buổi chưa diễn ra, thiếu lý do hủy. `evaluateCourseLifecycle`: khai giảng tự động, hủy tự động đúng `cancelReason` mẫu §5.2, hoàn thành tự động, chưa tới hạn → `[]`, chuỗi `open → running → completed` trong một lượt, **2 ca idempotent** (đủ và thiếu sĩ số).
- **enrollment**: đủ 5 lý do từ chối (khóa không `open`, học viên tạm ngừng, đã đăng ký, đủ sĩ số tối đa, **trùng lịch cá nhân chạy thật**), ca chấp nhận, ca dừng ở lỗi đầu tiên, bản ghi không tồn tại; `validateUnenrollment` 4 ca.
- **alerts**: đủ 5 loại §6; **ca biên 7 ngày** (ngày thứ 7 có cảnh báo, ngày thứ 8 im lặng), **ca biên 90% sĩ số** (18/20 có, 17/20 không), ca biên 48 giờ, thứ tự `danger → warning → info`, id ổn định qua nhiều lần gọi.

## `it.todo` cần bật ở P3

Không còn. P1-A đã xong nên ca xung đột ở `lifecycle.test.ts` và `enrollment.test.ts` đã chạy thật và xanh.

## Sai lệch so với đặc tả và lý do

1. **Thông báo sai vai trò** — tài liệu §1 chỉ có mẫu cho hồ sơ tạm ngừng, không có mẫu cho nhân sự `role !== "teacher"`. Tự soạn theo cùng giọng văn: `Nhân sự "X" không phải giảng viên, không thể phân công giảng dạy.`
2. **Thông báo tiền điều kiện vòng đời** (chưa có buổi học, chưa tới ngày khai giảng, thiếu sĩ số khi khai giảng thủ công, còn buổi chưa diễn ra, thiếu lý do hủy) và **thông báo bản ghi không tồn tại** cũng không có mẫu trong tài liệu; tự soạn tiếng Việt có dấu, giữ đúng thuật ngữ ở `code-standards` §3.
3. **`canDeleteStaff` / `canDeleteRoom`** lọc thêm điều kiện "khóa chưa kết thúc" cho nhánh buổi `scheduled`, để câu chữ "khóa học chưa kết thúc" trong thông báo luôn đúng sự thật.
4. **`evaluateCourseLifecycle` sinh chuỗi nhiều bước cho một khóa** (`open → running → completed`) khi toàn bộ lịch đã ở quá khứ. Nếu chỉ trả bước đầu thì gọi lại trên state đã áp dụng vẫn còn thay đổi — tức không idempotent, đúng rủi ro nêu ở phase file.
5. **Helper dùng chung đặt ở `constraints.ts`** (`isCourseUnfinished`, `countActiveEnrollments`, `courseLabel`, `toDateKey`, `toConflictIssues`) vì phạm vi sở hữu không cho tạo tệp mới; ba mô-đun còn lại import lại thay vì lặp mã. `toConflictIssues` là lớp mỏng bọc `conflictsToResult` của P1-A và đang được `lib/store/{courses,sessions}-slice.ts` (nhánh P2) sử dụng — giữ nguyên chữ ký.
6. **Cảnh báo "Dùng hồ sơ tạm ngừng"** phát một dòng cho mỗi cặp (khóa, hồ sơ) thay vì mỗi buổi, tránh trùng lặp trên bảng tổng quan. `href` là `/staff` hoặc `/rooms` theo đúng yêu cầu.

## Cổng chất lượng

- `pnpm test`: 111/111 xanh.
- `pnpm exec eslint lib/domain`: sạch.
- `pnpm typecheck`: không còn lỗi nào ở `lib/domain/**` hay `lib/store/**`; lỗi duy nhất còn lại thuộc `components/students/students-view.tsx` (thiếu `lib/store/selectors`) — nhánh P2 đang dọn.

Status: DONE
Summary: Bốn mô-đun miền của P1-B đã cài đặt thật theo business-rules §1, §2, §5, §6 với thông báo tiếng Việt khớp mẫu tài liệu; 78 test mới xanh, không còn `it.todo`, tích hợp thật với `conflict.ts` của P1-A.
Concerns/Blockers: Các thông báo không có mẫu trong tài liệu là do tôi tự soạn (mục "Sai lệch" 1–2) — nếu muốn chuẩn hóa thì nên bổ sung vào `docs/business-rules.md`.
