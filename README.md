# SASUCO — Hệ thống quản lý đào tạo kỹ năng

Ứng dụng web quản lý toàn bộ hoạt động đào tạo của trung tâm SASUCO: hồ sơ nhân sự và phòng học,
khóa học và lịch buổi học, ngăn chặn xung đột lịch, đăng ký học viên, màn hình tổng quan cho ban
giám đốc và xuất báo cáo Excel.

Toàn bộ dữ liệu được lưu **trực tiếp trên trình duyệt**. Hệ thống không có backend, không gọi API,
không có cơ sở dữ liệu máy chủ.

## Cài đặt

Yêu cầu Node.js ≥ 20 và pnpm 10.

```bash
pnpm install
```

## Chạy

```bash
pnpm dev          # môi trường phát triển tại http://localhost:3000
pnpm build        # dựng bản production
pnpm start        # chạy bản đã dựng
pnpm typecheck    # kiểm tra kiểu
pnpm lint         # kiểm tra lint
pnpm test         # chạy bộ kiểm thử luật nghiệp vụ
```

Bốn lệnh `typecheck`, `lint`, `test`, `build` phải sạch trước khi coi một hạng mục là xong.

## Dùng thử với dữ liệu mẫu

Lần đầu mở, ứng dụng hoàn toàn trống. Vào **Cài đặt → Nạp dữ liệu mẫu** để dựng một bộ dữ liệu
minh họa: 4 nhân sự (3 giảng viên), 3 phòng học, 15 học viên và 6 khóa học ở đủ năm trạng thái,
kèm buổi học và đăng ký. Bộ dữ liệu này cố ý chứa một khóa **sắp bị hủy vì thiếu sĩ số**, một khóa
**sắp đầy chỗ** và một giảng viên **đã tạm ngừng nhưng còn buổi học**, để khối cảnh báo ở màn hình
Tổng quan có nội dung thật.

Dữ liệu mẫu được ghi qua đúng các action của store, nên mọi luật nghiệp vụ và kiểm tra xung đột
vẫn chạy — nó không phải đường tắt vòng qua luật.

Nút **Xóa toàn bộ dữ liệu** ở cùng trang xóa sạch mọi bản ghi. Cả hai thao tác đều có hộp xác nhận
và đều **không thể hoàn tác**. Nạp dữ liệu mẫu sẽ thay thế toàn bộ dữ liệu đang có.

## Kiến trúc

Ứng dụng client-only, chia bốn tầng với chiều phụ thuộc một chiều **Giao diện → Trạng thái → Nghiệp vụ**.

| Tầng | Vị trí | Vai trò |
|---|---|---|
| Giao diện | `app/`, `components/` | Trang là Server Component giữ phần vỏ; bảng, form, dialog là Client Component |
| Trạng thái | `lib/store/` | Zustand chia slice theo thực thể, đọc qua selector |
| Nghiệp vụ | `lib/domain/` | Hàm thuần: xung đột lịch, vòng đời khóa học, ràng buộc xóa, sinh lịch |
| Hạ tầng | `lib/` | IndexedDB adapter, chuẩn hóa tìm kiếm tiếng Việt, xuất Excel |

**Lưu trữ.** Zustand `persist` ghi vào IndexedDB qua `idb-keyval`. Store khởi tạo rỗng ở server và
được hydrate trong effect sau khi mount, nên lần render đầu ở client khớp hệt server. Dữ liệu sống
qua tải lại trang và qua các lần deploy mới.

**Nghiệp vụ.** Mọi luật quan trọng nằm ở `lib/domain/` dưới dạng hàm thuần nhận vào ảnh chụp dữ liệu
và trả về kết quả có cấu trúc. Nhờ vậy mọi cửa ngõ ghi dữ liệu dùng chung một luật, và luật kiểm thử
được độc lập với React.

**Validate hai lớp.** Zod kiểm tra hình thức của một bản ghi đơn lẻ; `lib/domain/` kiểm tra tính hợp
lệ nghiệp vụ cần nhìn toàn bộ dữ liệu. Khi vi phạm, thao tác bị chặn hoàn toàn — không ghi một phần.

**Giao diện.** Tailwind CSS 4 + shadcn/ui. Toàn bộ nhãn, thông báo và lỗi bằng tiếng Việt. Tìm kiếm
lọc tức thời theo từng phím gõ và bỏ dấu để gõ không dấu vẫn khớp. Danh sách dài phân trang 20 mục
mỗi trang.

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [docs/project-overview-pdr.md](docs/project-overview-pdr.md) | Phạm vi, ràng buộc, tiêu chí nghiệm thu |
| [docs/domain-model.md](docs/domain-model.md) | Thực thể, quan hệ, trạng thái, bất biến |
| [docs/business-rules.md](docs/business-rules.md) | Xung đột lịch, vòng đời khóa học, đăng ký, cảnh báo |
| [docs/system-architecture.md](docs/system-architecture.md) | Tầng kiến trúc, luồng dữ liệu, quyết định kiến trúc |
| [docs/code-standards.md](docs/code-standards.md) | Quy ước mã nguồn và ngôn ngữ giao diện |
| [docs/design-guidelines.md](docs/design-guidelines.md) | Khuôn mẫu UI, tìm kiếm, phân trang, xuất file |
| [docs/codebase-summary.md](docs/codebase-summary.md) | Hiện trạng mã nguồn và khoảng trống |
| [docs/project-roadmap.md](docs/project-roadmap.md) | Lộ trình theo giai đoạn và thứ tự thực thi thực tế |
| [docs/deployment-guide.md](docs/deployment-guide.md) | Triển khai và vận hành |

## Giới hạn của mô hình client-only

Đây là lựa chọn kiến trúc có chủ đích (ràng buộc C5), không phải thiếu sót. Hệ quả cần nói rõ với
người dùng:

- **Dữ liệu gắn với một máy và một trình duyệt.** Mở ứng dụng trên máy khác, trình duyệt khác, hay
  ở chế độ ẩn danh sẽ thấy dữ liệu trống. Không có đồng bộ, không có tài khoản.
- **Xóa dữ liệu duyệt web là mất sạch.** Xóa lịch sử/dữ liệu trang, gỡ trình duyệt, hoặc trình
  duyệt tự dọn lưu trữ khi thiếu dung lượng đều xóa IndexedDB của ứng dụng. Không có bản sao trên
  máy chủ để khôi phục.
- **Xuất Excel là đường sao lưu thủ công duy nhất.** Trang **Báo cáo** xuất danh sách học viên theo
  khóa và lịch dạy theo giảng viên ra `.xlsx`. Hãy xuất định kỳ và cất file ở nơi khác.
- **Một người dùng tại một thời điểm.** Không có khóa ghi đồng thời; mở hai tab cùng lúc thì tab
  ghi sau đè lên tab ghi trước.
- **Đồng hồ lấy theo máy người dùng.** Việc tự động hủy khóa thiếu sĩ số và tự động hoàn thành khóa
  chạy sau khi tải trang và mỗi lần cửa sổ được focus, theo giờ máy.
