# Lộ trình dự án

Bảy giai đoạn, mỗi giai đoạn để lại một hệ thống chạy được và kiểm chứng được.
Thứ tự chọn theo phụ thuộc dữ liệu: hồ sơ trước, lịch sau, rồi tới luật nghiệp vụ, cuối cùng là báo cáo.

Tiêu chí nghiệm thu đầy đủ nằm ở [project-overview-pdr.md](./project-overview-pdr.md) §5.

**Trạng thái: cả bảy giai đoạn đã hoàn thành (28/08/2026).**

Thứ tự thực thi thực tế không đi tuần tự theo bảy giai đoạn dưới đây mà theo kế hoạch song song
`plans/260828-1017-parallel-feature-delivery/`, gom các giai đoạn thành năm pha:

| Pha | Nội dung | Ứng với |
|---|---|---|
| P0-A / P0-B | Hợp đồng công khai (kiểu, schema, chữ ký domain) rồi nền chung | GĐ 0 |
| P1-A / P1-B | `conflict.ts` + `schedule.ts` song song với `lifecycle.ts` + `constraints.ts` | GĐ 3, GĐ 4 (phần thuần) |
| P2-A…P2-D | Hồ sơ, khóa & buổi học, xuất file, tổng quan — bốn nhánh song song, không dùng chung tệp | GĐ 1, 2, 5, 6 |
| P3 | Tích hợp: nối domain vào mọi cửa ngõ ghi, kiểm bất biến I1–I8 | — |
| P4 | Hoàn thiện, dữ liệu mẫu, đồng bộ tài liệu, đối chiếu nghiệm thu | GĐ 7 |

Domain thuần được viết trước giao diện (P1 trước P2) nên các nhánh giao diện chỉ gọi hàm đã có,
không nhánh nào phải tự cài lại luật. Báo cáo từng nhánh nằm ở `plans/reports/`.

## GĐ 0 — Nền chung ✅

**Mục tiêu:** dựng sẵn phần dùng chung để mọi màn hình sau đó giống nhau.

- `lib/search.ts` — chuẩn hóa tiếng Việt bỏ dấu
- `lib/datetime.ts` — định dạng ngày giờ vi-VN bằng date-fns
- `lib/hooks/use-pagination.ts`, `lib/hooks/use-search.ts`
- `components/shared/data-table-pagination.tsx`, `search-input.tsx`, `status-badge.tsx`
- `components/shared/list-page-shell.tsx` — khung tiêu đề + bộ lọc + bảng + phân trang
- Hằng số `PAGE_SIZE = 20`

**Xong khi:** gõ "nguyen" khớp "Nguyễn" trong một test thủ công; phân trang hoạt động trên
danh sách học viên hiện có.

## GĐ 1 — Quản lý hồ sơ (CN1) ✅

**Phụ thuộc:** GĐ 0

- Thực thể `Staff` (nhân sự, có `role`) và `Room` (phòng học): schema, slice, trang, form dialog
- Bổ sung `code` và `status` cho `Student`
- Áp khung danh sách chung cho cả ba: tìm kiếm bỏ dấu, lọc theo trạng thái, phân trang 20/trang
- `lib/domain/constraints.ts` — kiểm tra ràng buộc trước khi xóa, thay cho xóa lan truyền
- Lọc bỏ hồ sơ `suspended` khỏi mọi danh sách lựa chọn

**Xong khi:** đủ tiêu chí nghiệm thu CN1, gồm cả thông báo chặn xóa nêu rõ ràng buộc.
**Trả nợ:** N1, N2, N3.

## GĐ 2 — Khóa học & buổi học (CN2) ✅

**Phụ thuộc:** GĐ 1

- Đổi tên `ClassRecord` → `Course` trên toàn bộ mã nguồn và giao diện
- Mở rộng schema khóa học: `code`, `skill`, `minStudents`, `maxStudents`, `startDate`,
  `sessionCount`, `weeklyPattern[]`
- Thực thể `Session` + slice
- `lib/domain/schedule.ts` — sinh buổi học từ mẫu lịch tuần
- Trang chi tiết khóa `app/courses/[courseId]`: thông tin, bảng buổi học, bảng đăng ký
- Sửa, dời, hủy từng buổi học; đổi phòng và giảng viên cho một buổi

**Xong khi:** đủ tiêu chí nghiệm thu CN2. **Trả nợ:** N4.

## GĐ 3 — Ngăn chặn xung đột lịch (CN3) ✅

**Phụ thuộc:** GĐ 2

