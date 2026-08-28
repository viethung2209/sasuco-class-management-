# Luật nghiệp vụ

Đặc tả hành vi cho CN1 (giới hạn & ràng buộc), CN3 (xung đột lịch), CN4 (vòng đời & đăng ký).
Mọi luật ở đây được cài đặt trong `lib/domain/` dưới dạng **hàm thuần**, không phụ thuộc React
hay store, để kiểm thử được độc lập.

## 1. Giới hạn của hồ sơ Tạm ngừng

| Hồ sơ | Khi `status = "suspended"` |
|---|---|
| Giảng viên | Không được chọn cho khóa học mới, buổi học mới, hoặc khi đổi giảng viên. Các buổi đã xếp trước đó vẫn giữ nguyên nhưng bị nêu trong cảnh báo tổng quan. |
| Phòng học | Không được chọn cho khóa/buổi mới. Buổi đã xếp giữ nguyên và bị nêu trong cảnh báo. |
| Học viên | Không được đăng ký khóa mới. Đăng ký đang có vẫn hiệu lực. |

Danh sách lựa chọn trong form phải lọc bỏ bản ghi `suspended`, trừ khi đó là giá trị hiện tại
của bản ghi đang sửa — khi đó hiển thị kèm nhãn `(Tạm ngừng)` và không cho chọn lại sau khi đổi.

**Thông báo khi cố dùng hồ sơ tạm ngừng**

```text
Giảng viên "Nguyễn Văn A" đang tạm ngừng, không thể phân công giảng dạy.
Phòng "P.201" đang tạm ngừng, không thể xếp lịch.
Học viên "Trần Thị B" đang tạm ngừng, không thể đăng ký khóa học.
```

**Thông báo khi chọn sai vai trò hoặc chọn bản ghi không tồn tại**

Kiểm tra `checkAssignable` chạy trước mọi phân công, nên nó cũng phải phát biểu được hai tình
huống còn lại:

```text
Nhân sự "Nguyễn Văn A" không phải giảng viên, không thể phân công giảng dạy.
Không tìm thấy giảng viên được chọn.
Không tìm thấy phòng học được chọn.
Không tìm thấy học viên được chọn.
```

Ngoài ra, mã khóa/mã hồ sơ trùng bị chặn ngay tại cửa ngõ ghi:

```text
Mã "KH-01" đã được sử dụng.
```

## 2. Ràng buộc khi xóa

Xóa luôn được kiểm tra trước. Nếu vướng ràng buộc thì **chặn** và nêu rõ vướng ở đâu.
Không dùng xóa lan truyền ngầm.

| Xóa | Bị chặn khi | Thông báo |
|---|---|---|
| Nhân sự | Là giảng viên của khóa chưa kết thúc, hoặc của buổi học `scheduled` | `Không thể xóa nhân sự "Nguyễn Văn A" vì đang phụ trách 2 khóa học chưa kết thúc: KH-01 (Excel cơ bản), KH-04 (Giao tiếp).` |
| Phòng học | Đang gán cho khóa chưa kết thúc hoặc buổi học `scheduled` | `Không thể xóa phòng "P.201" vì đang được xếp lịch cho 12 buổi học của 2 khóa: KH-01, KH-04.` |
| Học viên | Có đăng ký `active` ở khóa chưa kết thúc | `Không thể xóa học viên "Trần Thị B" vì đang đăng ký 1 khóa học chưa kết thúc: KH-01 (Excel cơ bản).` |
| Khóa học | `status = "running"`, hoặc `status = "open"` và đã có đăng ký `active` | `Không thể xóa khóa học "KH-01 — Excel cơ bản" vì đang diễn ra.` / `... vì đã có 8 học viên đăng ký. Hãy hủy khóa học thay vì xóa.` |
| Buổi học | Buổi đã diễn ra (ngày trước hôm nay) của khóa `running` | `Không thể xóa buổi học đã diễn ra ngày 02/09/2026.` |

**Ràng buộc khi sửa hồ sơ đã được cam kết**

Cùng bản chất với ràng buộc xóa: một bản ghi đang nằm trên thời khóa biểu không được sửa theo
cách làm hỏng chính thời khóa biểu đó.

| Sửa | Bị chặn khi | Thông báo |
|---|---|---|
| Đổi vai trò nhân sự khỏi `teacher` | Là giảng viên của khóa chưa kết thúc, hoặc của buổi học `scheduled` | `Không thể đổi vai trò của nhân sự "Nguyễn Văn A" khỏi Giảng viên vì đang phụ trách 2 khóa học chưa kết thúc: KH-01 (Excel cơ bản), KH-04 (Giao tiếp).` |
| Giảm `capacity` của phòng | Phòng đang phục vụ khóa chưa kết thúc có `maxStudents` lớn hơn sức chứa mới (bất biến I6) | `Không thể giảm sức chứa phòng "P.201" xuống 12 chỗ vì đang phục vụ 1 khóa học chưa kết thúc có sĩ số tối đa lớn hơn: KH-01 (20 học viên).` |

