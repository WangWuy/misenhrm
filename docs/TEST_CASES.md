# HƯỚNG DẪN KIỂM THỬ HỆ THỐNG MISENHR
## Dành cho người dùng không chuyên kỹ thuật

> **Lưu ý trước khi bắt đầu:**
> - Đọc kỹ từng bước trước khi thực hiện
> - Ghi lại kết quả: "Đạt" (✅) hoặc "Không đạt" (❌)
> - Nếu có lỗi, chụp ảnh màn hình và ghi chú lại
> - Thực hiện theo đúng thứ tự từ trên xuống

---

## MỤC LỤC

1. [Chuẩn bị kiểm thử](#1-chuẩn-bị-kiểm-thử)
2. [Đăng nhập & Đăng xuất](#2-đăng-nhập--đăng-xuất)
3. [Trang Tổng Quan (Dashboard)](#3-trang-tổng-quan-dashboard)
4. [Quản Lý Nhân Viên](#4-quản-lý-nhân-viên)
5. [Quản Lý Chấm Công](#5-quản-lý-chấm-công)
6. [Quản Lý Ca Làm Việc (Cài Đặt)](#6-quản-lý-ca-làm-việc-cài-đặt)
7. [Quản Lý Thiết Bị](#7-quản-lý-thiết-bị)
8. [Hồ Sơ Cá Nhân](#8-hồ-sơ-cá-nhân)
9. [Thông Báo](#9-thông-báo)
10. [Kiểm Thử Phân Quyền](#10-kiểm-thử-phân-quyền)

---

## 1. CHUẨN BỊ KIỂM THỬ

### Thông tin tài khoản kiểm thử

| Vai trò | Email | Mật khẩu |
|---------|-------|----------|
| Quản lý (Manager) | admin@misen.vn | _(hỏi người phụ trách)_ |
| Nhân viên (Employee) | nhanvien@misen.vn | _(hỏi người phụ trách)_ |

### Môi trường kiểm thử

- **Trình duyệt được hỗ trợ:** Google Chrome, Microsoft Edge, Firefox (phiên bản mới nhất)
- **Địa chỉ website:** `http://localhost:3000` _(hoặc địa chỉ được cung cấp)_
- **Màn hình tối thiểu:** 1280 x 720 pixels

### Ký hiệu sử dụng trong tài liệu

| Ký hiệu | Ý nghĩa |
|---------|---------|
| ✅ Đạt | Tính năng hoạt động đúng như mong đợi |
| ❌ Không đạt | Tính năng không hoạt động đúng |
| ⚠️ Cần xem xét | Kết quả không rõ ràng, cần kiểm tra thêm |
| 🖊️ Ghi chú | Điền vào kết quả thực tế |

---

## 2. ĐĂNG NHẬP & ĐĂNG XUẤT

### TC-001: Đăng nhập thành công với tài khoản Quản lý

**Mục tiêu:** Kiểm tra Quản lý có thể đăng nhập vào hệ thống

**Bước thực hiện:**

1. Mở trình duyệt và truy cập địa chỉ website
2. Kiểm tra màn hình hiển thị trang đăng nhập (có ô nhập Email và Mật khẩu)
3. Nhập vào ô **Email:** `admin@misen.vn`
4. Nhập vào ô **Mật khẩu:** _(mật khẩu được cấp)_
5. Nhấn nút **"Đăng nhập"**

**Kết quả mong đợi:**
- Hệ thống chuyển sang trang **Tổng quan (Dashboard)**
- Thấy tên người dùng hoặc ảnh đại diện ở góc trên bên phải
- Thấy menu điều hướng bên trái với các mục: Dashboard, Chấm công, Nhân viên, Thiết bị, Cài đặt

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-002: Đăng nhập thành công với tài khoản Nhân viên

**Mục tiêu:** Kiểm tra Nhân viên có thể đăng nhập vào hệ thống

**Bước thực hiện:**

1. Mở trình duyệt và truy cập địa chỉ website
2. Nhập vào ô **Email:** `nhanvien@misen.vn`
3. Nhập vào ô **Mật khẩu:** _(mật khẩu được cấp)_
4. Nhấn nút **"Đăng nhập"**

**Kết quả mong đợi:**
- Hệ thống chuyển sang trang **Tổng quan (Dashboard)**
- Menu bên trái **không có** các mục: Nhân viên, Thiết bị, Cài đặt
- Chỉ thấy menu: Dashboard, Chấm công, Hồ sơ

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-003: Đăng nhập với email sai

**Mục tiêu:** Kiểm tra hệ thống xử lý khi nhập sai email

**Bước thực hiện:**

1. Truy cập trang đăng nhập
2. Nhập vào ô **Email:** `saiemail@abc.com`
3. Nhập vào ô **Mật khẩu:** bất kỳ
4. Nhấn nút **"Đăng nhập"**

**Kết quả mong đợi:**
- Hệ thống **không** cho đăng nhập
- Hiển thị thông báo lỗi (ví dụ: "Email hoặc mật khẩu không đúng")
- Vẫn ở lại trang đăng nhập

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-004: Đăng nhập với mật khẩu sai

**Mục tiêu:** Kiểm tra hệ thống xử lý khi nhập sai mật khẩu

**Bước thực hiện:**

1. Truy cập trang đăng nhập
2. Nhập vào ô **Email:** `admin@misen.vn` (email đúng)
3. Nhập vào ô **Mật khẩu:** `saimatkhau123`
4. Nhấn nút **"Đăng nhập"**

**Kết quả mong đợi:**
- Hệ thống **không** cho đăng nhập
- Hiển thị thông báo lỗi
- Vẫn ở lại trang đăng nhập

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-005: Đăng nhập để trống các ô

**Mục tiêu:** Kiểm tra hệ thống xử lý khi không nhập thông tin

**Bước thực hiện:**

1. Truy cập trang đăng nhập
2. Để trống cả hai ô Email và Mật khẩu
3. Nhấn nút **"Đăng nhập"**

**Kết quả mong đợi:**
- Hệ thống **không** cho đăng nhập
- Hiển thị thông báo yêu cầu nhập thông tin

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-006: Chức năng "Ghi nhớ tài khoản"

**Mục tiêu:** Kiểm tra hệ thống ghi nhớ thông tin đăng nhập

**Bước thực hiện:**

1. Truy cập trang đăng nhập
2. Nhập email và mật khẩu đúng
3. **Tích chọn** ô "Ghi nhớ tài khoản"
4. Nhấn **"Đăng nhập"** (đăng nhập thành công)
5. Đăng xuất khỏi hệ thống
6. Quay lại trang đăng nhập

**Kết quả mong đợi:**
- Ô Email đã được điền sẵn thông tin từ lần đăng nhập trước

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-007: Đăng xuất khỏi hệ thống

**Mục tiêu:** Kiểm tra chức năng đăng xuất

**Điều kiện:** Đã đăng nhập vào hệ thống

**Bước thực hiện:**

1. Nhấn vào **ảnh đại diện** hoặc **tên người dùng** ở góc trên bên phải
2. Tìm và nhấn nút **"Đăng xuất"**

**Kết quả mong đợi:**
- Hệ thống chuyển về trang đăng nhập
- Không thể truy cập các trang nội dung nếu gõ địa chỉ trực tiếp vào trình duyệt

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## 3. TRANG TỔNG QUAN (DASHBOARD)

> **Yêu cầu:** Đăng nhập bằng tài khoản Quản lý trước khi thực hiện

### TC-008: Xem tổng quan chấm công hôm nay

**Mục tiêu:** Kiểm tra trang Dashboard hiển thị đầy đủ thông tin

**Bước thực hiện:**

1. Sau khi đăng nhập, nhấn vào **"Dashboard"** trong menu bên trái (hoặc đã ở trang này)
2. Quan sát màn hình

**Kết quả mong đợi:**
- Thấy các ô thống kê (thẻ số liệu) bao gồm:
  - Tổng số nhân viên
  - Số người có mặt hôm nay
  - Số người vắng
  - Số người đến trễ
  - Số người chưa chấm ra
  - Số người nghỉ phép
- Thấy biểu đồ tròn (donut chart) phân bổ tình trạng
- Thấy danh sách cảnh báo (nếu có người trễ, vắng, thiếu checkout)
- Thấy bảng chi tiết danh sách nhân viên và tình trạng hôm nay

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-009: Xem Dashboard với tài khoản Nhân viên

**Mục tiêu:** Kiểm tra Nhân viên chỉ xem được thông tin phù hợp

**Bước thực hiện:**

1. Đăng xuất (nếu đang đăng nhập bằng Quản lý)
2. Đăng nhập bằng tài khoản Nhân viên
3. Xem trang Dashboard

**Kết quả mong đợi:**
- Dashboard hiển thị được (không bị lỗi)
- Thông tin hiển thị có thể khác với tài khoản Quản lý

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## 4. QUẢN LÝ NHÂN VIÊN

> **Yêu cầu:** Đăng nhập bằng tài khoản Quản lý

### TC-010: Xem danh sách nhân viên

**Mục tiêu:** Kiểm tra trang danh sách nhân viên hiển thị đúng

**Bước thực hiện:**

1. Nhấn vào **"Nhân viên"** trong menu bên trái
2. Quan sát trang danh sách

**Kết quả mong đợi:**
- Trang hiển thị bảng danh sách nhân viên
- Mỗi nhân viên có các thông tin: Mã NV, Họ tên, Email, Chức vụ, Vân tay ID, Vai trò, Trạng thái
- Nhân viên chưa gán vân tay hiển thị "Chưa gán"
- Có ô tìm kiếm ở phía trên (placeholder: "Tìm theo tên, email, mã NV...")
- Có nút **"➕ Thêm nhân viên"** ở góc trên bên phải

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-011: Tìm kiếm nhân viên

**Mục tiêu:** Kiểm tra chức năng tìm kiếm nhân viên

**Điều kiện:** Đang ở trang Nhân viên, có ít nhất 1 nhân viên trong hệ thống

**Bước thực hiện:**

1. Nhấn vào ô **Tìm kiếm** ở phía trên danh sách
2. Gõ tên hoặc email của một nhân viên bạn biết (ví dụ: một phần tên như "Nguyen")
3. Quan sát kết quả

**Kết quả mong đợi:**
- Danh sách lọc lại chỉ hiện các nhân viên có tên/email khớp với từ đã tìm
- Nếu không tìm thấy ai, hiển thị thông báo "Không có kết quả"

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-012: Thêm nhân viên mới

**Mục tiêu:** Kiểm tra chức năng tạo mới nhân viên

**Bước thực hiện:**

1. Nhấn nút **"➕ Thêm nhân viên"** ở góc trên bên phải
2. Một modal (cửa sổ phủ) xuất hiện với tiêu đề **"Thêm nhân viên mới"** và phụ đề **"Điền thông tin nhân viên"**
3. Kiểm tra form chia thành **3 nhóm** (section):
   - **"Thông tin cơ bản"**: Họ tên*, Email*, Mật khẩu*, Số điện thoại, Mã nhân viên
   - **"Công việc"**: Chức vụ, Vai trò hệ thống (dropdown), Ngày vào làm
   - **"Chấm công"**: Fingerprint / Staff ID
4. Điền thông tin:
   - **Họ tên:** `Nguyễn Văn Test`
   - **Email:** `test.nv@misen.vn`
   - **Mật khẩu:** `Matkhau@123`
   - **Số điện thoại:** `0901234567`
   - **Mã nhân viên:** `NV001` (hoặc để trống)
   - **Chức vụ:** `Nhân viên kinh doanh`
   - **Vai trò hệ thống:** Chọn `Nhân viên` (mặc định đã chọn sẵn)
   - **Ngày vào làm:** chọn ngày hôm nay (hoặc để trống)
   - **Fingerprint / Staff ID:** để trống (gán sau khi có máy chấm công)
5. Nhấn nút **"➕ Tạo mới"**

**Kết quả mong đợi:**
- Thông báo thành công xuất hiện
- Modal đóng lại
- Nhân viên mới `Nguyễn Văn Test` xuất hiện trong danh sách
- Cột "Vân tay ID" của nhân viên mới hiển thị "Chưa gán"

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-013: Thêm nhân viên với email đã tồn tại

**Mục tiêu:** Kiểm tra hệ thống không cho phép email trùng lặp

**Bước thực hiện:**

1. Nhấn nút **"Thêm nhân viên"**
2. Điền thông tin với **Email** của một nhân viên đã có trong hệ thống
3. Điền đầy đủ các thông tin khác
4. Nhấn nút **"Lưu"**

**Kết quả mong đợi:**
- Hệ thống **không** tạo mới nhân viên
- Hiển thị thông báo lỗi (ví dụ: "Email đã tồn tại trong hệ thống")

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-014: Thêm nhân viên thiếu thông tin bắt buộc

**Mục tiêu:** Kiểm tra hệ thống yêu cầu nhập đầy đủ thông tin

**Bước thực hiện:**

1. Nhấn nút **"➕ Thêm nhân viên"**
2. **Để trống** ô Họ tên (trường bắt buộc)
3. Điền Email và Mật khẩu
4. Nhấn nút **"➕ Tạo mới"**

**Kết quả mong đợi:**
- Hệ thống **không** tạo mới
- Hiển thị thông báo lỗi dưới ô Họ tên: **"Họ tên là bắt buộc"**
- Thử tương tự với Email trống → hiện **"Email là bắt buộc"**
- Thử tương tự với Mật khẩu trống → hiện **"Mật khẩu là bắt buộc khi tạo mới"**
- Thử nhập mật khẩu dưới 8 ký tự → hiện **"Mật khẩu tối thiểu 8 ký tự"**

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-015: Chỉnh sửa thông tin nhân viên

**Mục tiêu:** Kiểm tra chức năng cập nhật thông tin nhân viên

**Điều kiện:** Có nhân viên `Nguyễn Văn Test` đã tạo ở TC-012

**Bước thực hiện:**

1. Trong danh sách nhân viên, **nhấn vào dòng** nhân viên `Nguyễn Văn Test`
2. Modal chỉnh sửa xuất hiện với tiêu đề **"Chỉnh sửa nhân viên"** và phụ đề hiển thị ID
3. Kiểm tra form giống form thêm mới nhưng:
   - Các trường đã điền sẵn thông tin hiện tại
   - Ô mật khẩu đổi nhãn thành **"Mật khẩu mới"** với gợi ý **"Để trống nếu không đổi mật khẩu"**
   - Ở cuối modal có thêm nút **"🗑️ Xóa"** và **"📤 Nghỉ việc"**
4. Thay đổi **Chức vụ** thành `Trưởng nhóm kinh doanh`
5. Nhấn nút **"💾 Cập nhật"**

**Kết quả mong đợi:**
- Thông báo thành công xuất hiện
- Modal đóng lại
- Thông tin chức vụ cập nhật đúng trong danh sách

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-016: Đánh dấu nhân viên nghỉ việc

**Mục tiêu:** Kiểm tra chức năng đánh dấu nhân viên đã nghỉ việc

**Điều kiện:** Có nhân viên `Nguyễn Văn Test`

**Bước thực hiện:**

1. Nhấn vào dòng nhân viên `Nguyễn Văn Test` trong danh sách để mở modal chỉnh sửa
2. Ở cuối modal (footer bên trái), nhấn nút **"📤 Nghỉ việc"**
3. Một hộp thoại xác nhận xuất hiện với nội dung: **"Nhân viên sẽ bị đánh dấu nghỉ việc và tạm khóa tài khoản"**
4. Nhấn nút **"Xác nhận nghỉ việc"**

**Kết quả mong đợi:**
- Thông báo thành công
- Modal đóng lại
- Trạng thái nhân viên trong danh sách chuyển sang **"Nghỉ việc"** (badge màu khác)
- Nhân viên vẫn hiển thị trong danh sách nhưng được đánh dấu khác biệt

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-017: Xóa nhân viên

**Mục tiêu:** Kiểm tra chức năng xóa nhân viên khỏi hệ thống

**Điều kiện:** Có nhân viên test (tạo mới 1 nhân viên tạm nếu cần)

**Bước thực hiện:**

1. Nhấn vào dòng nhân viên muốn xóa trong danh sách để mở modal chỉnh sửa
2. Ở cuối modal (footer bên trái), nhấn nút **"🗑️ Xóa"**
3. Một hộp thoại xác nhận xuất hiện: **"Nhân viên sẽ bị xóa khỏi hệ thống. Hành động này không thể hoàn tác."**
4. Nhấn nút **"Xóa"** để xác nhận

**Kết quả mong đợi:**
- Thông báo xóa thành công
- Modal đóng lại
- Nhân viên biến mất khỏi danh sách

> **Lưu ý:** Nút xóa chỉ hiển thị khi tài khoản có quyền xóa nhân viên.

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## 5. QUẢN LÝ CHẤM CÔNG

> **Yêu cầu:** Đăng nhập bằng tài khoản Quản lý

### TC-018: Xem bảng công tháng (Timesheet)

**Mục tiêu:** Kiểm tra trang chấm công hiển thị đúng bảng công tháng

**Bước thực hiện:**

1. Nhấn vào **"Chấm công"** trong menu bên trái
2. Đảm bảo đang ở tab **"Bảng công"** (Timesheet)
3. Quan sát màn hình

**Kết quả mong đợi:**
- Hiển thị bảng công với các cột là các ngày trong tháng
- Mỗi hàng là một nhân viên
- Mỗi ô hiển thị trạng thái (có mặt, vắng, trễ, v.v.)
- Có bộ lọc tháng để chuyển sang tháng khác
- Có ô tìm kiếm tên nhân viên

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-019: Chuyển sang xem tháng khác

**Mục tiêu:** Kiểm tra chức năng lọc theo tháng

**Điều kiện:** Đang ở trang Chấm công

**Bước thực hiện:**

1. Tìm bộ chọn tháng (thường hiển thị dạng "Tháng 3, 2026" hoặc tương tự)
2. Nhấn nút mũi tên **"<"** để lùi về tháng trước
3. Quan sát bảng công thay đổi

**Kết quả mong đợi:**
- Bảng công cập nhật hiển thị dữ liệu của tháng được chọn
- Tiêu đề tháng thay đổi tương ứng

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-020: Xem lịch ca làm việc (Schedule Board)

**Mục tiêu:** Kiểm tra tab lịch ca hiển thị đúng

**Bước thực hiện:**

1. Ở trang Chấm công, nhấn vào tab **"Lịch ca"** (Schedule Board)
2. Quan sát màn hình

**Kết quả mong đợi:**
- Hiển thị lịch theo dạng lưới tháng
- Có thể phân biệt ngày làm việc và ngày nghỉ
- Mỗi nhân viên có một hàng riêng

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-021: Xem chi tiết chấm công của một ngày

**Mục tiêu:** Kiểm tra chức năng xem chi tiết chấm công

**Điều kiện:** Có dữ liệu chấm công trong bảng công

**Bước thực hiện:**

1. Ở bảng công (Timesheet), tìm một ô có dữ liệu chấm công (ô có màu, giờ vào/ra)
2. Nhấn vào ô đó
3. Một cửa sổ modal xuất hiện

**Kết quả mong đợi:**
- **Header:** Hiển thị tên nhân viên + ngày (thứ, ngày/tháng/năm)
- **Badge trạng thái:** ✅ Có mặt / ⏰ Đi trễ / ❌ Vắng mặt / ⚠️ Thiếu checkout / 🌿 Ngày nghỉ
- **"Lịch làm áp dụng":** Card hiển thị tên ca, nguồn ca (mặc định/gán/tùy chỉnh), khung giờ làm, giờ nghỉ trưa, tổng giờ ca
- **Thông tin chấm công:** Check-in, Check-out, Tổng thời gian (hiển thị dạng "X tiếng Y phút")
- Nếu đăng nhập Quản lý: thấy thêm khu vực **"Sửa giờ công"** với ô nhập giờ và **"Lý do chỉnh công"**
- Nếu đăng nhập Nhân viên: chỉ xem thông tin, **không** có form sửa

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-022: Chỉnh sửa giờ vào của nhân viên

**Mục tiêu:** Kiểm tra Quản lý có thể sửa giờ vào của nhân viên

**Điều kiện:** Đăng nhập Quản lý, có dữ liệu chấm công, đang mở modal chi tiết ngày (TC-021)

**Bước thực hiện:**

1. Trong modal chi tiết, ở phần **"Sửa giờ công"**, tìm ô **"Check-in"** (input dạng time picker)
2. Nhấn vào ô → bộ chọn giờ xuất hiện
3. Thay đổi thành giờ vào mới (ví dụ: `08:05`)
4. Nhấn nút **"Lưu chỉnh công"**

**Kết quả mong đợi:**
- Thông báo cập nhật thành công
- Modal đóng lại, bảng công tự động tải lại
- Giờ vào thay đổi đúng trong ô tương ứng trên bảng công
- Trạng thái và màu ô tự động tính lại (ví dụ: vào lúc 08:05 so với ca 08:00 → chuyển thành "Đi trễ")

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-023: Chỉnh sửa giờ ra của nhân viên

**Mục tiêu:** Kiểm tra Quản lý có thể sửa giờ ra của nhân viên

**Bước thực hiện:**

1. Mở modal chi tiết của một ngày có dữ liệu chấm công (nhấn vào ô trên bảng)
2. Ở phần **"Sửa giờ công"**, tìm ô **"Check-out"** (input dạng time picker)
3. Thay đổi thành giờ ra mới (ví dụ: `17:30`)
4. Nhấn nút **"Lưu chỉnh công"**

**Kết quả mong đợi:**
- Thông báo thành công, modal đóng lại
- Giờ ra cập nhật đúng trên bảng công
- Tổng giờ làm tự động tính lại

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-024: Thêm lý do chỉnh công

**Mục tiêu:** Kiểm tra chức năng ghi lý do khi chỉnh sửa giờ công

**Bước thực hiện:**

1. Mở modal chi tiết của một ngày (đăng nhập Quản lý)
2. Ở phần **"Sửa giờ công"**, tìm ô **"Lý do chỉnh công"** (textarea)
3. Nhập nội dung: `Thiết bị không nhận checkout lúc 17:42`
4. (Có thể kết hợp chỉnh giờ Check-in/Check-out cùng lúc)
5. Nhấn **"Lưu chỉnh công"**

**Kết quả mong đợi:**
- Chỉnh công được lưu thành công kèm lý do

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-025: Đồng bộ chấm công từ thiết bị

**Mục tiêu:** Kiểm tra chức năng đồng bộ dữ liệu từ máy chấm công

> **Lưu ý:** Chỉ thực hiện nếu có kết nối với thiết bị máy chấm công

**Bước thực hiện:**

1. Ở trang Chấm công, tìm nút **"Đồng bộ"** hoặc **"Sync"**
2. Nhấn vào nút đó
3. Chờ đợi quá trình đồng bộ hoàn tất

**Kết quả mong đợi:**
- Hiển thị trạng thái đang đồng bộ (loading)
- Sau khi hoàn tất: thông báo thành công với số bản ghi được cập nhật
- Dữ liệu chấm công cập nhật mới trong bảng

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt  [ ] ⚠️ Bỏ qua (không có thiết bị)

---

### TC-026: Xuất bảng công ra file Excel

**Mục tiêu:** Kiểm tra chức năng xuất file Excel

**Bước thực hiện:**

1. Ở trang Chấm công, chọn tháng muốn xuất (ví dụ: tháng hiện tại)
2. Tìm nút **"Xuất Excel"** hoặc **"Export"**
3. Nhấn vào nút đó

**Kết quả mong đợi:**
- Trình duyệt tự động tải xuống file Excel
- Tên file dạng: `bang-cong-2026-03.xlsx` (hoặc tương tự)
- Mở file Excel: thấy bảng công với các cột ngày và hàng nhân viên

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-027: Nhân viên xem bảng chấm công của bản thân

**Mục tiêu:** Kiểm tra nhân viên thấy bảng chấm công dạng grid theo ngày (giống quản lý)

**Bước thực hiện:**

1. Đăng xuất và đăng nhập bằng tài khoản Nhân viên
2. Nhấn vào **"Chấm công"** trong menu
3. Kiểm tra có thấy 2 tab: **"Chấm công"** và **"Lịch làm"** ở đầu trang
4. Tab **"Chấm công"** đang được chọn mặc định — quan sát bảng hiển thị

**Kết quả mong đợi:**
- Thấy 2 tab: **"Chấm công"** và **"Lịch làm"** (không có nút "Xem lịch làm" hay panel danh sách nhân viên)
- Bảng chấm công hiển thị dạng **grid ngang theo ngày** (giống bảng của quản lý)
- Mỗi cột là một ngày trong tháng, có nhãn thứ (T2–CN)
- Ô có dữ liệu hiển thị giờ vào/ra và tổng giờ, có màu theo trạng thái
- Nhấn vào ô có dữ liệu mở chi tiết ngày
- Cuối bảng có cột tổng ngày công và tổng thời gian
- Chỉ thấy dữ liệu của chính mình (1 hàng)

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-027b: Nhân viên xem lịch làm của bản thân (chỉ xem)

**Mục tiêu:** Kiểm tra nhân viên thấy bảng lịch ca dạng grid theo ngày, không thể chỉnh sửa

**Điều kiện:** Đang đăng nhập bằng tài khoản Nhân viên, đang ở trang Chấm công

**Bước thực hiện:**

1. Nhấn vào tab **"Lịch làm"**
2. Quan sát bảng lịch ca hiển thị theo tháng
3. Thử nhấn vào một ô ngày bất kỳ trong bảng
4. Quan sát — không có drawer/popup chỉnh sửa xuất hiện

**Kết quả mong đợi:**
- Bảng lịch ca hiển thị dạng **grid ngang theo ngày** (giống bảng Lịch làm của quản lý)
- Mỗi ô ngày hiển thị ca được gán (tên ca, giờ làm) với màu tương ứng
- Ngày nghỉ hiển thị "Off" với nền xám
- Nhấn vào ô ngày **không** mở drawer chỉnh sửa
- Có thể đổi tháng bằng bộ lọc tháng ở đầu trang

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## 6. QUẢN LÝ CA LÀM VIỆC (CÀI ĐẶT)

> **Yêu cầu:** Đăng nhập bằng tài khoản Quản lý

### TC-028: Xem danh sách ca làm việc

**Mục tiêu:** Kiểm tra trang Cài đặt hiển thị danh sách ca làm việc

**Bước thực hiện:**

1. Nhấn vào **"Cài đặt"** trong menu bên trái
2. Quan sát trang hiển thị

**Kết quả mong đợi:**
- Thấy danh sách các ca làm việc đang có
- Mỗi ca có thông tin: Tên ca, Giờ bắt đầu, Giờ kết thúc
- Có nút **"Thêm ca mới"**

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-029: Tạo ca làm việc mới

**Mục tiêu:** Kiểm tra chức năng tạo ca làm việc

**Bước thực hiện:**

1. Nhấn nút **"Thêm ca mới"**
2. Điền thông tin:
   - **Tên ca:** `Ca Sáng Sớm`
   - **Giờ bắt đầu:** `07:00`
   - **Giờ kết thúc:** `15:00`
   - **Giờ nghỉ trưa (bắt đầu):** `11:30`
   - **Giờ nghỉ trưa (kết thúc):** `12:30`
   - **Thời gian linh động (vào):** `15` (phút)
3. Nhấn **"Lưu"**

**Kết quả mong đợi:**
- Thông báo tạo ca thành công
- Ca `Ca Sáng Sớm` xuất hiện trong danh sách

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-030: Chỉnh sửa ca làm việc

**Mục tiêu:** Kiểm tra chức năng chỉnh sửa ca làm việc

**Điều kiện:** Có ca `Ca Sáng Sớm` đã tạo ở TC-029

**Bước thực hiện:**

1. Tìm ca `Ca Sáng Sớm` trong danh sách
2. Nhấn biểu tượng **chỉnh sửa** (bút chì) hoặc nhấn vào ca đó
3. Thay đổi **Giờ bắt đầu** thành `06:30`
4. Nhấn **"Lưu"**

**Kết quả mong đợi:**
- Thông báo cập nhật thành công
- Giờ bắt đầu ca cập nhật thành `06:30`

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-031: Gán ca làm việc cho nhân viên

**Mục tiêu:** Kiểm tra chức năng gán ca cho nhân viên

**Bước thực hiện:**

1. Ở trang Chấm công → tab **"Lịch ca"** (Schedule Board)
2. Tìm nhân viên muốn gán ca
3. Nhấn vào một ngày trên hàng của nhân viên đó
4. Chọn ca muốn gán (ví dụ: `Ca Sáng Sớm`)
5. Nhấn **"Lưu"** hoặc xác nhận

**Kết quả mong đợi:**
- Ca được gán hiển thị trên lịch của nhân viên cho ngày đó
- Trạng thái chấm công của ngày đó có thể thay đổi theo ca mới

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-032: Đánh dấu ngày nghỉ cho nhân viên

**Mục tiêu:** Kiểm tra chức năng đánh dấu ngày nghỉ

**Bước thực hiện:**

1. Ở tab **"Lịch ca"**, tìm nhân viên muốn đánh dấu nghỉ
2. Nhấn vào một ngày trên hàng nhân viên đó
3. Chọn tùy chọn **"Ngày nghỉ"** hoặc **"Day Off"**
4. Xác nhận

**Kết quả mong đợi:**
- Ngày đó được đánh dấu là ngày nghỉ (màu sắc khác biệt)
- Trạng thái chấm công của ngày đó chuyển sang "Ngày nghỉ"

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-033: Xóa ca làm việc

**Mục tiêu:** Kiểm tra chức năng xóa ca làm việc

**Điều kiện:** Có ca `Ca Sáng Sớm`

**Bước thực hiện:**

1. Ở trang **Cài đặt**, tìm ca `Ca Sáng Sớm`
2. Nhấn biểu tượng **xóa** (thùng rác)
3. Xác nhận xóa khi có hộp thoại hỏi

**Kết quả mong đợi:**
- Thông báo xóa thành công
- Ca `Ca Sáng Sớm` biến mất khỏi danh sách

**Lưu ý:** Nếu ca đang được gán cho nhân viên, hệ thống có thể báo lỗi không cho xóa.

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## 7. QUẢN LÝ THIẾT BỊ

> **Yêu cầu:** Đăng nhập bằng tài khoản Quản lý

### TC-034: Xem danh sách thiết bị máy chấm công

**Mục tiêu:** Kiểm tra trang Thiết bị hiển thị đúng

**Bước thực hiện:**

1. Nhấn vào **"Thiết bị"** trong menu bên trái
2. Quan sát trang hiển thị

**Kết quả mong đợi:**
- Thấy danh sách (hoặc lưới card) các thiết bị máy chấm công
- Mỗi thiết bị hiển thị: Tên, địa chỉ IP, cổng kết nối, serial number, trạng thái (Online/Offline)
- Có nút **"Thêm thiết bị"**
- Có thông tin về kết nối YunAtt Cloud (nếu có)

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-035: Thêm thiết bị mới

**Mục tiêu:** Kiểm tra chức năng thêm máy chấm công

**Bước thực hiện:**

1. Nhấn nút **"Thêm thiết bị"**
2. Điền thông tin:
   - **Tên thiết bị:** `Máy chấm công tầng 1`
   - **Địa chỉ IP:** `192.168.1.100` _(địa chỉ giả, để kiểm tra form)_
   - **Cổng:** `4370`
   - **Số Serial:** `ABCD1234`
   - **Vị trí:** `Tầng 1, cửa chính`
3. Nhấn **"Lưu"**

**Kết quả mong đợi:**
- Thiết bị được thêm vào danh sách
- Trạng thái ban đầu có thể là "Offline" (do IP giả)

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-036: Kiểm tra kết nối thiết bị (Ping)

**Mục tiêu:** Kiểm tra chức năng ping thiết bị

> **Lưu ý:** Chỉ thực hiện với thiết bị thật (có IP thực sự)

**Bước thực hiện:**

1. Trong danh sách thiết bị, tìm thiết bị muốn kiểm tra
2. Nhấn nút **"Kiểm tra kết nối"** hoặc **"Ping"** trên card thiết bị đó
3. Chờ kết quả

**Kết quả mong đợi:**
- Hiển thị kết quả kiểm tra: Online (xanh) hoặc Offline (đỏ)
- Thời gian phản hồi (nếu online)

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt  [ ] ⚠️ Bỏ qua (không có thiết bị thật)

---

### TC-037: Xóa thiết bị

**Mục tiêu:** Kiểm tra chức năng xóa thiết bị

**Điều kiện:** Có thiết bị `Máy chấm công tầng 1` đã thêm ở TC-035

**Bước thực hiện:**

1. Tìm thiết bị `Máy chấm công tầng 1`
2. Nhấn biểu tượng **xóa** (thùng rác)
3. Xác nhận xóa

**Kết quả mong đợi:**
- Thiết bị bị xóa khỏi danh sách
- Thông báo xóa thành công

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## 8. HỒ SƠ CÁ NHÂN

> **Yêu cầu:** Đăng nhập bằng bất kỳ tài khoản nào

### TC-038: Xem thông tin hồ sơ cá nhân

**Mục tiêu:** Kiểm tra trang hồ sơ hiển thị đúng thông tin người dùng

**Bước thực hiện:**

1. Nhấn vào **"Hồ sơ"** trong menu bên trái, hoặc nhấn vào tên người dùng ở góc trên
2. Quan sát trang hồ sơ

**Kết quả mong đợi:**
- Hiển thị thông tin: Họ tên, Email, Số điện thoại, Chức vụ, Vai trò, Mã nhân viên
- Các trường Vai trò và Mã nhân viên **không thể** chỉnh sửa (chỉ đọc)

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-039: Cập nhật thông tin cá nhân

**Mục tiêu:** Kiểm tra chức năng cập nhật họ tên và số điện thoại

**Bước thực hiện:**

1. Trên trang Hồ sơ, tìm ô **"Số điện thoại"**
2. Thay đổi thành một số mới (ví dụ: `0987654321`)
3. Nhấn nút **"Lưu"** hoặc **"Cập nhật"**

**Kết quả mong đợi:**
- Thông báo cập nhật thành công
- Số điện thoại hiển thị giá trị mới

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-040: Đổi mật khẩu thành công

**Mục tiêu:** Kiểm tra chức năng đổi mật khẩu

**Bước thực hiện:**

1. Trên trang Hồ sơ, tìm phần **"Đổi mật khẩu"**
2. Điền thông tin:
   - **Mật khẩu hiện tại:** _(mật khẩu đang dùng)_
   - **Mật khẩu mới:** `NewPass@456`
   - **Xác nhận mật khẩu mới:** `NewPass@456`
3. Nhấn **"Đổi mật khẩu"**

**Kết quả mong đợi:**
- Thông báo đổi mật khẩu thành công
- Hệ thống có thể yêu cầu đăng nhập lại

**Ghi chú:** Sau test này, nhớ đổi lại mật khẩu ban đầu để tránh quên.

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-041: Đổi mật khẩu với mật khẩu hiện tại sai

**Mục tiêu:** Kiểm tra hệ thống từ chối khi nhập sai mật khẩu cũ

**Bước thực hiện:**

1. Trên trang Hồ sơ, tìm phần **"Đổi mật khẩu"**
2. Điền:
   - **Mật khẩu hiện tại:** `SaiMatKhau999` (nhập sai)
   - **Mật khẩu mới:** `NewPass@456`
   - **Xác nhận mật khẩu mới:** `NewPass@456`
3. Nhấn **"Đổi mật khẩu"**

**Kết quả mong đợi:**
- Hệ thống **không** đổi mật khẩu
- Hiển thị thông báo lỗi (ví dụ: "Mật khẩu hiện tại không đúng")

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-042: Đổi mật khẩu mới không khớp nhau

**Mục tiêu:** Kiểm tra hệ thống phát hiện mật khẩu mới nhập không khớp

**Bước thực hiện:**

1. Trên trang Hồ sơ, phần **"Đổi mật khẩu"**
2. Điền:
   - **Mật khẩu hiện tại:** _(mật khẩu đúng)_
   - **Mật khẩu mới:** `NewPass@456`
   - **Xác nhận mật khẩu mới:** `DifferentPass@789` (nhập khác)
3. Nhấn **"Đổi mật khẩu"**

**Kết quả mong đợi:**
- Hệ thống **không** đổi mật khẩu
- Hiển thị thông báo lỗi (ví dụ: "Mật khẩu xác nhận không khớp")

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-043: Đổi mật khẩu quá ngắn

**Mục tiêu:** Kiểm tra hệ thống yêu cầu mật khẩu đủ độ dài

**Bước thực hiện:**

1. Trên trang Hồ sơ, phần **"Đổi mật khẩu"**
2. Điền:
   - **Mật khẩu mới:** `123` (quá ngắn, dưới 8 ký tự)
   - **Xác nhận mật khẩu mới:** `123`
3. Nhấn **"Đổi mật khẩu"**

**Kết quả mong đợi:**
- Hệ thống **không** đổi mật khẩu
- Hiển thị thông báo yêu cầu mật khẩu tối thiểu 8 ký tự

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## 9. THÔNG BÁO

### TC-044: Xem số thông báo chưa đọc

**Mục tiêu:** Kiểm tra biểu tượng thông báo hiển thị đúng

**Bước thực hiện:**

1. Sau khi đăng nhập, nhìn vào **biểu tượng chuông** (🔔) ở thanh điều hướng trên cùng
2. Quan sát số badge (số nhỏ màu đỏ trên biểu tượng)

**Kết quả mong đợi:**
- Nếu có thông báo chưa đọc: hiện số (ví dụ: "3")
- Nếu không có: không hiện số hoặc hiện "0"

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-045: Xem danh sách thông báo

**Mục tiêu:** Kiểm tra chức năng xem danh sách thông báo

**Bước thực hiện:**

1. Nhấn vào **biểu tượng chuông** (🔔)
2. Quan sát danh sách thông báo xuất hiện

**Kết quả mong đợi:**
- Danh sách thông báo hiển thị
- Mỗi thông báo có: tiêu đề, nội dung ngắn, thời gian
- Thông báo chưa đọc có màu nền khác (đậm hơn hoặc đánh dấu khác)

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-046: Đánh dấu tất cả thông báo là đã đọc

**Mục tiêu:** Kiểm tra chức năng đánh dấu tất cả đã đọc

**Điều kiện:** Có ít nhất 1 thông báo chưa đọc

**Bước thực hiện:**

1. Mở danh sách thông báo
2. Tìm nút **"Đánh dấu tất cả đã đọc"**
3. Nhấn vào nút đó

**Kết quả mong đợi:**
- Số badge trên biểu tượng chuông về 0 hoặc biến mất
- Tất cả thông báo chuyển sang trạng thái đã đọc (màu sắc đồng nhất)

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## 10. KIỂM THỬ PHÂN QUYỀN

> Phần này kiểm tra xem hệ thống có bảo vệ đúng các chức năng theo vai trò không

### TC-047: Nhân viên không thể truy cập trang Nhân viên

**Mục tiêu:** Đảm bảo nhân viên không thấy menu Quản lý nhân viên

**Bước thực hiện:**

1. Đăng nhập bằng tài khoản Nhân viên
2. Quan sát menu bên trái

**Kết quả mong đợi:**
- **Không thấy** mục "Nhân viên" trong menu
- **Không thấy** mục "Thiết bị" trong menu
- **Không thấy** mục "Cài đặt" trong menu

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-048: Nhân viên không thể truy cập trực tiếp bằng URL

**Mục tiêu:** Đảm bảo nhân viên không thể truy cập trang quản lý bằng cách gõ URL thủ công

**Bước thực hiện:**

1. Đang đăng nhập bằng tài khoản Nhân viên
2. Trên thanh địa chỉ trình duyệt, gõ: `http://localhost:3000/employees` và nhấn Enter
3. Quan sát kết quả

**Kết quả mong đợi:**
- Hệ thống **không** hiển thị trang Nhân viên
- Chuyển hướng về trang Dashboard hoặc hiển thị thông báo "Không có quyền truy cập"

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-049: Người dùng chưa đăng nhập không thể truy cập hệ thống

**Mục tiêu:** Đảm bảo hệ thống bảo vệ nội dung khi chưa đăng nhập

**Bước thực hiện:**

1. Đăng xuất khỏi hệ thống
2. Trên thanh địa chỉ trình duyệt, gõ: `http://localhost:3000/dashboard` và nhấn Enter

**Kết quả mong đợi:**
- Hệ thống **không** hiển thị trang Dashboard
- Tự động chuyển hướng về trang **Đăng nhập**

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

### TC-050: Nhân viên không thể sửa công của người khác (khi chưa được phân quyền)

**Mục tiêu:** Đảm bảo nhân viên chỉ sửa công khi được cấp quyền

**Bước thực hiện:**

1. Đăng nhập bằng tài khoản Nhân viên (tài khoản chưa được gán quyền xem/sửa công của người khác)
2. Vào trang Chấm công
3. Kiểm tra xem có thấy dữ liệu của nhân viên khác không

**Kết quả mong đợi:**
- Nhân viên chỉ thấy dữ liệu chấm công của chính mình
- Không thể sửa công của người khác

**Kết quả thực tế:** 🖊️ _______________

**Trạng thái:** [ ] ✅ Đạt  [ ] ❌ Không đạt

---

## TỔNG KẾT KIỂM THỬ

### Bảng tổng hợp kết quả

| Nhóm | Tổng test | Đạt | Không đạt | Bỏ qua |
|------|-----------|-----|-----------|--------|
| 2. Đăng nhập & Đăng xuất | 7 | | | |
| 3. Dashboard | 2 | | | |
| 4. Quản lý Nhân viên | 8 | | | |
| 5. Quản lý Chấm công | 10 | | | |
| 6. Ca làm việc & Cài đặt | 6 | | | |
| 7. Quản lý Thiết bị | 4 | | | |
| 8. Hồ sơ cá nhân | 6 | | | |
| 9. Thông báo | 3 | | | |
| 10. Kiểm thử Phân quyền | 4 | | | |
| **TỔNG CỘNG** | **50** | | | |

### Thông tin người kiểm thử

| Thông tin | Điền vào |
|-----------|---------|
| Họ tên người kiểm thử | |
| Ngày kiểm thử | |
| Trình duyệt sử dụng | |
| Phiên bản hệ thống | |
| Người nhận kết quả | |

### Ghi chú tổng hợp (các lỗi/vấn đề phát hiện được)

```
1. 


2. 


3. 


4. 


5. 

```

---

## PHỤ LỤC: CÁC TRẠNG THÁI CHẤM CÔNG

Để hiểu kết quả khi kiểm thử phần chấm công:

| Trạng thái | Ý nghĩa | Màu sắc thường thấy |
|-----------|---------|-------------------|
| Có mặt (Present) | Nhân viên chấm vào đúng giờ | Xanh lá (#16a34a) |
| Đi trễ (Late) | Chấm vào muộn hơn giờ quy định | Cam (#d97706) |
| Về sớm (Early Leave) | Chấm ra trước giờ quy định | Xanh dương (#2563eb) |
| Vắng (Absent) | Không có mặt | Đỏ (#dc2626) |
| Thiếu checkout (Missing Checkout) | Chấm vào nhưng không chấm ra | Vàng (#ca8a04) |
| Ngày nghỉ (Day Off) | Ngày nghỉ đã được gán | Xám (#475569) |

---

*Tài liệu kiểm thử hệ thống MisenHR - Phiên bản 1.1*
*Ngày tạo: 2026-04-03 · Cập nhật: 2026-04-03*
