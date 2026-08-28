# P2-A — Hồ sơ: Nhân sự, Phòng học, Học viên

**Phụ thuộc:** P0-A, P0-B. **Song song với:** P1-A/B, P2-B/C/D. **Nghiệm thu CN1, C2, C3.**

Ba thực thể cùng khuôn → làm Nhân sự trước cho đủ khuôn, rồi nhân bản cho Phòng học và Học viên.

## Tệp sở hữu

`app/staff/**` · `app/rooms/**` · `app/students/**` ·
`components/staff/**` · `components/rooms/**` · `components/students/**` ·
thân `lib/store/staff-slice.ts`, `rooms-slice.ts`, `students-slice.ts` ·
`lib/store/selectors/{staff,rooms,students}.ts`

**Không** sửa: `lib/types.ts`, `lib/schemas/**`, `lib/domain/**`, `app-store.ts`, `components/shared/**`.

## 1. Khuôn màn hình danh sách (áp cho cả ba)

Dùng `list-page-shell.tsx` của P0-B:

- Trang là Server Component mỏng; view là `"use client"`.
- Tìm kiếm bỏ dấu qua `matchesQuery` + `use-search`, lọc theo từng phím gõ, không cần Enter.
- Bộ lọc trạng thái: Tất cả / Hoạt động / Tạm ngừng. Nhân sự thêm lọc theo `role`.
- Sắp xếp cột bằng `use-table-sort`, phân trang 20/trang bằng `use-pagination`.
- `hydrated === false` → `table-skeleton`, **không** hiện trạng thái rỗng.
- Danh sách rỗng thật → `empty-state` kèm nút tạo mới.

Cột hiển thị theo [design-guidelines.md](../../docs/design-guidelines.md).

| Màn hình | Cột |
|---|---|
| Nhân sự | Mã · Họ tên · Vai trò · Chuyên môn · Điện thoại · Trạng thái · Thao tác |
| Phòng học | Mã · Tên phòng · Sức chứa · Vị trí · Trạng thái · Thao tác |
| Học viên | Mã · Họ tên · Ngày sinh · Điện thoại · Email · Trạng thái · Thao tác |

## 2. Form dialog

`react-hook-form` + `zodResolver` với schema của P0-A. Nhãn, placeholder, lỗi đều tiếng Việt có dấu.
`specialties` của Nhân sự: nhập chuỗi phân tách bằng dấu phẩy, lưu thành `string[]`.

Sau khi submit, đọc `DomainResult`:

- `ok` → toast thành công, đóng dialog.
- `!ok` → hiện `issues` trong khối lỗi của form (không chỉ toast), **giữ dialog mở**.

## 3. Slice

Cài đặt thân ba slice theo hợp đồng P0-A §4. Trong pha này gọi thẳng:

- `checkUniqueCode` trước khi thêm/sửa;
- `canDeleteStaff` / `canDeleteRoom` / `canDeleteStudent` trước khi xóa.

Nếu P1-B chưa xong, stub trả `OK` → luồng vẫn chạy, P3 xác nhận lại. **Không** tự cài lại logic ràng buộc trong slice.

Xóa: gọi `canDelete*`; `!ok` → mở `constraint-error-dialog` với danh sách thông báo, **không** xóa gì.
`ok` → `confirm-dialog` rồi mới xóa.

## 4. Selectors

`lib/store/selectors/staff.ts`:

```ts
export const selectStaff = (s: AppStore) => s.staff;
export const selectActiveTeachers = (s: AppStore) => ...;   // role="teacher" && status="active"
export const selectStaffById = (id: string) => (s: AppStore) => ...;
```

`selectActiveRooms`, `selectActiveStudents` tương tự — P2-B và P2-D dùng để đổ danh sách lựa chọn.
Đây là **hợp đồng liên nhánh**: tạo đúng ba tên trên ngay từ đầu.

## 5. Dọn dẹp

Viết lại `components/students/*` theo khuôn mới (thêm `code`, `status`, phân trang, tìm kiếm bỏ dấu) — trả nợ N1, N2, N3.

## Nghiệm thu

- Ba màn hình đủ CRUD, tìm kiếm bỏ dấu, lọc trạng thái, phân trang 20/trang, sắp xếp.
- Gõ `nguyen` khớp `Nguyễn`; gõ `da nang` khớp `Đà Nẵng`.
- Xóa hồ sơ có ràng buộc → hiện thông báo nêu rõ vướng ở đâu, dữ liệu không đổi.
- `pnpm typecheck`, `pnpm lint` sạch.

## Rủi ro

Ba màn hình dễ trôi thành ba khuôn khác nhau → hoàn thiện Nhân sự trước, rồi sao chép cấu trúc.
