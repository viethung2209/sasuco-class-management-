# P1-A — Sinh lịch & phát hiện xung đột

**Phụ thuộc:** P0-A. **Song song với:** P1-B, mọi P2. **Nghiệm thu CN3.**

Chỉ hàm thuần. Không import React, không import store, không import `components/`.

## Tệp sở hữu

`lib/domain/schedule.ts` · `lib/domain/conflict.ts` · `lib/domain/schedule.test.ts` · `lib/domain/conflict.test.ts`

## 1. `schedule.ts` — business-rules §4

`generateSessions(course)`:

1. Duyệt ngày từ `course.startDate`.
2. Ngày khớp một `WeeklySlot` → tạo `SessionDraft` với khung giờ của slot; `roomId`, `teacherId` lấy từ khóa; `status = "scheduled"`.
3. Nhiều slot cùng một ngày → sinh nhiều buổi, thứ tự theo `startTime`.
4. Dừng khi đủ `sessionCount`; **quét tối đa 730 ngày** rồi dừng vô điều kiện.
5. Kết quả sắp xếp theo `(date, startTime)`.

Không kiểm tra xung đột ở đây — người gọi làm.

## 2. `conflict.ts` — business-rules §3

Giao giờ nửa mở: `a.startTime < b.endTime && b.startTime < a.endTime`, cùng `date`.
So sánh chuỗi `"HH:mm"` là đủ (đệm số 0). Buổi `status === "cancelled"` bị loại khỏi cả hai phía.

`detectConflicts({ snapshot, candidates, excludeSessionIds, excludeCourseIds })`:

- Đối chiếu `candidates` với `snapshot.sessions` sau khi loại `excludeSessionIds` và buổi thuộc `excludeCourseIds`.
- **Và** đối chiếu các `candidates` với nhau (xung đột nội bộ một khóa khi sinh lịch).
- Ba loại: trùng `teacherId`, trùng `roomId`, trùng lịch học viên (qua `enrollments` `active` của hai khóa).
- `message` dựng đúng mẫu business-rules §3.4: **ai — ở đâu — lúc nào**, tên người/phòng/khóa tra từ snapshot, ngày dạng `Thứ 4 ngày 02/09/2026`, giờ `18:00–19:30`.

`detectStudentScheduleConflicts` — cửa ngõ 4 (đăng ký): lấy buổi `scheduled` chưa diễn ra của `courseId`,
đối chiếu với buổi của mọi khóa mà học viên đang `active`.

`formatConflictLines` — 5 dòng đầu, thừa thì thêm `và N xung đột khác.`
`conflictsToResult` — rỗng → `OK`; ngược lại `fail` với mỗi dòng một `Issue { code: "conflict" }`.

## 3. Kiểm thử bắt buộc

`schedule.test.ts`

- Một slot/tuần, `sessionCount = 5` → 5 buổi cách nhau 7 ngày.
- Hai slot/tuần → xen kẽ đúng thứ, đúng số buổi.
- `startDate` rơi đúng ngày có slot → tính buổi đầu tiên.
- `sessionCount` lớn bất thường → chặn ở 730 ngày, không treo.

`conflict.test.ts`

- Giao ở hai biên: `10:00–11:00` vs `11:00–12:00` **không** xung đột; vs `10:59–11:30` **có**.
- Khác ngày, cùng giảng viên → không xung đột.
- Buổi `cancelled` → bị loại.
- `excludeSessionIds` loại đúng chính bản ghi đang sửa.
- Xung đột nội bộ giữa các `candidates`.
- Trùng lịch học viên qua hai khóa.
- `formatConflictLines` với 7 xung đột → 5 dòng + `và 2 xung đột khác.`

## Nghiệm thu

- `pnpm test` xanh, phủ đủ các ca trên.
- Không có import React/store/component trong hai tệp.
- Chuỗi `message` khớp mẫu §3.4 (kiểm bằng assert chuỗi trong test).

## Rủi ro

Sai lệch "giao giờ" ở biên là lỗi kinh điển → hai ca biên là bắt buộc, không được bỏ.
