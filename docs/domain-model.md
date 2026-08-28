# Mô hình miền

Nguồn sự thật cho tên thực thể, trường dữ liệu, quan hệ và bất biến.
Luật nghiệp vụ vận hành (xung đột, vòng đời, đăng ký) nằm ở [business-rules.md](./business-rules.md).

## 1. Sơ đồ quan hệ

```mermaid
erDiagram
    STAFF   ||--o{ COURSE   : "phụ trách"
    STAFF   ||--o{ SESSION  : "dạy buổi"
    ROOM    ||--o{ COURSE   : "phòng mặc định"
    ROOM    ||--o{ SESSION  : "diễn ra tại"
    COURSE  ||--o{ SESSION  : "gồm các buổi"
    COURSE  ||--o{ ENROLLMENT : "nhận đăng ký"
    STUDENT ||--o{ ENROLLMENT : "đăng ký"
```

## 2. Thuật ngữ

| Mã nguồn | Giao diện | Ghi chú |
|---|---|---|
| `Staff` | Nhân sự | Gồm giảng viên và nhân viên hành chính |
| `Room` | Phòng học | |
| `Student` | Học viên | |
| `Course` | Khóa học | Thay cho `ClassRecord` ở scaffold hiện tại |
| `Session` | Buổi học | Một lần lên lớp, có ngày cụ thể |
| `Enrollment` | Đăng ký | Nối học viên với khóa học |

## 3. Trường chung

Mọi bản ghi được lưu đều mang:

```ts
type RecordMeta = {
  id: string;        // crypto.randomUUID()
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
};
```

## 4. Thực thể

### 4.1 `Staff` — Nhân sự

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| `code` | string | ✔ | Duy nhất, 2–20 ký tự, chữ HOA/số/gạch |
| `fullName` | string | ✔ | 2–80 ký tự |
| `role` | `"teacher" \| "staff"` | ✔ | Giảng viên / Nhân viên |
| `email` | string | | Rỗng hoặc email hợp lệ |
| `phone` | string | | Rỗng hoặc 10 chữ số bắt đầu bằng `0` |
| `specialties` | string[] | | Kỹ năng giảng dạy |
| `status` | `"active" \| "suspended"` | ✔ | Hoạt động / Tạm ngừng |
| `note` | string | | ≤ 300 ký tự |

Chỉ `role === "teacher"` mới được phân công dạy khóa học hoặc buổi học.

### 4.2 `Room` — Phòng học

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| `code` | string | ✔ | Duy nhất, 1–20 ký tự |
| `name` | string | ✔ | 2–80 ký tự |
| `capacity` | number | ✔ | Số nguyên, 1–500 |
| `location` | string | | Vị trí / tầng, ≤ 80 ký tự |
| `status` | `"active" \| "suspended"` | ✔ | |
| `note` | string | | ≤ 300 ký tự |

### 4.3 `Student` — Học viên

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| `code` | string | ✔ | Duy nhất |
| `fullName` | string | ✔ | 2–80 ký tự |
| `dateOfBirth` | string | | `yyyy-MM-dd`, không ở tương lai |
| `email` | string | | Rỗng hoặc email hợp lệ |
| `phone` | string | | Rỗng hoặc 10 chữ số bắt đầu bằng `0` |
| `status` | `"active" \| "suspended"` | ✔ | |
| `note` | string | | ≤ 300 ký tự |

### 4.4 `Course` — Khóa học

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| `code` | string | ✔ | Duy nhất |
| `name` | string | ✔ | 2–120 ký tự |
| `skill` | string | ✔ | Kỹ năng đào tạo, ≤ 80 ký tự |
| `teacherId` | string | ✔ | Trỏ tới `Staff` có `role = "teacher"` |
| `roomId` | string | ✔ | Phòng mặc định cho các buổi |
| `minStudents` | number | ✔ | ≥ 1, ≤ `maxStudents` |
| `maxStudents` | number | ✔ | ≤ `capacity` của phòng mặc định |
| `startDate` | string | ✔ | `yyyy-MM-dd` |
| `sessionCount` | number | ✔ | 1–200, số buổi cần sinh |
| `weeklyPattern` | `WeeklySlot[]` | ✔ | ≥ 1 khung, mẫu lặp theo tuần |
| `status` | `CourseStatus` | ✔ | Xem §5 |
| `cancelReason` | string | | Chỉ có khi `status = "cancelled"` |
| `note` | string | | ≤ 500 ký tự |

