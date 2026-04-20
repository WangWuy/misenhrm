# HRM Fixes and Enhancements Plan (Update 1)

## Overview
Kế hoạch này đã được tinh gọn sau khi chốt logic nghiệp vụ: **Hủy bỏ hoàn toàn** khái niệm và tính năng "Ca làm", "Lịch làm", "Xếp lịch". Kho dữ liệu chỉ tập trung lưu trữ log check-in/check-out raw của nhân viên. Hệ thống được đơn giản hóa nhằm giảm thao tác cho Admin và đáp ứng đúng quy trình vận hành tối giản từ phía công ty.

## Project Type
**WEB & BACKEND** (Next.js/React cho Frontend và Node.js/Express cho Backend).

## Success Criteria
- [ ] Giao diện và menu "Xếp lịch làm", "Ca làm" được gỡ bỏ hoàn toàn.
- [ ] Tính năng chỉnh sửa giờ check-in, check-out lưu và hiển thị đúng múi giờ thật (sửa dứt điểm lỗi lệch UTC).
- [ ] Thuật ngữ cập nhật thống nhất: đổi từ "chấm công vân tay" sang "chấm công khuôn mặt".
- [ ] Quy trình tạo nhân viên mới được rút gọn tối đa, bỏ các field không còn ý nghĩa.

## Tech Stack
- Frontend: `Next.js`, `React`, `Day.js` (để xử lý việc parse và format timezone khi sửa log).
- Backend: `Node.js`, `Express`, Database (chỉnh sửa format timestamp).

## File Structure (Dự kiến cần sửa)
- Web:
  - `Web/src/components/employees/EmployeeFormModal.tsx` (Rút gọn form, bỏ chọn ca/lịch làm).
  - Các trang Dashboard/Lịch làm liên quan tới ca làm việc sẽ được loại bỏ hoặc ẩn khỏi Router.
  - Form Edit Check-in/Check-out (Cập nhật xử lý Date timezone).
- Server:
  - Các endpoint/service rườm rà liên quan tính toán "Checkout sớm" hoặc "Ca làm qua đêm" -> Hủy bỏ, chỉ lưu nhận Check-in/Check-out.
  - Sửa service Edit ghi nhận thời gian (đảm bảo input được ép chuẩn timezone trước khi vào DB).

## Task Breakdown

### Phase 1: Đơn giản hóa chức năng, rút gọn UI (WEB)
| Task_ID | Tên Task | File can thiệp | Chi tiết sửa đổi |
|---------|----------|----------------|------------------|
| T1-1 | Xóa "Lịch làm" và Tab view | `Web/src/app/(admin)/attendance/page.tsx` | - Xóa đoạn code render `viewModeTabs` ("Bảng công", "Lịch làm") cho cả Manager và Employee.<br>- Xóa trạng thái state `viewMode`, `employeeViewMode`.<br>- Gỡ bỏ hoàn toàn việc import và render các component `ScheduleBoard`, `ScheduleDayDrawer`.<br>- Chỉ giữ lại duy nhất UI `TimesheetTable` và Data về Bảng công cá nhân/tập thể. |
| T1-2 | Đổi thuật ngữ UI Nhân sự | `Web/src/components/employees/EmployeeFormModal.tsx` | - Tìm dòng `Fingerprint / Staff ID` đổi thành `Khuôn mặt / Staff ID`.<br>- Tooltip `ID trên máy chấm công (YunAtt staffNumber)` thành `ID nhận diện khuôn mặt trên máy`. |
| T1-3 | Rút gọn form tạo Nhân sự | `Web/src/components/employees/EmployeeFormModal.tsx` | - Sửa key `email` thành `username` trong payload truyền đi. Bỏ validate định dạng `@email`.<br>- Tối giản Schema `validate()` để chỉ yêu cầu `Họ tên`, `Tên đăng nhập`, `Mật khẩu`.<br>- Thu gọn form, gỡ bỏ `Ngày vào làm`, `Mã nhân viên`, `Chức vụ`. |
| T1-4 | Dọn dẹp Router Sắp xếp | `Web/src/components/settings/ScheduleAssignModal.tsx`<br>`Web/src/components/employees/EmployeeShiftCalendar.tsx` | Xóa các logic hoặc nút mở modal liên quan việc sắp xếp lịch làm/gán ca làm việc nếu còn tồn đọng ở Dashboard hoặc Employee detail. |
| T1-5 | Đổi interface Email thành Username màn Login | `Web/src/app/login/page.tsx` | Sửa state `email` => `username`. Chỉnh Payload API login gửi đi thành biến `username`. Gỡ validation Type Email. |
| T1-6 | Nút "Kéo Data Nhân Viên YunAtt" | `Web/src/app/(admin)/employees/page.tsx` | Thêm nút "Đồng bộ nhân sự" (Bên cạnh nút Tạo nhân viên). Khi bấm sẽ gọi API của Backend để tự động tạo profile nhân viên từ dữ liệu trên máy chấm công. |

