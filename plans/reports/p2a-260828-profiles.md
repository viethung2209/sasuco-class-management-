# P2-A — Hồ sơ: Nhân sự, Phòng học, Học viên

Ngày: 2026-08-28 · Trạng thái: hoàn tất

## Tệp tạo mới

| Tệp | Nội dung |
|---|---|
| `lib/store/selectors/staff.ts` | `selectStaff`, `selectActiveTeachers`, `selectStaffById` |
| `lib/store/selectors/rooms.ts` | `selectRooms`, `selectActiveRooms`, `selectRoomById` |
| `lib/store/selectors/students.ts` | `selectStudents`, `selectActiveStudents`, `selectStudentById` |
| `components/staff/staff-view.tsx` | Danh sách Nhân sự |
| `components/staff/staff-form-dialog.tsx` | Dialog thêm/sửa Nhân sự |
| `components/rooms/rooms-view.tsx` | Danh sách Phòng học |
| `components/rooms/room-form-dialog.tsx` | Dialog thêm/sửa Phòng học |
| `app/staff/page.tsx` | Server Component mỏng |
| `app/rooms/page.tsx` | Server Component mỏng |

## Tệp viết lại

- `components/students/students-view.tsx` — khuôn mới: cột `Mã`, `Trạng thái`, tìm kiếm bỏ dấu,
  lọc trạng thái, phân trang 20/trang, sắp xếp. Bỏ import `@/lib/store/selectors` (đã xóa),
  nay dùng `@/lib/store/selectors/students`.
- `components/students/student-form-dialog.tsx` — thêm `code`, `status`, khối lỗi cấp biểu mẫu.
- `lib/store/staff-slice.ts`, `rooms-slice.ts`, `students-slice.ts` — giữ nguyên chữ ký,
  thân gọi `checkUniqueCode` trước khi thêm/sửa và `canDelete*` trước khi xóa.
- `app/students/page.tsx` — giữ nguyên hình dạng, đã đúng khuôn.

## Chữ ký selectors đã export

```ts
// lib/store/selectors/staff.ts
export const selectStaff: (state: AppStore) => Staff[];
export const selectActiveTeachers: (state: AppStore) => Staff[];   // role="teacher" && status="active"
export const selectStaffById: (id: string) => (state: AppStore) => Staff | undefined;

// lib/store/selectors/rooms.ts
export const selectRooms: (state: AppStore) => Room[];
export const selectActiveRooms: (state: AppStore) => Room[];       // status="active"
export const selectRoomById: (id: string) => (state: AppStore) => Room | undefined;

// lib/store/selectors/students.ts
export const selectStudents: (state: AppStore) => Student[];
export const selectActiveStudents: (state: AppStore) => Student[]; // status="active"
export const selectStudentById: (id: string) => (state: AppStore) => Student | undefined;
```

`selectActive*` được nhớ đệm bằng `WeakMap` khóa theo mảng nguồn nên trả về **cùng một tham chiếu**
khi dữ liệu không đổi — nhánh khác gọi thẳng `useAppStore(selectActiveTeachers)` là an toàn,
không cần `useShallow`.

## Hành vi đã cài

- Ba màn hình dùng chung khuôn `ListPageShell` + `SearchInput` + `DataTablePagination`.
- Thứ tự trạng thái: chưa hydrate → `TableSkeleton`; rỗng thật → `EmptyState` kèm nút tạo mới;
  lọc không khớp → `Không tìm thấy kết quả cho "..."` kèm nút xóa bộ lọc; có kết quả → bảng.
- Tìm kiếm qua `useSearch` (`normalizeVi` + `matchesQuery`), lọc theo từng phím gõ.
  `nguyen` khớp `Nguyễn`, `da nang` khớp `Đà Nẵng`.
- Đổi từ khóa hoặc bộ lọc → `usePagination` nhận `resetKey` nên quay về trang 1.
- Bộ lọc trạng thái ở cả ba màn hình; Nhân sự có thêm bộ lọc vai trò.
- Xóa: view gọi `canDeleteStaff`/`canDeleteRoom`/`canDeleteStudent` **trước**;
  `!ok` → `ConstraintErrorDialog` liệt kê từng ràng buộc, không xóa gì;
  `ok` → `ConfirmDialog` rồi mới gọi slice (slice kiểm tra lại lần nữa).
- Form: `!ok` → hiện `issues` trong khối `Alert` đầu form, dialog vẫn mở; `ok` → toast + đóng.
- `specialties` nhập chuỗi phân tách dấu phẩy, lưu `string[]`.

## Sai lệch so với đặc tả và lý do

1. **Slice lấy snapshot bằng `selectSnapshot(get())` thay vì `selectSnapshot(useAppStore.getState())`.**
   `get()` do `StateCreator<AppStore, ...>` cung cấp, trả đúng cùng một state, nhưng tránh
   import vòng `staff-slice → app-store → staff-slice`. View vẫn dùng `useAppStore.getState()`
   vì nó nằm ngoài store.
2. **Form dialog không dùng `useEffect` để nạp lại dữ liệu khi mở.**
   Quy tắc lint `react-hooks/set-state-in-effect` chặn `setState` trong effect.
   Phần thân form tách thành component con nằm trong `DialogContent`; Radix hủy mount khi đóng
   nên mỗi lần mở là một lần mount mới, `defaultValues` đọc thẳng từ bản ghi — không cần effect.
3. **Không thêm nút xuất Excel** — theo đúng phạm vi, để pha P3 gắn.

## Cổng chất lượng

- `pnpm typecheck`: **không còn lỗi ở tệp của pha này**. Còn lại 2 lỗi trong
  `.next/dev/types/validator.ts` trỏ tới `app/classes/**` đã bị nhánh P2-B xóa — cache dev cũ,
  sẽ hết sau lần `next dev`/`next build` kế tiếp.
- `pnpm lint`: **sạch cho tệp của pha này**. Còn lại 1 lỗi + 1 cảnh báo trong
  `components/courses/session-form-dialog.tsx` và `components/courses/course-form-dialog.tsx`
  (nhánh P2-C) — cùng quy tắc `set-state-in-effect`, cách sửa xem mục "Sai lệch" §2.

## Câu hỏi chưa giải quyết

- Không có `selectHydrated` dùng chung sau khi `lib/store/selectors.ts` bị xóa; ba view đang đọc
  `useAppStore((state) => state.hydrated)`. Nếu nhánh khác muốn một selector chung thì cần chọn
  chủ sở hữu tệp cho nó.
- `checkAssignable` chưa được gọi khi **sửa** hồ sơ sang `suspended` trong lúc hồ sơ đang được
  phân công. Theo business-rules §1 thì buổi đã xếp vẫn giữ nguyên và chỉ bị nêu trong cảnh báo
  tổng quan, nên pha này cố ý không chặn. P3 xác nhận lại nếu hiểu khác.

Status: DONE
Summary: Ba màn hình hồ sơ Nhân sự / Phòng học / Học viên đã đủ CRUD, tìm kiếm bỏ dấu, lọc trạng thái, phân trang 20/trang và sắp xếp; ba slice nay gọi `checkUniqueCode` và `canDelete*`, ba tệp selectors đã export đúng hợp đồng liên nhánh.
Concerns/Blockers: `pnpm lint` và `pnpm typecheck` toàn dự án vẫn đỏ vì `components/courses/**` (P2-C) và cache `.next/dev/types` trỏ tới `app/classes/**` đã xóa (P2-B) — ngoài phạm vi sở hữu của pha này.
