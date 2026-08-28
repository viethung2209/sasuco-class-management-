# P2-D — Màn hình tổng quan

Chốt chuẩn: `docs/design-guidelines.md` §7 cao hơn bản tóm tắt trong `phase-2d-dashboard.md`. Bố cục đã chỉnh lại đúng §7.

## Tệp tạo/sửa

| Tệp | Trạng thái |
|---|---|
| `lib/store/selectors/dashboard.ts` | Tạo mới |
| `components/dashboard/stat-card.tsx` | Tạo mới — thẻ chỉ số dùng chung cho cả hai hàng |
| `components/dashboard/dashboard-stats.tsx` | Viết lại — hàng thẻ chính (§7.1) |
| `components/dashboard/alert-panel.tsx` | Tạo mới — khối cảnh báo (§7.2) |
| `components/dashboard/upcoming-sessions.tsx` | Tạo mới — lịch 7 ngày tới (§7.3) |
| `components/dashboard/course-fill-rates.tsx` | Tạo mới — tỷ lệ lấp đầy từng khóa `open` |
| `components/dashboard/secondary-stats.tsx` | Tạo mới — hàng thẻ phụ (§7.4) |
| `components/dashboard/dashboard-view.tsx` | Tạo mới — vỏ `"use client"`, cổng `hydrated`, skeleton toàn trang |
| `app/page.tsx` | Viết lại — Server Component mỏng |

Không đụng tệp nào ngoài phạm vi sở hữu.

## Bố cục cuối cùng (khớp §7)

1. **Hàng thẻ chính** — `Học viên hoạt động` (`status === "active"`) · `Khóa đang tuyển sinh` · `Khóa đang diễn ra` · `Tỷ lệ lấp đầy trung bình`.
2. **Khối cảnh báo** — nhóm `Nguy hiểm → Cảnh báo → Thông tin`, mỗi dòng là link tới `alert.href`; rỗng → `Không có rủi ro cần xử lý.`
3. **Lịch 7 ngày tới** — `Ngày · Thứ · Giờ · Khóa học · Giảng viên · Phòng học · Sĩ số`.
4. **Hàng thẻ phụ** — `Giảng viên hoạt động` · `Phòng học hoạt động` · `Tổng buổi học trong tháng`.

Khối `Tỷ lệ lấp đầy khóa đang tuyển sinh` (thanh tiến độ từng khóa, tô cảnh báo khi dưới `minStudents`) giữ nguyên theo đặc tả pha, đặt giữa mục 3 và mục 4.

**Số liệu kèm ngữ cảnh** — rà đủ 7 thẻ: `12 học viên`, `3 khóa`, `3 khóa`, `68% số chỗ đã đăng ký`, `4 giảng viên`, `5 phòng`, `24 buổi`. Trong bảng: `12/20 chỗ`. Không còn số trần.

## Chữ ký selector đã export (`lib/store/selectors/dashboard.ts`)

```ts
export type DashboardCounts = {
  students: number; courses: number; openCourses: number;
  runningCourses: number; teachers: number; rooms: number;
};
export const selectDashboardCounts: (state: AppStore) => DashboardCounts;
export const selectUpcomingSessions: (days: number) => (state: AppStore) => Session[];
export const selectFillRate: (courseId: string) => (state: AppStore) => number;
export const selectOpenCourses: (state: AppStore) => Course[];
export const selectAverageFillRate: (state: AppStore) => number;
export const selectMonthlySessionCount: (state: AppStore) => number;
```

- `selectDashboardCounts`: `students`/`teachers`/`rooms` chỉ đếm bản ghi `status === "active"`; `teachers` thêm điều kiện `role === "teacher"`.
- `selectUpcomingSessions`: lọc `status === "scheduled"`, khoảng `[hôm nay, hôm nay + days - 1]`, sắp theo `(date, startTime)`; `days` kẹp tối thiểu 1.
- `selectFillRate`: `countActiveEnrollments / maxStudents`; trả `0` khi không có khóa hoặc `maxStudents <= 0` (chặn `NaN`).
- `selectAverageFillRate`: trung bình cộng tỷ lệ lấp đầy trên các khóa `open` **và** `running`; trả `0` khi không có khóa nào.
- `selectMonthlySessionCount`: buổi `scheduled` trong tháng dương lịch hiện tại (so khớp tiền tố `yyyy-MM` của khóa lưu trữ).
- `selectOpenCourses`: khóa `open`, sắp theo `(startDate, code)` — cần một mảng ổn định cho `useShallow` mà không phải import `selectors/courses.ts`.

