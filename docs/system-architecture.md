# Kiến trúc hệ thống

Ứng dụng **client-only**: không backend, không API, không cơ sở dữ liệu máy chủ.
Next.js chỉ đóng vai trò khung dựng UI và render tĩnh phần vỏ trang.

## 1. Tầng kiến trúc

```mermaid
flowchart TB
    subgraph UI["Tầng giao diện — app/ + components/"]
        Pages["Server Components<br/>vỏ trang, tiêu đề, layout"]
        Views["Client Components<br/>bảng, form, dialog, biểu đồ"]
    end

    subgraph State["Tầng trạng thái — lib/store/"]
        Store["Zustand store<br/>slices: staff, rooms, students,<br/>courses, sessions, enrollments"]
        Selectors["Selectors<br/>dẫn xuất, ghi nhớ"]
    end

    subgraph Domain["Tầng nghiệp vụ — lib/domain/ (hàm thuần)"]
        Conflict["conflict.ts<br/>phát hiện xung đột"]
        Lifecycle["lifecycle.ts<br/>vòng đời khóa học"]
        Constraint["constraints.ts<br/>ràng buộc xóa & tạm ngừng"]
        Schedule["schedule.ts<br/>sinh lịch buổi học"]
    end

    subgraph Infra["Tầng hạ tầng — lib/"]
        IDB["idb-storage.ts<br/>IndexedDB adapter"]
        Export["export/<br/>SheetJS → .xlsx"]
        Search["search.ts<br/>chuẩn hóa tiếng Việt"]
    end

    Pages --> Views
    Views --> Selectors
    Views --> Store
    Store --> Domain
    Store --> IDB
    Views --> Export
    Views --> Search
    Domain -.->|"không phụ thuộc"| State
```

Quy tắc phụ thuộc: **UI → State → Domain**. Tầng `lib/domain/` không import React, không import store.
Nhờ vậy toàn bộ luật nghiệp vụ kiểm thử được bằng dữ liệu thuần.

## 2. Luồng ghi dữ liệu

```mermaid
sequenceDiagram
    participant U as Người dùng
    participant F as Form (react-hook-form + zod)
    participant A as Store action
    participant D as lib/domain
    participant I as IndexedDB

    U->>F: Nhập & bấm Lưu
    F->>F: Validate schema zod (lỗi tiếng Việt)
    F->>A: Gọi action với giá trị đã hợp lệ
    A->>D: Kiểm tra ràng buộc + xung đột
    alt Có vi phạm
        D-->>A: { ok: false, issues[] }
        A-->>F: Trả lỗi, KHÔNG ghi gì
        F-->>U: Hiện danh sách xung đột / ràng buộc
    else Hợp lệ
        D-->>A: { ok: true }
        A->>A: set() cập nhật state
        A->>I: persist ghi bất đồng bộ
        A-->>F: { ok: true }
        F-->>U: Toast thành công, đóng dialog
    end
```

Validate chia hai lớp có chủ đích:

- **Zod** — hợp lệ về hình thức của một bản ghi đơn lẻ (bắt buộc, độ dài, định dạng, giờ kết thúc sau giờ bắt đầu).
- **`lib/domain`** — hợp lệ về nghiệp vụ, cần nhìn toàn bộ dữ liệu (trùng mã, xung đột lịch, ràng buộc xóa, chuyển trạng thái).

## 3. Lưu trữ & hydration

- Kho dữ liệu: **IndexedDB** qua `idb-keyval`, nối vào `zustand/persist` bằng adapter `lib/store/idb-storage.ts`.
- Chọn IndexedDB thay vì `localStorage`: bất đồng bộ (không chặn luồng chính) và không bị giới hạn ~5 MB.
- `partialize` chỉ lưu dữ liệu miền; cờ UI tạm thời như `hydrated` không bao giờ được ghi.
- `skipHydration: true`: server render với store rỗng, lần render đầu ở client phải giống hệt server.
  `StoreHydrationProvider` gọi `rehydrate()` trong effect sau khi mount.
- Trước khi `hydrated === true`, danh sách hiển thị skeleton — không hiển thị "chưa có dữ liệu".
- Ngay sau khi hydrate xong, chạy `evaluateCourseLifecycle` để áp dụng chuyển trạng thái tự động.

Bản ghi được nâng phiên bản bằng `version` + `migrate` của `zustand/persist` khi hình dạng dữ liệu đổi.

## 4. Bản đồ thư mục đích

