# Hiện trạng mã nguồn

Chụp lại ngày 28/08/2026, sau khi hoàn tất kế hoạch song song
`plans/260828-1017-parallel-feature-delivery/`. Cập nhật lại khi kết thúc mỗi giai đoạn trong
[project-roadmap.md](./project-roadmap.md).

## 1. Bản đồ mã nguồn

Ứng dụng client-only, đủ sáu nhóm chức năng CN1–CN6. Bốn tầng theo
[system-architecture.md](./system-architecture.md), chiều phụ thuộc một chiều
**Giao diện → Trạng thái → Nghiệp vụ**.

| Tầng | Tệp | Vai trò |
|---|---|---|
| Vỏ ứng dụng | `app/layout.tsx`, `components/layout/*` | `lang="vi"`, font subset `vietnamese`, điều hướng 7 mục, Toaster |
| Tuyến | `app/page.tsx`, `app/courses`, `app/courses/[courseId]`, `app/students`, `app/staff`, `app/rooms`, `app/reports`, `app/settings` | Server Component mỏng, không đọc `window` hay IndexedDB |
| Nghiệp vụ | `lib/domain/conflict.ts`, `lifecycle.ts`, `constraints.ts`, `enrollment.ts`, `schedule.ts`, `alerts.ts`, `snapshot.ts`, `result.ts` | Hàm thuần, không import React hay store |
| Trạng thái | `lib/store/app-store.ts` + 6 slice + `lib/store/selectors/*` | Zustand + `persist` vào IndexedDB, `skipHydration`, đọc qua selector |
| Hạ tầng | `lib/datetime.ts`, `lib/search.ts`, `lib/constants.ts`, `lib/store/idb-storage.ts`, `lib/export/*`, `lib/seed.ts` | Định dạng vi-VN, chuẩn hóa bỏ dấu, adapter IndexedDB, dựng workbook, dữ liệu mẫu |
| Dùng chung | `components/shared/*`, `lib/hooks/*` | Khung danh sách, phân trang, tìm kiếm, huy hiệu trạng thái, skeleton, dialog xác nhận / lỗi ràng buộc, `useNow` |
| shadcn/ui | `components/ui/*` | 19 tệp, không sửa tay |

Quy mô: ~13.400 dòng TS/TSX ngoài `node_modules` và `components/ui/`.
Kiểm thử: 10 tệp `*.test.ts`, 168 test.

## 2. Trạng thái theo tiêu chí nghiệm thu

| Nhóm | Trạng thái | Nơi cài đặt chính |
|---|---|---|
| CN1 — Hồ sơ | Xong | `lib/store/{staff,rooms,students}-slice.ts`, `lib/domain/constraints.ts`, `components/{staff,rooms,students}/*` |
| CN2 — Khóa & buổi học | Xong | `lib/domain/schedule.ts`, `lib/store/{courses,sessions}-slice.ts`, `components/courses/*` |
| CN3 — Xung đột lịch | Xong, phủ đủ 5 cửa ngõ §3.3 | `lib/domain/conflict.ts` + `lib/store/gateways.test.ts` |
| CN4 — Vòng đời & đăng ký | Xong, tự động chạy sau hydrate và khi focus | `lib/domain/lifecycle.ts`, `enrollment.ts`, `components/providers/store-hydration-provider.tsx` |
| CN5 — Tổng quan | Xong, 5 loại cảnh báo theo §6 | `lib/domain/alerts.ts`, `lib/store/selectors/dashboard.ts`, `components/dashboard/*` |
| CN6 — Xuất file | Xong, nạp động `xlsx` | `lib/export/*`, `components/reports/*` |
| C1 Lưu trữ / C2 Tìm kiếm / C3 Phân trang / C4 Tiếng Việt / C5 Client-only | Đạt | `idb-storage.ts`, `search.ts`, `PAGE_SIZE`, quy ước §3 code-standards, không có `app/api` hay `route.ts` |

Dữ liệu mẫu ở `lib/seed.ts` đi qua đúng các action của store, nên bộ kiểm thử `lib/seed.test.ts`
đồng thời là bằng chứng luật nghiệp vụ chấp nhận bộ dữ liệu đó.

## 3. Nợ kỹ thuật

| # | Vấn đề gốc | Tình trạng |
|---|---|---|
| N1 | `removeStudent` / `removeClass` xóa lan truyền các đăng ký | **Đã trả** — `lib/domain/constraints.ts` chặn kèm thông báo; xóa khóa học là xóa tổng thể có xác nhận |
| N2 | Tìm kiếm phân biệt dấu | **Đã trả** — `lib/search.ts` + `lib/hooks/use-search.ts`, có test |
| N3 | Không có phân trang | **Đã trả** — `PAGE_SIZE = 20` và `use-pagination.ts` ở mọi danh sách dài |
| N4 | Lịch nằm trực tiếp trên lớp học | **Đã trả** — thực thể `Session` riêng, sửa/dời/hủy từng buổi |
| N5 | `enroll()` không biết trạng thái khóa và học viên | **Đã trả** — `lib/domain/enrollment.ts` kiểm đủ 5 lý do từ chối §5.3 |
| N6 | Chưa có kiểm thử cho luật nghiệp vụ | **Đã trả** — 168 test, gồm bất biến I1–I8 và 6 nhóm cửa ngõ ghi |

Việc đổi tên `ClassRecord` → `Course` đã hoàn tất; không còn định danh `class*` trong mã sản phẩm
ngoài một bình luận lịch sử ở `lib/store/app-store.ts` giải thích nhánh `migrate` cho dữ liệu v1.

## 4. Điểm cần biết khi bảo trì

- **Giới hạn thư viện xuất file.** Bản cộng đồng `xlsx` không in đậm và không cố định dòng tiêu đề
  khi ghi `.xlsx` — xem ghi chú ở [design-guidelines.md](./design-guidelines.md) §8.
- **Vòng đời tự động** chỉ chạy sau hydrate và khi cửa sổ được focus. Tab mở qua nửa đêm mà không
  mất focus sẽ cập nhật ở lần focus kế tiếp. Đồng hồ của màn hình Tổng quan (`lib/hooks/use-now.ts`)
  dùng chung sự kiện đó.
- **`updateCourse(..., "keep")`** cố ý ghi đè phân công dạy thay ở các buổi chưa diễn ra khi người
  dùng đổi giảng viên/phòng ở cấp khóa. Chưa có lựa chọn "giữ cả phân công riêng từng buổi".
- **Xóa toàn bộ dữ liệu và nạp dữ liệu mẫu** nằm ở tuyến `/settings`, đều có hộp xác nhận.