```ts
type WeeklySlot = {
  weekday: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
  startTime: string; // "HH:mm", 24h
  endTime: string;   // "HH:mm", phải > startTime
};
```

`weeklyPattern` chỉ là **mẫu sinh lịch**. Sau khi sinh, `Session` mới là nguồn sự thật —
sửa mẫu không tự động ghi đè các buổi đã tồn tại (xem [business-rules.md](./business-rules.md) §4).

### 4.5 `Session` — Buổi học

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| `courseId` | string | ✔ | |
| `date` | string | ✔ | `yyyy-MM-dd` |
| `startTime` | string | ✔ | `HH:mm` |
| `endTime` | string | ✔ | `HH:mm`, phải > `startTime` |
| `roomId` | string | ✔ | Mặc định lấy từ khóa, đổi được từng buổi |
| `teacherId` | string | ✔ | Mặc định lấy từ khóa, đổi được từng buổi (dạy thay) |
| `status` | `"scheduled" \| "cancelled"` | ✔ | Buổi đã hủy không tính vào xung đột |
| `note` | string | | ≤ 200 ký tự |

Buổi học là đơn vị duy nhất được dùng để tính xung đột lịch.

### 4.6 `Enrollment` — Đăng ký

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| `courseId` | string | ✔ | |
| `studentId` | string | ✔ | |
| `enrolledAt` | string | ✔ | ISO 8601 |
| `status` | `"active" \| "cancelled"` | ✔ | Chỉ `active` tính vào sĩ số |
| `cancelledAt` | string | | Có khi `status = "cancelled"` |

Cặp `(courseId, studentId)` với `status = "active"` là duy nhất.

## 5. Trạng thái khóa học

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> open : Mở tuyển sinh
    draft --> cancelled : Hủy
    open --> running : Khai giảng (đủ sĩ số)
    open --> cancelled : Hủy / tự động hủy do thiếu sĩ số
    running --> completed : Kết thúc buổi cuối
    running --> cancelled : Dừng giữa chừng
    completed --> [*]
    cancelled --> [*]
```

| Mã | Nhãn | Ý nghĩa |
|---|---|---|
| `draft` | Nháp | Đang soạn, chưa nhận đăng ký |
| `open` | Đang tuyển sinh | Nhận đăng ký học viên |
| `running` | Đang diễn ra | Đã khai giảng |
| `completed` | Đã hoàn thành | Qua buổi cuối |
| `cancelled` | Đã hủy | Trạng thái kết thúc, giữ lại để tra cứu |

`completed` và `cancelled` là trạng thái kết thúc, không chuyển tiếp được nữa.

## 6. Bất biến

| # | Bất biến |
|---|---|
| I1 | Mọi khóa `open`, `running`, `completed` phải có ≥ 1 buổi học |
| I2 | Không tồn tại hai buổi học `scheduled` cùng ngày, giao giờ, cùng `roomId` |
| I3 | Không tồn tại hai buổi học `scheduled` cùng ngày, giao giờ, cùng `teacherId` |
| I4 | Với mỗi học viên, không tồn tại hai buổi học `scheduled` giao giờ ở các khóa họ đang đăng ký `active` |
| I5 | Số đăng ký `active` của một khóa ≤ `maxStudents` |
| I6 | `maxStudents` ≤ sức chứa của mọi phòng được dùng trong các buổi của khóa |
| I7 | **Ràng buộc tại thời điểm gán:** mọi phân công giảng viên/phòng **mới** chỉ nhận hồ sơ `status = "active"`. Buổi đã xếp trước đó giữ nguyên khi hồ sơ chuyển `suspended` và được nêu trong cảnh báo tổng quan — xem [business-rules.md](./business-rules.md) §1 |
| I8 | Không có `Enrollment` / `Session` trỏ tới bản ghi đã bị xóa |

I7 **không** phải bất biến cứng trên dữ liệu đã lưu: `business-rules.md` §1 cho phép buổi đã xếp
tồn tại với hồ sơ đã tạm ngừng, và đó là hành vi được cài đặt (`lib/domain/constraints.ts`
`checkAssignable` chỉ chạy khi gán mới; `lib/domain/alerts.ts` sinh cảnh báo "Dùng hồ sơ tạm ngừng").

I6 cũng được giữ theo cả hai chiều: khi sửa khóa (`checkRoomCapacity`) và khi **giảm sức chứa
phòng** đang được dùng (`canChangeRoomCapacity`).

I8 được giữ bằng **kiểm tra ràng buộc trước khi xóa**, không xóa lan truyền — xem [business-rules.md](./business-rules.md) §2.
