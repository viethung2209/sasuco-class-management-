# P4 — Hoàn thiện & bàn giao

**Phụ thuộc:** P3. Tương ứng GĐ 7 của lộ trình gốc.

## 1. Thuật ngữ và ngôn ngữ

Rà toàn bộ chuỗi hiển thị theo từ điển ở [code-standards.md](../../docs/code-standards.md) §3.
Kiểm nhanh: `grep -rn "class\|Class\|student\|Student" app components --include=*.tsx` trên **chuỗi hiển thị**
(không phải định danh) — mọi nhãn, nút, tiêu đề cột, trạng thái rỗng, toast, lỗi zod phải tiếng Việt có dấu.

## 2. Dữ liệu mẫu

`lib/seed.ts` — hàm sinh dữ liệu demo nhất quán: 4 nhân sự (3 giảng viên), 3 phòng, 15 học viên,
4 khóa ở 4 trạng thái khác nhau, buổi học và đăng ký kèm theo, có ít nhất một khóa nguy cơ hủy để cảnh báo hiện ra.
Nút **Nạp dữ liệu mẫu** và **Xóa toàn bộ dữ liệu** ở một trang cài đặt nhỏ hoặc cuối trang Tổng quan, có xác nhận.

## 3. Tiếp cận & đáp ứng

- Kiểm bàn phím: tab qua được mọi form và dialog, focus thấy rõ, `Esc` đóng dialog.
- Nhãn `<label>` gắn đúng input; nút chỉ có icon phải có `aria-label` tiếng Việt.
- Màn hình hẹp: bảng cuộn ngang trong khung riêng, trang không cuộn ngang toàn cục.

## 4. Đối chiếu nghiệm thu

Duyệt lại đủ 6 nhóm tiêu chí ở [project-overview-pdr.md](../../docs/project-overview-pdr.md) §5,
ghi kết quả **Đạt / Không đạt + lý do** vào báo cáo. Không tự tuyên bố đạt khi chưa kiểm.

## 5. Tài liệu

- `docs/codebase-summary.md` — viết lại §1 và §2, xóa §3 (đổi tên đã xong) và cập nhật §4 (nợ kỹ thuật nào đã trả).
- `docs/project-roadmap.md` — đánh dấu các giai đoạn hoàn thành và ghi chú rằng thứ tự thực thi theo kế hoạch song song này.
- `README.md` — cách chạy, cách nạp dữ liệu mẫu, giới hạn client-only.

## 6. Cổng chất lượng cuối

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Nghiệm thu

- 6 nhóm tiêu chí có kết luận rõ ràng.
- Dữ liệu mẫu nạp được và làm mọi màn hình có nội dung, gồm cả cảnh báo tổng quan.
- Tài liệu khớp mã nguồn thực tế.