Đổi `status` sang `Tạm ngừng` **không** bị chặn — theo §1, buổi đã xếp giữ nguyên và tình huống
được nêu trong cảnh báo tổng quan.

Khóa `draft`, `cancelled`, `completed` xóa được. Xóa khóa sẽ xóa luôn buổi học và đăng ký thuộc nó
— đây là xóa một tổng thể có chủ đích, được nêu rõ trong hộp xác nhận, khác với xóa lan truyền ngầm.

## 3. Xung đột lịch (CN3)

### 3.1 Định nghĩa giao giờ

Khoảng thời gian là nửa mở `[startTime, endTime)`. Hai buổi cùng ngày giao nhau khi:

```text
A.startTime < B.endTime && B.startTime < A.endTime
```

Chuỗi `"HH:mm"` có đệm số 0 nên so sánh chuỗi tương đương so sánh thời gian.
Buổi có `status = "cancelled"` không tham gia kiểm tra.

### 3.2 Ba loại xung đột

| Loại | Điều kiện |
|---|---|
| **Trùng giảng viên** | Cùng `teacherId`, cùng `date`, giao giờ |
| **Trùng phòng** | Cùng `roomId`, cùng `date`, giao giờ |
| **Trùng lịch học viên** | Học viên có đăng ký `active` ở hai khóa mà hai buổi cùng `date`, giao giờ |

### 3.3 Cửa ngõ bắt buộc kiểm tra

1. Sinh lịch buổi học khi tạo khóa
2. Thêm, sửa, dời một buổi học
3. Đổi giảng viên hoặc phòng của khóa — kiểm tra lại toàn bộ buổi chưa diễn ra
4. Đăng ký học viên — đối chiếu toàn bộ buổi chưa diễn ra của khóa với lịch hiện có của học viên
5. Chuyển khóa từ `draft` sang `open`

Kiểm tra chạy trên **toàn bộ tập buổi học dự kiến sau thay đổi**, so với dữ liệu hiện tại đã
loại trừ chính các bản ghi đang sửa. Khi có xung đột: **không ghi bất kỳ thay đổi nào** — tất cả hoặc không.

### 3.4 Mẫu thông báo

Mỗi xung đột phải nêu **ai** — **ở đâu** — **lúc nào**:

```text
Trùng lịch giảng viên: Nguyễn Văn A đã dạy khóa "KH-04 — Giao tiếp"
tại phòng P.305, Thứ 4 ngày 02/09/2026, 18:00–19:30.

Trùng lịch phòng học: Phòng P.201 đã được khóa "KH-04 — Giao tiếp" sử dụng
Thứ 4 ngày 02/09/2026, 18:00–19:30.

Trùng lịch học viên: Trần Thị B đã có buổi học của khóa "KH-04 — Giao tiếp"
tại phòng P.305, Thứ 4 ngày 02/09/2026, 18:00–19:30.
```

Khi có nhiều xung đột: hiển thị 5 dòng đầu kèm `và N xung đột khác.`
Danh sách xung đột phải đọc được hết trong dialog hoặc khối lỗi của form, không chỉ nằm trong toast.

## 4. Sinh và chỉnh sửa lịch buổi học

**Sinh lịch** từ `startDate`, `weeklyPattern`, `sessionCount`:

1. Duyệt từng ngày kể từ `startDate`.
2. Nếu thứ của ngày khớp một `WeeklySlot`, tạo một `Session` với khung giờ của slot;
   `roomId` và `teacherId` lấy từ khóa.
3. Dừng khi đủ `sessionCount` buổi. Giới hạn quét tối đa 730 ngày để tránh vòng lặp vô hạn.
4. Chạy kiểm tra xung đột trên toàn bộ tập vừa sinh, kể cả xung đột giữa các buổi trong cùng khóa.
5. Chỉ ghi khi không còn xung đột nào.

**Sửa mẫu lịch của khóa đã có buổi**: người dùng phải chọn rõ *Giữ lịch hiện tại* hay
*Sinh lại toàn bộ buổi chưa diễn ra*. Không bao giờ ghi đè ngầm.

## 5. Vòng đời khóa học (CN4)

### 5.1 Điều kiện chuyển trạng thái

