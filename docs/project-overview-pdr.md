# Tổng quan dự án & Yêu cầu phát triển (PDR)

Hệ thống quản lý đào tạo kỹ năng cho trung tâm **SASUCO**.

## 1. Bối cảnh & mục tiêu

Trung tâm hiện quản lý nhân sự, phòng học, khóa học và học viên bằng bảng tính rời rạc.
Hậu quả: trùng lịch giảng viên/phòng học, khóa khai giảng thiếu học viên nhưng phát hiện muộn,
ban giám đốc không có bức tranh vận hành theo thời gian thực.

Mục tiêu: một ứng dụng web chạy hoàn toàn phía trình duyệt, quản lý trọn vòng đời khóa học,
chặn xung đột lịch ngay tại thời điểm nhập liệu, và xuất báo cáo mở được bằng Excel.

## 2. Người dùng

| Vai trò | Nhu cầu chính |
|---|---|
| Nhân viên đào tạo | Nhập hồ sơ, tạo khóa, xếp lịch buổi học, đăng ký học viên |
| Ban giám đốc | Màn hình tổng quan, cảnh báo rủi ro, xuất báo cáo |

## 3. Phạm vi

**Trong phạm vi**

- Quản lý hồ sơ: nhân sự (giảng viên + nhân viên), phòng học, học viên
- Quản lý khóa học và lịch buổi học
- Phát hiện & chặn xung đột lịch (giảng viên / phòng / học viên)
- Vòng đời khóa học và đăng ký học viên
- Màn hình tổng quan cho ban giám đốc
- Xuất 2 báo cáo `.xlsx`

**Ngoài phạm vi (non-goals)**

- Backend, API, cơ sở dữ liệu máy chủ
- Đăng nhập / phân quyền người dùng
- Thanh toán, học phí, điểm danh, chấm điểm
- Đồng bộ đa thiết bị, đa người dùng

## 4. Ràng buộc bắt buộc

| # | Ràng buộc | Cách đáp ứng |
|---|---|---|
| C1 | Dữ liệu không mất khi tải lại trang | IndexedDB qua `zustand/persist`, xem [system-architecture.md](./system-architecture.md) |
| C2 | Tìm kiếm phản hồi ngay khi gõ, không cần Enter, hỗ trợ tiếng Việt | Lọc phía client + chuẩn hóa bỏ dấu, xem [design-guidelines.md](./design-guidelines.md) |
| C3 | Danh sách dài phải phân trang, 20 item/trang | Hằng số `PAGE_SIZE = 20` dùng chung |
| C4 | Toàn bộ giao diện, nhãn, thông báo lỗi bằng tiếng Việt | Quy ước tại [code-standards.md](./code-standards.md) |
| C5 | Không dùng backend, API, DB máy chủ | Ứng dụng client-only; không có route handler, không `fetch` ra ngoài |

## 5. Nhóm chức năng & tiêu chí nghiệm thu

Chi tiết luật nghiệp vụ nằm ở [business-rules.md](./business-rules.md);
mô hình dữ liệu nằm ở [domain-model.md](./domain-model.md).

### CN1 — Quản lý hồ sơ (nhân sự, phòng học, học viên)

- [ ] Thêm, sửa, xóa hoạt động trên cả 3 loại hồ sơ
- [ ] Tìm kiếm phản hồi tức thời, khớp cả khi gõ không dấu
- [ ] Phân trang 20 item/trang, đổi trang giữ nguyên từ khóa và bộ lọc
- [ ] Mỗi hồ sơ có trạng thái **Hoạt động** / **Tạm ngừng**
- [ ] Hồ sơ **Tạm ngừng** bị giới hạn đúng: giảng viên không được phân công dạy, phòng không được xếp buổi mới, học viên không được đăng ký khóa mới
- [ ] Xóa hồ sơ đang bị ràng buộc thì bị chặn kèm thông báo nêu rõ ràng buộc

### CN2 — Quản lý khóa học

