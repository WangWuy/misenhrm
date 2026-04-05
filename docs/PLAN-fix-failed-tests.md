# PLAN: Fix Failed Test Cases

> **Nguồn:** `FAILED_TEST_CASES.md`
> **Loại dự án:** Web app (`Web/` Next.js, `Server/` Express + Sequelize)
> **Đối chiếu codebase:** 2026-04-05
> **Phân loại:** 5 bug fix + 1 enhancement cần chốt scope

> **Lưu ý mapping với `TEST_CASES.md`:**
> - Mục `TC-015` trong file failed summary đang gộp cả lỗi của `TC-016` (nghỉ việc).
> - Mục `TC-031` trong file failed summary giữ số TC gốc, nhưng phần ghi chú đã mở rộng thành yêu cầu enhancement bulk assign.

---

## Tổng quan

Có 6 test case chưa pass, nhưng cần tách rõ:

| Nhóm | TC | Loại | Ghi chú |
|------|----|------|---------|
| Đăng nhập & Layout | TC-001 | Bug | Thiếu thông tin user trên TopBar |
| Quản lý Nhân viên | TC-011 | Bug | Search chưa hỗ trợ không dấu |
| Quản lý Nhân viên | TC-015 | Bug/UI logic | Subtitle đang hiển thị tổng list, không phản ánh số nhân viên còn hoạt động |
| Chấm công & Export | TC-026 | Bug | Freeze nhầm sang cột ngày 1 |
| Ca làm việc | TC-033 | Bug dữ liệu | Xóa ca chưa validate dữ liệu đang được gán |
| Ca làm việc | TC-031 | Enhancement | Hệ thống hiện đã có batch theo tháng cho 1 nhân viên, nhưng chưa có multi-employee |

---

## Tiêu chí thành công

- [ ] Fix xong 5 bug: `TC-001`, `TC-011`, `TC-015`, `TC-026`, `TC-033`
- [ ] `TC-031` được chốt rõ là:
  - [ ] implement trong scope lần này, hoặc
  - [ ] đưa sang backlog/enhancement có xác nhận
- [ ] Build backend thành công: `cd Server && npm run build`
- [ ] Build frontend thành công: `cd Web && npm run build`
- [ ] Không phát sinh regression rõ ràng ở màn Nhân viên, Cài đặt, Chấm công

---

## Phase 1: Fix Bug Ảnh Hưởng Trực Tiếp

### Task 1.1 — TC-001: Hiển thị tên và avatar user trên TopBar

**Bug:** Sau đăng nhập, góc trên bên phải thiếu tên đăng nhập và hình đại diện.

**Đối chiếu code hiện tại:**
- `Web/src/components/layout/TopBar.tsx` đã import `useAuth()` nhưng chỉ lấy `logout`
- `AuthProvider` đang có `user` với `fullName`, `avatarUrl`, `email`
- `TopBar` hiện chỉ render `actions`, nút `Đăng xuất`, `NotificationBell`

**Affected Files:**
| File | Thay đổi |
|------|----------|
| `Web/src/components/layout/TopBar.tsx` | Render user info section |
| `Web/src/components/layout/TopBar.module.scss` | Style avatar + name |

**Implementation:**
1. Lấy thêm `user` từ `useAuth()`
2. Thêm khu vực hiển thị user ở cụm bên phải
3. Fallback text nên dùng `user.fullName || user.email`
4. Avatar dùng `user.avatarUrl`, fallback sang initials nếu không có ảnh

**VERIFY:** Đăng nhập thành công, thấy tên + avatar/fallback ở TopBar

---

### Task 1.2 — TC-011: Tìm kiếm nhân viên không dấu

**Bug:** Search hiện tại bắt buộc nhập đúng dấu tiếng Việt.

**Đối chiếu code hiện tại:**
- `Server/src/services/employee.service.ts` đang search bằng `Op.iLike`
- `ILIKE` chỉ xử lý không phân biệt hoa thường, không xử lý dấu
- `EmployeesPage` gọi backend search, nên lỗi nằm ở backend query

