# DANH SÁCH CÁC TEST CASE CHƯA PASS (KHÔNG ĐẠT)
*Tổng hợp từ file: `TEST_CASES (1).docx`*

Dưới đây là danh sách tổng hợp các nhóm tính năng và test case chưa vượt qua vòng kiểm thử, cùng với các ghi chú lỗi chi tiết được tổng hợp lại để tiến hành bug fix/enhance:

---

### TC-001: Đăng nhập thành công với tài khoản Quản lý
- **Chức năng:** Đăng nhập & Đăng xuất
- **Mục tiêu:** Kiểm tra Quản lý có thể đăng nhập vào hệ thống
- **Kết quả mong đợi:** Hệ thống chuyển sang trang Tổng quan (Dashboard) - Thấy tên người dùng hoặc ảnh đại diện ở góc trên bên phải - Thấy menu điều hướng bên trái với các mục: Dashboard, Chấm công, Nhân viên, Thiết bị, Cài đặt
- **Kết quả thực tế:** ❌ **Không đạt**
- **Ghi chú lỗi:** Thiếu tên đăng nhập và hình đại diện ở góc trên bên phải màn hình sau khi đăng nhập.

---

### TC-011: Tìm kiếm nhân viên
- **Chức năng:** Quản lý Nhân viên
- **Mục tiêu:** Kiểm tra chức năng tìm kiếm nhân viên
- **Kết quả mong đợi:** Danh sách lọc lại chỉ hiện các nhân viên có tên/email khớp với từ đã tìm - Nếu không tìm thấy ai, hiển thị thông báo "Không có kết quả"
- **Kết quả thực tế:** ❌ **Không đạt**
- **Ghi chú lỗi:** Chức năng tìm kiếm bắt buộc người dùng gõ đúng tên có dấu. Khi người dùng gõ không dấu thì sẽ không có ra kết quả tìm kiếm nào tương ứng.

---

### TC-015 / TC-016: Chỉnh sửa thông tin nhân viên / Đánh dấu nhân viên nghỉ việc
- **Chức năng:** Quản lý Nhân viên
- **Mục tiêu:** Tổng hợp lỗi phát sinh khi cập nhật thông tin nhân viên và khi đánh dấu nhân viên nghỉ việc
- **Kết quả mong đợi:** Thông báo thành công xuất hiện - Modal đóng lại - Thông tin cập nhật đúng trong danh sách
- **Kết quả thực tế:** ❌ **Không đạt**
- **Ghi chú lỗi:** Khi tick chọn nhân viên nghỉ việc, **tổng số lượng nhân viên trong nhà hàng vẫn như cũ**, không bị trừ đi mặc dù người đó đã tính là nghỉ việc rồi.
- **Lưu ý mapping:** Phần lỗi này bám vào luồng **nghỉ việc**, tương ứng với `TC-016` trong `TEST_CASES.md`, không phải riêng `TC-015`.
- **Đề xuất:** Cần thêm mục "Thùng rác" hoặc một mục khác dành riêng cho nhân viên nghỉ việc và nhân viên đã xoá. Bổ sung thêm nút "Undo/Khôi phục" trong mục này (nếu cần thiết, không thì bỏ qua).

---

### TC-026: Xuất bảng công ra file Excel
- **Chức năng:** Quản lý Chấm công
- **Mục tiêu:** Kiểm tra chức năng xuất bảng tính công ra file Excel
- **Kết quả mong đợi:** Trình duyệt tự động tải xuống file Excel - Tên file dạng: `bang-cong-2026-03.xlsx` - Mở file Excel: thấy bảng công tự động được bố trí cùng các cột ngày và hàng nhân viên
- **Kết quả thực tế:** ❌ **Không đạt**
- **Ghi chú lỗi:** Khi xuất ra file Excel, cột ngày 1 bị lỗi. Không nên cố định (freeze) cột ngày 1 trong file export.

---

### TC-031: Gán ca làm việc cho nhân viên
- **Chức năng:** Quản lý Chấm công / Lịch ca
- **Mục tiêu:** Kiểm tra chức năng phân bổ/gán ca làm việc cho nhân viên
- **Kết quả mong đợi:** Ca được gán hiển thị trên lịch của nhân viên cho ngày đó - Trạng thái chấm công của ngày đó có thể thay đổi theo ca mới
- **Kết quả thực tế:** ❌ **Không đạt**
- **Ghi chú/Yêu cầu làm thêm:** Test case gốc đang kiểm tra luồng gán ca theo ngày trên màn hình Lịch ca. Tuy nhiên trong quá trình test, tester ghi nhận thêm nhu cầu mở rộng: cho phép gán ca hàng loạt/nhiều người cùng lúc, gán theo ngày và gán theo tuần (bulk assign).

---

### TC-033: Xóa ca làm việc
- **Chức năng:** Quản lý Ca làm việc (Cài đặt)
- **Mục tiêu:** Kiểm tra chức năng xóa một ca làm việc khỏi hệ thống
- **Kết quả mong đợi:** Thông báo xóa thành công - Ca bị xóa biến mất khỏi danh sách
- **Kết quả thực tế:** ❌ **Không đạt**
- **Ghi chú lỗi:** Theo đúng nghiệp vụ, nếu ca đang được gán cho nhân viên hoặc có dữ liệu liên quan, hệ thống phải thực hiện validate và báo lỗi cấm không cho phép xóa, nhưng hệ thống hiện tại đang bị thiếu logic bắt lỗi phần này.