```text
app/
  page.tsx                    Tổng quan (Server Component)
  staff/                      Nhân sự
  rooms/                      Phòng học
  students/                   Học viên
  courses/
    page.tsx                  Danh sách khóa học
    [courseId]/page.tsx       Chi tiết: thông tin, lịch buổi, đăng ký
  reports/page.tsx            Xuất báo cáo

components/
  layout/                     Header, điều hướng
  shared/                     Bảng, phân trang, ô tìm kiếm, trạng thái rỗng, dialog xác nhận
  dashboard/                  Thẻ chỉ số, khối cảnh báo, lịch 7 ngày tới
  staff/ rooms/ students/     Bảng + form dialog theo miền
  courses/                    Form khóa, bảng buổi học, bảng đăng ký, dialog xung đột
  reports/                    Form chọn tham số xuất file
  ui/                         shadcn/ui — không sửa thủ công

lib/
  types.ts                    Kiểu thực thể
  schemas/                    Zod schema + nhãn tiếng Việt
  store/                      Slices, selectors, persist adapter
  domain/                     conflict.ts, lifecycle.ts, constraints.ts, schedule.ts
  export/                     course-roster.ts, teacher-schedule.ts, workbook.ts
  hooks/                      use-table-sort, use-pagination, use-search
  search.ts                   Chuẩn hóa tiếng Việt để tìm kiếm
  datetime.ts                 Định dạng ngày giờ vi-VN
  utils.ts                    cn()
```

## 5. Quyết định kiến trúc

### QĐ-01 — IndexedDB làm cơ sở dữ liệu

Ràng buộc C5 cấm backend, C1 buộc dữ liệu sống qua reload. IndexedDB là kho bền vững duy nhất
đủ dung lượng và bất đồng bộ trên trình duyệt. **Đánh đổi**: dữ liệu gắn với một máy và một
trình duyệt; xóa dữ liệu duyệt web là mất sạch. Xuất Excel là đường sao lưu thủ công.

### QĐ-02 — Buổi học là nguồn sự thật cho lịch

Mẫu lịch tuần chỉ dùng để *sinh* buổi học. Sau đó mọi tính toán xung đột, cảnh báo và báo cáo
đều đọc từ `Session`. **Vì sao**: nghỉ lễ, học bù, dạy thay và đổi phòng một buổi là chuyện
thường; mô hình lặp thuần không diễn đạt được. **Đánh đổi**: nhiều bản ghi hơn, cần đồng bộ
tường minh khi sửa mẫu lịch.

### QĐ-03 — Luật nghiệp vụ nằm ở hàm thuần

`lib/domain/` nhận vào ảnh chụp dữ liệu và trả về kết quả, không đọc store, không gọi React.
**Vì sao**: CN3 và CN4 là phần dễ sai nhất và cần chứng minh được bằng kiểm thử; tách thuần
cũng đảm bảo mọi cửa ngõ dùng chung một luật thay vì lặp lại logic trong từng form.

### QĐ-04 — Xuất `.xlsx` bằng SheetJS thay vì CSV

Excel chạy locale tiếng Việt dùng dấu `;` làm dấu phân cách danh sách, nên CSV dấu `,` thường
bị dồn toàn bộ vào một cột dù đã có BOM. `.xlsx` là định dạng nhị phân, không có vấn đề dấu
phân cách hay bảng mã. **Đánh đổi**: thêm một thư viện vào bundle; nạp động (`await import`)
khi người dùng bấm xuất file để không ảnh hưởng lần tải đầu.

### QĐ-05 — Lọc, sắp xếp, phân trang chạy trong bộ nhớ

Toàn bộ dữ liệu đã nằm sẵn trong store. Ở quy mô hàng nghìn bản ghi, lọc trong bộ nhớ cho
phản hồi tức thì theo từng phím gõ (C2) mà không cần chỉ mục. Ô tìm kiếm dùng
`useDeferredValue` của React 19 — giữ input luôn mượt, không cần debounce bằng timer.

### QĐ-06 — Chặn xóa thay vì xóa lan truyền

Tiêu chí nghiệm thu CN1 đòi thông báo lỗi khi xóa hồ sơ có ràng buộc. Xóa lan truyền ngầm
sẽ làm mất dữ liệu đăng ký mà người dùng không biết. Ngoại lệ duy nhất là xóa khóa học,
xóa kèm buổi học và đăng ký của chính nó, và được nêu rõ trong hộp xác nhận.

## 6. Ranh giới không được vượt

- Không tạo `app/api/`, không `route.ts`, không Server Action ghi dữ liệu.
- Không `fetch` tới bất kỳ máy chủ nào ngoài asset tĩnh của chính ứng dụng.
- Component đọc store phải là `"use client"`; trang giữ vai trò vỏ Server Component.
- Không truy cập `window`, `crypto.randomUUID`, `IndexedDB` trong thân Server Component.