**Affected Files:**
| File | Thay đổi |
|------|----------|
| `Server/src/services/employee.service.ts` | Đổi query tìm `fullName` sang accent-insensitive |
| `Server/src/utils/` | Chỉ thêm helper nếu cần tách logic normalize |

**Lưu ý kiến trúc:**
- Repo hiện **chưa có migration framework**
- Vì vậy plan này **không nên mặc định ghi task tạo migration** cho `unaccent`
- Nếu chọn PostgreSQL `unaccent`, cần ghi rõ đó là bước setup DB ngoài scope code repo

**Implementation khuyến nghị:**
1. Normalize search term một lần ở service
2. Giữ search `email` và `employeeCode` như hiện tại
3. Riêng `fullName`, dùng giải pháp accent-insensitive phù hợp với DB hiện tại
4. Nếu phải phụ thuộc `unaccent`, ghi rõ prerequisite thay vì coi là task code bình thường
5. Nên rà lại empty-state text để tránh lệch với test script gốc (`"Không có kết quả"`)

**VERIFY:** Search `nguyen`, `pham`, `tran` vẫn tìm ra tên có dấu tương ứng

---

### Task 1.3 — TC-015 / TC-016: Tổng số nhân viên không cập nhật khi đánh dấu nghỉ việc

**Bug:** Đánh dấu nghỉ việc xong, subtitle vẫn giữ nguyên tổng số nhân viên.

**Đối chiếu code hiện tại:**
- `Web/src/app/(admin)/employees/page.tsx` đang hiển thị `subtitle={`${employees.length} người`}`
- API hiện tại **đã hỗ trợ** query `status`
- `EmployeeService.findAll()` hiện trả cả nhân viên hoạt động và nghỉ việc nếu không truyền `status`
- Mỗi dòng vẫn có badge trạng thái, nên list hiện tại đang cố tình hiển thị cả active lẫn resigned

**Kết luận:** Đây là lỗi hiển thị ở frontend trước, chưa cần sửa backend ngay.

**Affected Files:**
| File | Thay đổi |
|------|----------|
| `Web/src/app/(admin)/employees/page.tsx` | Đổi cách tính subtitle |

**Implementation khuyến nghị:**
1. Tính `activeCount` từ list hiện có: `employees.filter((e) => e.status === 1).length`
2. Đổi subtitle thành một trong hai dạng:
   - `{activeCount} hoạt động`
   - `{activeCount} hoạt động / {employees.length} tổng`
3. Nếu muốn tách riêng nhân viên nghỉ việc, đưa thành task UI riêng

**Ngoài scope fix lần này:**
- Mục "Thùng rác"
- Undo/restore cho nhân viên nghỉ việc

**VERIFY:** Đánh dấu nghỉ việc xong, subtitle giảm đúng; row vẫn có thể còn trong list với badge `Nghỉ việc`

---

## Phase 2: Fix Bug Dữ Liệu / Export

### Task 2.1 — TC-026: Fix Excel export cột ngày 1 bị freeze nhầm

**Bug:** Export Excel làm cột ngày 1 bị freeze cùng phần thông tin cố định.

**Đối chiếu code hiện tại:**
- `Server/src/services/export.service.ts` đang dùng `xSplit: 3`
- Header thực tế chỉ nên freeze `STT` + `Họ tên`
- Với `xSplit: 3`, cột `Ngày 1` bị kéo vào vùng frozen

**Affected Files:**
| File | Thay đổi |
|------|----------|
| `Server/src/services/export.service.ts` | Sửa `xSplit: 3` thành `xSplit: 2` |

**Implementation:**
1. Sửa `views: [{ state: "frozen", xSplit: 2, ySplit: 2 }]`
2. Re-check mapping cột ở đoạn set width để đảm bảo không lệch index

**VERIFY:** Export file, scroll ngang vẫn chỉ giữ `STT` + `Họ tên`

---

### Task 2.2 — TC-033: Validate trước khi xóa ca làm việc

**Bug:** Ca đang được gán vẫn có thể bị xóa.

**Đối chiếu code hiện tại:**
- `Server/src/services/work-schedule.service.ts` hiện chỉ check tồn tại + `isDefault`
- `EmployeeShiftAssignment` đang liên kết trực tiếp với `WorkSchedule`
- Nếu xóa ca khi đang được dùng, dữ liệu chấm công/lịch ca có thể bị hở logic