- `lib/domain/conflict.ts` — ba loại xung đột, trả về danh sách có cấu trúc đủ dựng câu thông báo
- Nối vào cả 5 cửa ngõ nêu ở [business-rules.md](./business-rules.md) §3.3
- `components/courses/conflict-dialog.tsx` — hiển thị danh sách xung đột đọc được
- Bộ kiểm thử cho `conflict.ts`: giao giờ ở hai biên, buổi liền kề không giao,
  buổi đã hủy bị loại, tự loại trừ bản ghi đang sửa

**Xong khi:** đủ tiêu chí nghiệm thu CN3; mọi thao tác xung đột đều bị chặn và không ghi dữ liệu một phần.

## GĐ 4 — Vòng đời & đăng ký (CN4) ✅

**Phụ thuộc:** GĐ 3

- `lib/domain/lifecycle.ts` — bảng chuyển trạng thái hợp lệ + `evaluateCourseLifecycle(state, now)`
- Chạy tự động sau hydrate và khi cửa sổ được focus
- Tự động hủy khóa thiếu sĩ số kèm `cancelReason`
- Viết lại `enroll()`: kiểm tra trạng thái khóa, trạng thái học viên, trùng, sĩ số, xung đột lịch
- Hủy đăng ký giữ lịch sử (`status = "cancelled"`)
- Bộ kiểm thử cho `lifecycle.ts`

**Xong khi:** đủ tiêu chí nghiệm thu CN4. **Trả nợ:** N5.

## GĐ 5 — Màn hình tổng quan (CN5) ✅

**Phụ thuộc:** GĐ 4

- Selector dẫn xuất: tỷ lệ lấp đầy, buổi học 7 ngày tới, đếm theo trạng thái
- `lib/domain/alerts.ts` — sinh danh sách cảnh báo theo bảng ở business-rules §6
- Thẻ chỉ số, khối cảnh báo phân theo mức, bảng lịch 7 ngày tới
- Mỗi cảnh báo có liên kết dẫn tới nơi xử lý

**Xong khi:** đủ tiêu chí nghiệm thu CN5.

## GĐ 6 — Xuất báo cáo (CN6) ✅

**Phụ thuộc:** GĐ 5

- Cài `xlsx`; `lib/export/workbook.ts` dựng sheet, độ rộng cột, khối metadata đầu sheet
  (in đậm và cố định dòng tiêu đề không khả thi với bản cộng đồng — xem design-guidelines §8)
- `lib/export/course-roster.ts` — danh sách học viên của một khóa
- `lib/export/teacher-schedule.ts` — lịch dạy của một giảng viên theo khoảng ngày
- Nút xuất ở trang chi tiết khóa, chi tiết nhân sự, và trang `app/reports`
- Nạp động `xlsx` khi bấm xuất, không đưa vào bundle lần tải đầu

**Xong khi:** cả hai file mở đúng trong Excel tiếng Việt, không lỗi font, không dồn cột.

## GĐ 7 — Hoàn thiện & bàn giao ✅

- Rà toàn bộ chuỗi hiển thị theo từ điển thuật ngữ ở [code-standards.md](./code-standards.md) §3
- Kiểm tra khả năng tiếp cận và bố cục đáp ứng trên màn hình hẹp
- Dữ liệu mẫu để demo, kèm nút xóa toàn bộ dữ liệu
- Chạy `pnpm typecheck`, `pnpm lint`, `pnpm build` sạch
- Đối chiếu lại toàn bộ 6 nhóm tiêu chí nghiệm thu
- Cập nhật `README.md` và `docs/codebase-summary.md`

## Bảng phụ thuộc

```mermaid
flowchart LR
    G0["GĐ 0<br/>Nền chung"] --> G1["GĐ 1<br/>Hồ sơ"]
    G1 --> G2["GĐ 2<br/>Khóa & buổi học"]
    G2 --> G3["GĐ 3<br/>Xung đột lịch"]
    G3 --> G4["GĐ 4<br/>Vòng đời & đăng ký"]
    G4 --> G5["GĐ 5<br/>Tổng quan"]
    G5 --> G6["GĐ 6<br/>Xuất báo cáo"]
    G6 --> G7["GĐ 7<br/>Hoàn thiện"]
```

GĐ 1 có thể chia song song theo ba thực thể (nhân sự / phòng học / học viên) vì không dùng
chung tệp. Từ GĐ 2 trở đi các giai đoạn phụ thuộc tuyến tính **theo dữ liệu**.

Thực tế đã chạy song song được nhiều hơn bảng này gợi ý: khi hợp đồng công khai (kiểu, schema,
chữ ký hàm domain) được đóng băng ở P0-A và phần domain thuần được viết trước ở P1, bốn nhánh
giao diện của P2 chỉ phụ thuộc vào hợp đồng đó chứ không phụ thuộc lẫn nhau, nên chia được theo
quyền sở hữu tệp. Xem `plans/260828-1017-parallel-feature-delivery/README.md`.