### Phase 2: Sửa lỗi Timezone Raw Data (BACKEND & WEB)
| Task_ID | Tên Task | File can thiệp | Chi tiết sửa đổi |
|---------|----------|----------------|------------------|
| T2-1 | Fix Múi giờ Checkin/out trên Modal | `Web/src/components/attendance/DayDetailModal.tsx` | - Sửa logic khi `<input type="time" />` được Submit. Thay vì tạo `new Date("YYYY-MM-DDT00:00:00Z")` gây lệch múi giờ, sử dụng thư viện `dayjs().tz('Asia/Ho_Chi_Minh')` để format giờ chính xác rồi truyền payload về BE.<br>- Giữ nguyên giờ hiển thị đúng thời điểm Admin thao tác lưu. |
| T2-2 | Map timezone tại Backend | `Server/src/controllers/attendance.controller.ts`<br>(hoặc service) | - Sửa endpoint Edit Log (vd: `updateAttendanceRecord()`). Đảm bảo `Date` parse từ timezone +07:00, tránh để Sequelize tự động offset -7 khi lưu xuống Postgresql (lưu UTC nhưng giờ gốc bị sai lệch). |

### Phase 3: Xóa logic Ca Làm & Đổi Backend (Dọn dẹp DB/Services)
| Task_ID | Tên Task | File can thiệp | Chi tiết sửa đổi |
|---------|----------|----------------|------------------|
| T3-1 | Loại bỏ tính toán Lịch Làm | `Server/src/services/attendance.service.ts` | Gỡ bỏ tính toán "Checkout sớm", "Đi trễ" tự động (nếu hệ thống từng dựa vào schedule). Chỉ lưu raw timestamp `checkIn`, `checkOut`. |
| T3-2 | Thay thế hoàn toàn DB Email sang Username | `Server/src/models/*`<br>`Server/src/controllers/*`<br>`Server/src/validations/*` | - Sửa đổi Model Sequelize (`Employee` / `User`) cột `email` thành `username`.<br>- Update lại toàn bộ Validate (Zod/Joi) bỏ check email.<br>- Thay thế payload `email` => `username` trong login, create, update API. |
| T3-3 | API Đồng bộ Staff từ YunAtt | `Server/src/services/yunatt-cloud.service.ts`<br>`Server/src/controllers/employee.controller.ts` | - Định nghĩa thêm method gọi API `/staff/queryForList` (của YunAtt) để lấy mảng nhân viên trên máy chấm công.<br>- Viết API Endpoint `POST /api/employees/sync-yunatt` rà quét theo `staffNumber`, nếu chưa có trong Local DB thì tự động khởi tạo account (với pass mặc định, username random or gen từ tên). |

## Phase X: Verification Checklist
- [ ] Mở page `/attendance`, không còn tab Lịch Làm. 
- [ ] Mở page `/employees`, bấm Đồng bộ từ YunAtt -> Hệ thống auto kéo staff ID chưa có từ máy vân tay về web Misen.
- [ ] Cơ sở dữ liệu Postgresql cột `email` đổi hoàn toàn thành `username`. Frontend gọi API với biến `username`.
- [ ] Màn Login và Tạo user chỉ còn "Tên đăng nhập", đăng nhập thành công với acc tạo bằng string thường.
- [ ] Admin chỉnh sửa dòng log nhân viên => 08:30 => lưu thành công => tải lại vẫn 08:30.
