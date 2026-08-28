# P1-A — Sinh lịch & phát hiện xung đột

Ngày: 2026-08-28 · Pha: P1-A · Kế hoạch: `plans/260828-1017-parallel-feature-delivery`

## Tệp đã sửa / tạo

| Tệp | Việc |
|---|---|
| `lib/domain/schedule.ts` | Cài đặt thật `generateSessions` (thay stub) |
| `lib/domain/conflict.ts` | Cài đặt thật 4 hàm xuất (thay stub) |
| `lib/domain/schedule.test.ts` | Tạo mới — 6 test |
| `lib/domain/conflict.test.ts` | Tạo mới — 18 test |

Không đụng tệp nào khác. Chữ ký các hàm xuất giữ nguyên như hợp đồng P0-A.

## Kết quả kiểm thử

- `pnpm test` → **35/35 xanh** (3 tệp). Riêng `lib/domain` → **24/24 xanh**.
- `pnpm exec eslint` trên 4 tệp sở hữu → **sạch**.
- `pnpm exec tsc --noEmit` → **không có lỗi nào ở `lib/domain/schedule*` hay `lib/domain/conflict*`**
  (lỗi còn lại thuộc `components/**` do nhánh P2 đang dọn, không chạm vào).

## Ca đã phủ

`schedule.test.ts`
- 1 slot/tuần, `sessionCount = 5` → 5 buổi cách nhau đúng 7 ngày, mang `roomId`/`teacherId` của khóa, `status = "scheduled"`.
- 2 slot/tuần (thứ 4 + thứ 7) → xen kẽ đúng thứ tự, đúng số buổi.
- 2 slot cùng một ngày → sắp theo `startTime` (bổ sung ngoài danh sách bắt buộc, phủ điều 3 của §4).
- `startDate` rơi đúng ngày có slot → tính buổi đầu tiên.
- `sessionCount = 100_000` → dừng ở mốc 730 ngày (~104 buổi), không treo.
- Đầu vào không dùng được (`sessionCount = 0`, `weeklyPattern` rỗng, `startDate` rỗng) → trả mảng rỗng.

`conflict.test.ts`
- Biên: `10:00–11:00` vs `11:00–12:00` → không xung đột; vs `10:59–11:30` → có (`teacher` + `room`), kèm `sessionId`.
- Khác ngày, cùng giảng viên → không xung đột.
- Buổi `cancelled` bị loại ở **cả hai phía** (bên snapshot và bên candidate).
- `excludeSessionIds` loại đúng bản ghi đang sửa; `excludeCourseIds` loại cả khóa đang sinh lại.
- Xung đột nội bộ giữa các candidate (`sessionId` là `undefined`); candidate không giao nhau thì im lặng.
- Trùng lịch học viên qua 2 khóa; đăng ký `cancelled` không tính.
- 3 assert khớp **nguyên văn** chuỗi mẫu §3.4 cho `teacher`/`room`/`student`.
- `detectStudentScheduleConflicts`: bắt buổi giao nhau ở khóa `active` khác, bỏ buổi đã diễn ra, rỗng khi không có khóa khác.
- `formatConflictLines` với 7 xung đột → 5 dòng + `và 2 xung đột khác.`; với 5 thì không có dòng tổng.
- `conflictsToResult`: rỗng → `{ ok: true }`; có → `Issue { code: "conflict" }` mỗi dòng.

## Quyết định cài đặt

- Dùng lại `formatDateLong`, `formatTimeRange` và `weekdayOf` từ `lib/datetime.ts` (P0-B đã có), không tự định dạng cục bộ.
- Nhãn hiển thị: giảng viên/học viên = `fullName`, phòng = `code` (`P.201` trong mẫu §3.4 là mã phòng), khóa = `code — name`.
  Thiếu bản ghi tra cứu thì rơi về nhãn "chưa xác định" thay vì in id trần.
- Trường `Conflict` mô tả **buổi đối phương** (buổi đã có hoặc candidate còn lại), khớp với ngữ nghĩa "đã dạy / đã được sử dụng" trong mẫu thông báo. `sessionId` chỉ có khi đối phương là bản ghi đã lưu.
- Xung đột **học viên** chỉ xét khi hai buổi thuộc **hai khóa khác nhau** (đúng §3.2). Hai buổi giao nhau trong cùng một khóa đã bị bắt bằng xung đột giảng viên + phòng, nên không sinh thêm dòng nhiễu cho từng học viên.
- `MAX_SCAN_DAYS = 730` quét theo ngày kể từ `startDate`; kết quả luôn được sắp lại theo `(date, startTime)`.

## Sai lệch so với đặc tả

Không có sai lệch về hành vi. Ba điểm đặc tả không nói rõ, đã chọn như trên và ghi rõ trong mã: nhãn phòng dùng `code`, `Conflict` mô tả buổi đối phương, và xung đột học viên chỉ tính liên khóa.

Status: DONE
Summary: `generateSessions` và toàn bộ `conflict.ts` đã cài đặt thật theo business-rules §3–§4; 24 test domain xanh, lint và typecheck sạch trên 4 tệp sở hữu.
Concerns/Blockers: `pnpm typecheck` toàn dự án vẫn đỏ do scaffold cũ trong `components/**` — thuộc nhánh P2, không chạm.