| Chuyển | Điều kiện | Kích hoạt |
|---|---|---|
| `draft` → `open` | Có ≥ 1 buổi học; giảng viên và phòng đều `active`; không xung đột | Thủ công |
| `open` → `running` | Đã tới hoặc qua ngày buổi đầu; đăng ký `active` ≥ `minStudents` | Tự động, hoặc thủ công "Khai giảng" khi đã đủ sĩ số |
| `open` → `cancelled` | Đã tới hoặc qua ngày buổi đầu; đăng ký `active` < `minStudents` | **Tự động** |
| `draft`/`open` → `cancelled` | Bất kỳ lúc nào | Thủ công, bắt buộc nhập lý do |
| `running` → `completed` | Đã qua ngày buổi cuối `scheduled` | Tự động, hoặc thủ công |
| `running` → `cancelled` | Bất kỳ lúc nào | Thủ công, bắt buộc nhập lý do |

Mọi chuyển trạng thái khác bị chặn:
`Không thể chuyển khóa học từ "Đã hoàn thành" sang "Đang tuyển sinh".`

**Thông báo khi tiền điều kiện chưa đạt**

```text
Khóa học chưa có buổi học nào, không thể mở tuyển sinh.
Khóa học chưa có buổi học nào, không thể khai giảng.
Chưa tới ngày khai giảng 02/09/2026, không thể chuyển sang "Đang diễn ra".
Khóa học "KH-01" chỉ có 3/8 học viên đăng ký, chưa đạt sĩ số tối thiểu.
Khóa học "KH-01" còn buổi học chưa diễn ra ngày 02/09/2026, không thể hoàn thành.
Vui lòng nhập lý do hủy khóa học.
```

**Thông báo khi không tìm thấy bản ghi**

```text
Không tìm thấy khóa học.
Không tìm thấy buổi học.
Không tìm thấy nhân sự.
Không tìm thấy phòng học.
Không tìm thấy học viên.
Không tìm thấy đăng ký.
```

Dạng "cần cập nhật" dùng cho cửa ngõ sửa: `Không tìm thấy khóa học cần cập nhật.`

**Sinh lịch không ra buổi nào**

```text
Không sinh được buổi học nào từ mẫu lịch đã nhập. Hãy kiểm tra ngày khai giảng và khung giờ trong tuần.
```

### 5.2 Xử lý tự động

Hàm thuần `evaluateCourseLifecycle(state, now)` trả về danh sách chuyển trạng thái cần áp dụng.
Được gọi tại:

- Ngay sau khi store hydrate xong
- Khi cửa sổ trình duyệt được focus trở lại

Khi tự động hủy do thiếu sĩ số, ghi `cancelReason`:

```text
Tự động hủy ngày 02/09/2026: chỉ có 3/8 học viên đăng ký, không đạt sĩ số tối thiểu.
```

Các khóa vừa bị tự động chuyển trạng thái được báo bằng toast và xuất hiện trong khối cảnh báo
ở màn hình tổng quan.

### 5.3 Đăng ký học viên

Đăng ký bị từ chối, kèm thông báo tương ứng, khi:

| Lý do | Thông báo |
|---|---|
| Khóa không ở trạng thái `open` | `Khóa học "KH-01" đang ở trạng thái "Đang diễn ra", không nhận đăng ký.` |
| Học viên `suspended` | `Học viên "Trần Thị B" đang tạm ngừng, không thể đăng ký khóa học.` |
| Đã đăng ký rồi | `Học viên "Trần Thị B" đã đăng ký khóa học này.` |
| Đủ sĩ số tối đa | `Khóa học "KH-01" đã đủ 20/20 học viên.` |
| Trùng lịch cá nhân | Mẫu "Trùng lịch học viên" ở §3.4 |

Hủy đăng ký bị từ chối khi:

```text
Đăng ký này đã được hủy.
Khóa học "KH-01" đã hoàn thành, không thể hủy đăng ký.
```

Hủy buổi học bị từ chối khi: `Buổi học này đã được hủy.`

**Hủy đăng ký**: cho phép khi khóa chưa `completed`. Đặt `status = "cancelled"`, ghi `cancelledAt`,
giữ lại bản ghi để tra cứu. Sĩ số chỉ đếm đăng ký `active`.

## 6. Cảnh báo ở màn hình tổng quan (CN5)

| Mức | Cảnh báo | Điều kiện |
|---|---|---|
| Nguy hiểm | Nguy cơ hủy khóa | Khóa `open`, buổi đầu trong ≤ 7 ngày, đăng ký `active` < `minStudents` |
| Nguy hiểm | Dùng hồ sơ tạm ngừng | Khóa chưa kết thúc có buổi `scheduled` gán giảng viên hoặc phòng `suspended` |
| Cảnh báo | Chưa có lịch | Khóa `open` mà không có buổi `scheduled` |
| Cảnh báo | Sắp đầy chỗ | Khóa `open` có đăng ký `active` ≥ 90% `maxStudents` |
| Thông tin | Buổi học hôm nay / ngày mai | Có buổi `scheduled` trong 48 giờ tới |

Mỗi dòng cảnh báo có liên kết dẫn tới khóa học hoặc hồ sơ liên quan.