**Affected Files:**
| File | Thay đổi |
|------|----------|
| `Server/src/services/work-schedule.service.ts` | Thêm validation trước khi delete |
| `Server/src/services/` tests | Nên bổ sung test cho case đang có assignment |

**Implementation:**
1. Import `EmployeeShiftAssignment`
2. Trước `destroy()`, count assignment đang dùng ca đó
3. Nếu count > 0, throw error có message rõ ràng cho UI
4. Chỉ cho xóa khi ca không phải mặc định và không có assignment active

**VERIFY:** Ca đã gán cho nhân viên không xóa được; ca chưa dùng thì xóa được

---

## Phase 3: Enhancement Cần Chốt Scope

### Task 3.1 — TC-031: Gán ca hàng loạt cho nhiều nhân viên

**Trạng thái:** Enhancement, không phải bug fix thuần.

**Đối chiếu code hiện tại:**
- `Web/src/components/settings/ScheduleAssignModal.tsx` đã có batch apply theo **tháng**
- Nhưng state hiện tại là `selectedEmployeeId: number | null`, tức chỉ chọn được **1 nhân viên**
- API hiện tại đã có `shiftAssignmentApi.batch(employeeId, { mode: 'apply', dates, ... })`
- Route hiện tại là `/employees/:id/shifts/batch`, tức backend đang đi theo hướng thao tác theo từng nhân viên

**Kết luận:** Plan cũ đang mô tả sai kiến trúc khi giả định phải tạo ngay endpoint kiểu `/shift-assignments/bulk`.

**MVP phù hợp codebase hiện tại:**
| File | Thay đổi |
|------|----------|
| `Web/src/components/settings/ScheduleAssignModal.tsx` | Multi-select nhân viên |
| `Web/src/components/settings/ScheduleAssignModal.module.scss` | Style checkbox/list |

**Implementation MVP:**
1. Đổi `selectedEmployeeId` thành `selectedEmployeeIds`
2. Thêm chọn nhiều nhân viên, `Chọn tất cả`, `Bỏ chọn`
3. Khi bấm lưu, lặp qua từng `employeeId` và gọi **API hiện có** `shiftAssignmentApi.batch(...)`
4. Gom kết quả thành 1 message success/error tổng hợp

**Nếu cần phase 2 sau MVP:**
- Tạo endpoint manager-level để bulk nhiều nhân viên trong 1 request
- Khi đó mới cần sửa thêm:
  - `Server/src/routes/employee-shift.route.ts`
  - `Server/src/services/employee-shift-assignment.service.ts`
  - `Server/src/validators/employee-shift.validator.ts`
  - `Web/src/services/attendance.service.ts`

**VERIFY:** Chọn nhiều nhân viên rồi gán cùng 1 ca cho cả tháng thành công

---

## Ghi Chú Testing

- Hiện chưa thấy test tự động bao phủ các phần:
  - `TopBar`
  - `ExportService`
  - `WorkScheduleService.delete`
  - `EmployeesPage` subtitle logic
- Ít nhất nên thêm test service cho `TC-033`
- Các mục còn lại chấp nhận manual QA nếu sprint này chưa ưu tiên test UI/export

---

## Verification Checklist

- [ ] `TC-001`: Đăng nhập xong thấy user info trên TopBar
- [ ] `TC-011`: Search không dấu trả ra đúng nhân viên
- [ ] `TC-015`: Mark nghỉ việc xong subtitle giảm đúng
- [ ] `TC-026`: Export Excel không freeze cột ngày 1
- [ ] `TC-033`: Xóa ca đang dùng bị chặn với message rõ ràng
- [ ] `TC-031`: Chỉ check nếu enhancement này được chốt trong scope
- [ ] `cd Server && npm run build`
- [ ] `cd Web && npm run build`

---

## Ước Lượng

| Scope | Effort |
|------|--------|
| 5 bug fix | ~4-5h |
| TC-031 MVP multi-select frontend | ~2-3h |
| Nếu làm thêm bulk endpoint backend thật sự | +2-3h |