Toàn bộ dẫn xuất đi qua `selectSnapshot`. Không import selector của nhánh khác.

## Tuân thủ quy tắc

- **Quy tắc 1**: `alert-panel.tsx` chỉ gọi `buildAlerts(snapshot, now)`; không điều kiện cảnh báo nào được tính lại trong component — chỉ nhóm, sắp xếp và gắn nhãn hiển thị.
- **Quy tắc 6**: `hydrated === false` → skeleton toàn trang (hàng thẻ chính, khối, bảng, hàng thẻ phụ); không có trạng thái rỗng nào lộ ra trước hydration.
- Chỉ đọc dữ liệu, không có lời gọi ghi.
- Giao diện tiếng Việt có dấu 100%; tên mã nguồn tiếng Anh; tệp kebab-case; trang là Server Component mỏng.
- Thuật ngữ theo `code-standards.md` §3: Giảng viên · Phòng học · Học viên · Khóa học · Buổi học · Sĩ số.
- Màu không bao giờ là tín hiệu duy nhất: mỗi dòng cảnh báo có nhãn mức đọc bằng trình đọc màn hình, thanh tiến độ có `role="progressbar"` kèm `aria-valuetext`, và khóa dưới sĩ số tối thiểu có câu chữ giải thích.

## Ghi chú kỹ thuật

- `selectDashboardCounts` và `selectSnapshot` sinh object mới mỗi lần gọi nên được đọc qua `useShallow` (zustand 5); `selectFillRate`, `selectAverageFillRate`, `selectMonthlySessionCount` trả số nguyên thủy nên đọc trực tiếp. Mỗi hàng khóa học tự đăng ký `selectFillRate` trong component con `CourseFillRow`.
- `now = useMemo(() => (hydrated ? new Date() : null), [hydrated])`: máy chủ và lần render đầu ở trình duyệt cùng thấy `hydrated === false` nên markup trùng khớp; đồng hồ chỉ đọc một lần sau hydration. Không dùng `setState` trong effect (lint `react-hooks/set-state-in-effect` chặn) và không đọc `ref` khi render (`react-hooks/refs`).

## Cổng chất lượng

- `pnpm lint` → **sạch toàn dự án**.
- `pnpm typecheck` (`tsc --noEmit`) → **sạch toàn dự án** (các lỗi cũ của nhánh P2-A/P2-B đã hết ở thời điểm chạy).

## Câu hỏi chưa giải quyết

1. `selectAverageFillRate` đang tính trung bình trên khóa `open` **và** `running`. §7 không nêu rõ tập khóa — nếu chỉ muốn khóa `open`, sửa một dòng lọc.
2. `docs/design-guidelines.md` §7 và `plans/.../phase-2d-dashboard.md` §2 vẫn lệch nhau trên đĩa; nên cập nhật tệp pha cho khớp tài liệu để lần đọc sau không lặp lại nhầm lẫn.

Status: DONE
Summary: Màn hình tổng quan đã dựng đúng bố cục `design-guidelines.md` §7 — hàng thẻ chính có "Tỷ lệ lấp đầy trung bình", khối cảnh báo lấy hoàn toàn từ `buildAlerts`, lịch 7 ngày tới đủ cột `Thứ` và `Sĩ số`, thêm hàng thẻ phụ; mọi con số đều kèm đơn vị.
Concerns/Blockers: Tập khóa dùng cho "tỷ lệ lấp đầy trung bình" (`open` + `running`) là suy luận, §7 không nói rõ. Tệp đặc tả pha vẫn lệch tài liệu, nên đồng bộ lại.
