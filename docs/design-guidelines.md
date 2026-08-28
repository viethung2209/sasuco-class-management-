# Hướng dẫn giao diện

Chuẩn hóa các khuôn mẫu UI để mọi màn hình hành xử giống nhau và đáp ứng ràng buộc C2, C3, C4.

## 1. Khuôn mẫu màn hình danh sách

Áp dụng cho Nhân sự, Phòng học, Học viên, Khóa học.

```text
┌──────────────────────────────────────────────────────────┐
│ Tiêu đề trang + mô tả ngắn            [+ Thêm ...]       │
├──────────────────────────────────────────────────────────┤
│ [🔍 Ô tìm kiếm             ]  [Trạng thái ▾]  [Vai trò ▾]│
├──────────────────────────────────────────────────────────┤
│ Bảng — cột sắp xếp được, cột cuối là menu thao tác        │
├──────────────────────────────────────────────────────────┤
│ Hiển thị 1–20 trong 87 kết quả       [‹] 1 2 3 4 5 [›]   │
└──────────────────────────────────────────────────────────┘
```

Thứ tự trạng thái hiển thị:

1. Chưa hydrate → skeleton bảng
2. Không có dữ liệu nào → trạng thái rỗng kèm nút thêm mới
3. Có dữ liệu nhưng bộ lọc không khớp → `Không tìm thấy kết quả cho "..."` kèm nút xóa bộ lọc
4. Có kết quả → bảng + phân trang

## 2. Tìm kiếm tiếng Việt (C2)

Yêu cầu: gõ tới đâu lọc tới đó, không cần Enter, gõ không dấu vẫn khớp có dấu.

```ts
// lib/search.ts
export function normalizeVi(input: string): string {
  return input
    .normalize("NFD")
    // Bỏ dấu thanh và dấu phụ sau khi tách tổ hợp (U+0300–U+036F).
    .replace(/[̀-ͯ]/g, "")
    // "đ" không tách được bằng NFD nên phải thay riêng.
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}
```

Quy tắc:

- Chuẩn hóa **cả từ khóa lẫn dữ liệu** trước khi so khớp bằng `includes`.
- Không dùng debounce bằng `setTimeout`. Dùng `useDeferredValue` của React 19: ô nhập cập nhật
  ngay theo từng phím, danh sách được React ưu tiên thấp hơn nên không giật.
- Đặt `placeholder` nêu rõ phạm vi tìm: `Tìm theo tên, mã, email hoặc số điện thoại...`
- Có nút xóa nhanh từ khóa khi ô đã có nội dung.
- Đổi từ khóa hoặc bộ lọc thì **quay lại trang 1**.

## 3. Phân trang (C3)

- Hằng số dùng chung: `export const PAGE_SIZE = 20;`
- Luôn hiển thị dòng đếm: `Hiển thị 21–40 trong 87 kết quả`.
- Nút Trước / Sau vô hiệu hóa ở biên; trang hiện tại có `aria-current="page"`.
- Số trang giữ ở state cục bộ của view. Khi tổng số trang giảm xuống dưới trang hiện tại,
  tự kẹp về trang cuối hợp lệ.
- Bảng buổi học trong trang chi tiết khóa cũng phân trang khi vượt 20 dòng.

## 4. Form trong dialog

- Thêm và Sửa dùng chung một component dialog, phân biệt bằng prop `mode`.
- Nhãn trường luôn hiển thị, không dùng placeholder thay nhãn.
- Trường bắt buộc đánh dấu `*` và có `aria-required`.
- Lỗi validate hiện ngay dưới trường, màu `destructive`, kèm `aria-describedby`.
- Lỗi cấp biểu mẫu (xung đột lịch, ràng buộc) hiện trong khối cảnh báo ở đầu form,
  liệt kê từng dòng — không nhét vào toast vì người dùng cần đọc kỹ.
- Nút Lưu vô hiệu hóa khi đang gửi; không đóng dialog nếu lưu thất bại.
- `Esc` và nút Hủy đóng dialog; nếu form đã sửa thì hỏi xác nhận bỏ thay đổi.

## 5. Xác nhận và thông báo

| Loại | Cách hiển thị |
|---|---|
| Thao tác thành công | Toast `success`, một câu, ví dụ `Đã lưu khóa học "KH-01".` |
| Xóa | Dialog xác nhận nêu tên bản ghi và hệ quả; nút xóa màu `destructive` |
| Bị chặn do ràng buộc | Dialog thông báo (không phải toast), liệt kê rõ ràng buộc |
| Xung đột lịch | Dialog hoặc khối lỗi trong form, mỗi xung đột một dòng |
| Tự động chuyển trạng thái | Toast tổng hợp + khối cảnh báo ở màn hình tổng quan |

Câu thông báo viết đủ chủ ngữ, có trích tên bản ghi trong dấu ngoặc kép, kết thúc bằng dấu chấm.

