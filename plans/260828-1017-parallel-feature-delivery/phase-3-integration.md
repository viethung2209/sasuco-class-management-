# P3 — Tích hợp cửa ngõ ghi & cổng chất lượng

**Phụ thuộc:** toàn bộ P1 và P2. **Chạy đơn luồng, một chủ sở hữu duy nhất, không song song.**

Đây là pha thu hồi mọi `// TODO(P3)` mà các nhánh để lại và chứng minh hệ thống thật sự đúng luật.

## 1. Nối domain vào 5 cửa ngõ (business-rules §3.3)

Rà từng cửa ngõ, xác nhận gọi đúng hàm thật (không còn stub):

| # | Cửa ngõ | Nơi |
|---|---|---|
| 1 | Sinh lịch khi tạo khóa | `courses-slice.addCourse` |
| 2 | Thêm / sửa / dời buổi | `sessions-slice.addSession`, `updateSession` |
| 3 | Đổi giảng viên hoặc phòng của khóa | `courses-slice.updateCourse` — kiểm lại **toàn bộ buổi chưa diễn ra** |
| 4 | Đăng ký học viên | `enrollments-slice.enroll` |
| 5 | `draft` → `open` | `courses-slice.changeCourseStatus` |

Với mỗi cửa ngõ, kiểm tay: gây xung đột → thao tác bị chặn, dialog nêu đủ thông tin,
`localStorage`/IndexedDB **không** đổi.

## 2. Vòng đời tự động

- Gọi `evaluateCourseLifecycle` + `applyLifecycleChanges` ngay sau khi hydrate xong trong `StoreHydrationProvider`.
- Gọi lại khi cửa sổ `focus` (`window.addEventListener("focus", ...)`, gỡ khi unmount).
- Mỗi thay đổi sinh một toast; nhiều thay đổi → một toast tổng `N khóa học vừa được cập nhật trạng thái.`
- Xác nhận idempotent: focus liên tục không sinh toast lặp.

## 3. Bật lại test bị hoãn

Các `it.todo` mà P1-B để lại vì phụ thuộc `conflict.ts` → cài đặt thật và chạy.
Thêm test tích hợp thuần cho slice nếu khả thi (gọi action trên store tạo mới, không cần DOM).

## 4. Rà bất biến domain-model §6

Viết một script/test kiểm tra I1–I8 trên dữ liệu mẫu, đặt tại `lib/domain/invariants.test.ts`.
Bất kỳ bất biến nào không kiểm được tự động thì ghi rõ cách kiểm tay vào báo cáo.

## 5. Hợp nhất liên nhánh

- Xác nhận `ExportButton` đã được gắn ở chi tiết khóa và nhân sự.
- Xác nhận `selectActiveTeachers` / `selectActiveRooms` / `selectActiveStudents` được P2-B dùng đúng.
- Gỡ mọi `// TODO(P0/P1/P2)` còn sót; không để lại stub trả `OK` giả.
- Xóa hoàn toàn `classes-slice.ts`, `class-schema.ts`, `app/classes`, `components/classes`.

## 6. Cổng chất lượng

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Bốn lệnh phải sạch. Lỗi nào cũng sửa tận gốc, không nới lỏng test, không `eslint-disable` để qua cửa.

## Nghiệm thu

- Không còn stub hay TODO của các pha trước.
- Bốn lệnh cổng chất lượng sạch.
- Năm cửa ngõ đã kiểm tay, mỗi cửa ngõ có một ghi chép ngắn trong báo cáo.

## Rủi ro

Đây là chỗ mọi giả định lệch nhau giữa các nhánh lộ ra. Dành đủ thời gian; nếu một nhánh giao thiếu,
sửa tại chỗ trong P3 thay vì trả về nhánh cũ.
