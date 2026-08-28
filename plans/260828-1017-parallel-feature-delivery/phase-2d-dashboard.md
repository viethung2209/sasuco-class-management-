# P2-D — Màn hình tổng quan

**Phụ thuộc:** P0-A, P0-B. **Song song với:** mọi P1/P2. **Nghiệm thu CN5.**

Chỉ đọc. Toàn bộ logic sinh cảnh báo nằm ở `lib/domain/alerts.ts` (P1-B) — pha này **không** tự tính lại luật.

## Tệp sở hữu

`app/page.tsx` · `components/dashboard/**` · `lib/store/selectors/dashboard.ts`

## 1. Selectors dẫn xuất

`lib/store/selectors/dashboard.ts` — dùng `selectSnapshot` của P0-A:

```ts
export const selectDashboardCounts = (s: AppStore) => ({
  students: ..., courses: ..., openCourses: ..., runningCourses: ...,
  teachers: ..., rooms: ...,
});
export const selectUpcomingSessions = (days: number) => (s: AppStore) => Session[];  // sắp theo (date, startTime)
export const selectFillRate = (courseId: string) => (s: AppStore) => number;         // active / maxStudents
```

## 2. Thành phần

| Tệp | Nội dung |
|---|---|
| `dashboard-stats.tsx` | Thẻ chỉ số: học viên, khóa đang tuyển sinh, khóa đang diễn ra, buổi học tuần này |
| `alert-panel.tsx` | Gọi `buildAlerts`, nhóm theo `danger` / `warning` / `info`, mỗi dòng là link tới `alert.href` |
| `upcoming-sessions.tsx` | Bảng buổi học 7 ngày tới: Ngày · Giờ · Khóa · Giảng viên · Phòng |
| `course-fill-rates.tsx` | Tỷ lệ lấp đầy các khóa `open`, thanh tiến độ, tô cảnh báo khi < `minStudents` |

Trước `hydrated === true`: skeleton toàn trang, không hiện "chưa có dữ liệu".

## 3. Thứ tự và nhãn

Cảnh báo hiển thị `danger` trước, mỗi mức có màu và biểu tượng riêng theo
[design-guidelines.md](../../docs/design-guidelines.md). Nhãn tiếng Việt theo bảng business-rules §6.

Khối cảnh báo rỗng → dòng trung tính `Không có cảnh báo nào.` (không dùng `empty-state` lớn).

## 4. Chờ P1-B

Nếu `buildAlerts` còn là stub trả `[]`, dựng UI với dữ liệu giả **cục bộ trong Storybook-style preview hoặc test thủ công**,
không hardcode vào thành phần. P3 xác nhận lại sau khi P1-B xong.

## Nghiệm thu

- 4 thẻ chỉ số đúng số liệu.
- Mỗi loại cảnh báo ở business-rules §6 hiển thị được và có liên kết dẫn tới nơi xử lý.
- Bảng 7 ngày tới đúng thứ tự thời gian, hiển thị nhãn thứ tiếng Việt.
- `pnpm typecheck`, `pnpm lint` sạch.

## Rủi ro

Cám dỗ tính lại điều kiện cảnh báo ngay trong component → vi phạm quy tắc 1 của `AGENTS.md`. Chỉ gọi `buildAlerts`.