## 6. Huy hiệu trạng thái

| Trạng thái | Biến thể |
|---|---|
| Hoạt động | `default` (xanh lá nhạt) |
| Tạm ngừng | `secondary` kèm chữ mờ |
| Nháp | `outline` |
| Đang tuyển sinh | `default` xanh dương |
| Đang diễn ra | `default` xanh lá |
| Đã hoàn thành | `secondary` |
| Đã hủy | `destructive` nhạt |

Không dùng màu làm dấu hiệu duy nhất — luôn kèm nhãn chữ.

## 7. Màn hình tổng quan

Bố cục từ trên xuống:

1. **Hàng thẻ chỉ số** — 4 thẻ: Học viên hoạt động, Khóa đang tuyển sinh, Khóa đang diễn ra,
   Tỷ lệ lấp đầy trung bình.
2. **Khối cảnh báo** — nhóm theo mức (Nguy hiểm → Cảnh báo → Thông tin), mỗi dòng có liên kết
   dẫn tới nơi xử lý. Khi không có cảnh báo, hiện dòng `Không có rủi ro cần xử lý.`
3. **Lịch 7 ngày tới** — bảng buổi học: Ngày, Thứ, Giờ, Khóa học, Giảng viên, Phòng, Sĩ số.
4. **Hàng thẻ phụ** — Giảng viên hoạt động, Phòng hoạt động, Tổng buổi học trong tháng.

Con số phải kèm ngữ cảnh: `12/20 chỗ`, `3 khóa`, không để số trần không đơn vị.

## 8. Xuất file (CN6)

- Nút xuất đặt tại nơi phát sinh nhu cầu: trang chi tiết khóa học và trang chi tiết giảng viên,
  đồng thời gom lại ở trang `Báo cáo`.
- Trong lúc dựng file: nút hiện trạng thái `Đang tạo file...` và bị vô hiệu hóa.
- Xong thì toast `Đã xuất file danh-sach-hoc-vien_KH-01_20260902.xlsx`.
- Không có dữ liệu để xuất thì chặn trước kèm thông báo, không tạo file rỗng.

**Quy ước file `.xlsx`**

| Mục | Quy ước |
|---|---|
| Tên sheet | Không dấu, ≤ 31 ký tự, không chứa `[ ] : * ? / \` — ví dụ `Danh sach hoc vien` |
| Tiêu đề cột | Tiếng Việt có dấu, đặt trên một dòng riêng ngay trên bảng |
| Ngày | Ghi dạng chuỗi `dd/MM/yyyy` để không lệch theo locale máy |
| Giờ | Chuỗi `HH:mm` |
| Độ rộng cột | Đặt tường minh theo nội dung, không để mặc định |
| Khối thông tin đầu | Vài dòng metadata (tên khóa, giảng viên, phòng, kỳ báo cáo) rồi tới bảng |

> **Giới hạn của thư viện.** Bản cộng đồng của `xlsx` (SheetJS) **không** in đậm và **không**
> cố định dòng tiêu đề khi ghi `.xlsx`: định dạng ô bị bỏ lúc ghi, và hàm sinh `<sheetView>` luôn
> phát ra thẻ trần không có `<pane>`. `lib/export/workbook.ts` vẫn đặt cờ `bold` vì nó vô hại và
> đúng quy ước, nhưng file mở ra sẽ có tiêu đề cột không in đậm và không khóa dòng. Muốn có cả hai
> thì phải đổi sang `xlsx-js-style` (hoặc một bản SheetJS có style) — đây là quyết định phụ thuộc,
> chưa thực hiện.

**Báo cáo 1 — Danh sách học viên của một khóa**
`STT | Mã HV | Họ và tên | Ngày sinh | Số điện thoại | Email | Ngày đăng ký | Trạng thái | Ghi chú`
Tên file: `danh-sach-hoc-vien_{mã khóa}_{yyyyMMdd}.xlsx`

**Báo cáo 2 — Lịch dạy của một giảng viên** (có chọn khoảng ngày)
`STT | Ngày | Thứ | Bắt đầu | Kết thúc | Khóa học | Kỹ năng | Phòng | Sĩ số | Trạng thái khóa`
Tên file: `lich-day_{mã nhân sự}_{yyyyMMdd}.xlsx`

## 9. Khả năng tiếp cận & đáp ứng

- `<html lang="vi">`; font đã nạp subset `vietnamese`.
- Mọi nút chỉ có icon phải có `aria-label` tiếng Việt.
- Vòng focus luôn nhìn thấy; thứ tự tab theo thứ tự đọc.
- Bảng dùng `<th scope="col">`; nút sắp xếp có `aria-sort`.
- Độ tương phản chữ tối thiểu 4.5:1.
- Từ `md` trở xuống: bảng cuộn ngang trong khung riêng, trang không bị cuộn ngang;
  bộ lọc xếp dọc; dialog chiếm gần toàn màn hình.