- [ ] Tạo và chỉnh sửa khóa học với đầy đủ thông tin (mã, tên, kỹ năng, giảng viên, phòng mặc định, sĩ số tối thiểu/tối đa, mẫu lịch)
- [ ] Sinh danh sách buổi học từ mẫu lịch tuần; sửa, dời, xóa được từng buổi riêng lẻ
- [ ] Validate dữ liệu hợp lệ: mã khóa duy nhất, giờ kết thúc sau giờ bắt đầu, sĩ số tối thiểu ≤ tối đa, sĩ số tối đa ≤ sức chứa phòng, ngày bắt đầu hợp lệ
- [ ] Mọi thông báo lỗi validate hiển thị bằng tiếng Việt ngay dưới trường nhập

### CN3 — Ngăn chặn xung đột lịch

- [ ] Phát hiện đúng 3 loại xung đột: trùng giảng viên, trùng phòng, trùng lịch học viên
- [ ] Xung đột bị **chặn** — thao tác lưu không thành công, dữ liệu không thay đổi
- [ ] Thông báo lỗi nêu rõ **xung đột với ai**, **ở đâu**, **lúc nào**
- [ ] Kiểm tra chạy ở mọi cửa ngõ: sinh lịch, sửa buổi, đổi giảng viên/phòng của khóa, đăng ký học viên

### CN4 — Vòng đời khóa học & đăng ký

- [ ] Khóa học chuyển trạng thái đúng theo nghiệp vụ; chuyển sai bị chặn
- [ ] Đến ngày khai giảng mà chưa đủ sĩ số tối thiểu, khóa **tự động** chuyển sang Đã hủy kèm lý do
- [ ] Đăng ký được kiểm soát: chỉ khóa đang tuyển sinh, học viên đang hoạt động, không trùng, không vượt sĩ số tối đa, không trùng lịch cá nhân
- [ ] Hủy đăng ký hoạt động và cập nhật lại sĩ số

### CN5 — Màn hình tổng quan

- [ ] Hiển thị đủ chỉ số vận hành: học viên, khóa theo trạng thái, tỷ lệ lấp đầy, buổi học 7 ngày tới, nhân sự và phòng đang hoạt động
- [ ] Cảnh báo rủi ro kịp thời: khóa sắp khai giảng thiếu sĩ số, khóa đang tuyển sinh chưa có lịch, buổi học dùng giảng viên/phòng đã tạm ngừng, khóa đã đầy chỗ
- [ ] Mỗi cảnh báo dẫn thẳng tới màn hình xử lý

### CN6 — Xuất file

- [ ] Xuất **Danh sách học viên của một khóa**
- [ ] Xuất **Lịch dạy của một giảng viên**
- [ ] Định dạng `.xlsx`, mở đúng trong Excel tiếng Việt, không lỗi font, không dồn cột
- [ ] Tên file và tiêu đề cột bằng tiếng Việt, ngày ở dạng `dd/MM/yyyy`

## 6. Giả định

- Một trung tâm, một trình duyệt, một người dùng tại một thời điểm. Dữ liệu không chia sẻ giữa máy.
- Múi giờ và ngày giờ lấy theo đồng hồ máy người dùng (`Asia/Ho_Chi_Minh`).
- Quy mô dữ liệu ở mức hàng nghìn bản ghi — lọc và sắp xếp trong bộ nhớ là đủ nhanh.

## 7. Rủi ro

| Rủi ro | Ảnh hưởng | Giảm thiểu |
|---|---|---|
| Người dùng xóa dữ liệu duyệt web | Mất toàn bộ dữ liệu | Cảnh báo rõ trên UI; xuất Excel làm bản sao lưu thủ công |
| Quy tắc xung đột lọt cửa ngõ mới | Nghiệm thu CN3 trượt | Gom toàn bộ kiểm tra vào một module thuần, mọi mutation đi qua đó |
| Tự động hủy khóa chạy sai thời điểm | Hủy nhầm khóa | Hàm đánh giá thuần theo mốc thời gian truyền vào, chạy sau hydrate và khi cửa sổ được focus |
