---
name: PLAN-attendance-excel
description: Kế hoạch cập nhật dữ liệu xuất Excel bảng công giống với giao diện Web.
---

# Kế hoạch: Nâng cấp xuất Excel Bảng công

## 1. Overview
Khách hàng yêu cầu xuất Excel bảng công có **đầy đủ dữ liệu như hiển thị trên web**, tức là thay vì chỉ hiện tổng thời gian hoặc trạng thái, mỗi ô trong bảng Excel cần hiển thị chi tiết giờ `checkIn - checkOut` (VD: 08:00 - 17:00) kèm tổng giờ làm, và hiển thị rõ các trạng thái như "Ngày nghỉ", "Chưa chấm công" như trên giao diện `TimesheetTable.tsx`.

## 2. Project Type
**BACKEND** (Primary Agent: `backend-specialist`)
*Flow chỉ yêu cầu update service sinh Excel trong Backend.*

## 3. Success Criteria
* File Excel xuất ra từ API `/api/v1/export/timesheet` có các cột ngày hiển thị ngày/tháng và thứ.
* Ô nhập công chi tiết bao gồm `Check-in - Check-out` và số giờ làm (VD: "08:14 - 17:00\n8h46m").
* Nếu không có giờ hiệu lực, hiển thị rõ ràng text: "Ngày nghỉ", "Chưa chấm công" hoặc dấu "-".
* Kế thừa hệ thống màu sắc (Background & text fill) giống với Web:
  * Đi trễ (LATE): Vàng
  * Vắng/Chưa chấm công (ABSENT): Đỏ nhạt
  * Thiếu checkout (MISSING_CHECKOUT): Vàng nhạt
  * Cả ngày nghỉ (DAY_OFF): Xanh dương nhạt

## 4. Tech Stack
* **ExcelJS**: Sử dụng engine hiện tại để custom alignment (wrapText), coloring, padding, và formatting.
* **Date-fns** / **Moment.js**: Xử lý format `Check-in - Check-out`.

## 5. File Structure
* `Server/src/services/export.service.ts` -> File duy nhất cần cập nhật.

## 6. Task Breakdown

### Task 1: Nâng cấp Custom Styling Header và Row & Format ô dữ liệu (ExcelJS)
* **Agent:** `backend-specialist`
* **Skills:** `nodejs-best-practices`
* **Input:** File `export.service.ts` hiện tại đang return `totalMinutes` thuần. Cấu trúc `AttendanceStatus` và `STATUS_LABELS`.
* **Output:**
  * Header days cần bổ sung thứ (T2, T3...) giống Web.
  * Trong vòng lặp sinh data cell gốc:
    * Nếu có `checkIn` / `checkOut`: hiển thị `%H:%M - %H:%M \n %H:%M`. Bật `wrapText: true` để text hiển thị làm 2 dòng trong 1 ô.
    * Tương tự map các text fallback `Ngày nghỉ`, `Chưa chấm công`.
  * Điều chỉnh `sheet.getColumn()` width để đủ chỗ chứa text dài.
* **Verify:**
  * Gửi request gọi hàm `ExportService.generateTimesheetExcel(month)`.
  * Log hoặc lưu file excel và xác nhận file đọc được, data format chuẩn, row wrapText không tràn.

## 7. Phase X: Verification
- [ ] Chạy linter backend.
- [ ] Xác nhận file xuất ra bằng cách build/start backend và click nút Export trên website.
- [ ] Kiểm tra xem file tải xuống với Excel có hiển thị đúng wrap text 2 dòng, checkIn/checkOut và màu nền không.

---

## 🛑 Socratic Gate (Dành cho User)
Trước khi bắt đầu code bằng lệnh `/create` (hoặc `/edit`), tôi có 2 câu hỏi nhỏ để chốt logic:
1. **Header Ngày**: Trên web nó hiển thị `01/03 \n T4`. Quá trình sinh Excel hiện tại đang ghi `1, 2, ...`. Bạn có muốn ghi rõ là `01 \n T4` trên cột ngày trong file Excel không?
2. **Text Alignment**: Các ô chứa `08:00 - 17:00` nên căn giữa (center) hết đúng không?

Nếu bạn đồng ý với kế hoạch này, bạn có thể trả lời các câu hỏi và gọi `/create` (hoặc để tôi bắt tay vào sửa code ngay luôn).
