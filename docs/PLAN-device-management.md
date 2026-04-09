# PLAN: Thiết bị chấm công — Device Management

> **Project:** MisenHR
> **Type:** WEB (Next.js 16 + Express)
> **Created:** 2026-04-09
> **Status:** 📋 Planning

---

## 📋 Overview

Hoàn thiện tính năng **Thiết bị chấm công** (Attendance Device Management), chuyển sang mô hình **Cloud-only** (YunAtt Cloud), sửa bugs, thêm CRUD Edit, Dashboard thống kê, và redesign UI premium.

## 🎯 Success Criteria

| # | Criteria | Measurable |
|---|---------|-----------|
| 1 | Thêm thiết bị mới không gây lỗi 500 | API trả về 201 thành công |
| 2 | Ping/Check status hoạt động qua Cloud API | Hiển thị đúng online/offline |
| 3 | Edit thiết bị (name, location…) hoạt động | API PUT trả về 200 |
| 4 | Dashboard stats hiển thị logs count, sync history | Dữ liệu chính xác |
| 5 | Cảnh báo thiết bị offline tự động | Notification được tạo |
| 6 | UI redesign đẹp, premium, responsive | Visual review pass |

---

## 🔍 Root Cause Analysis

### Bug 1: Runtime Error 500 khi thêm thiết bị

```
Error: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau"
Source: error-handler.middleware.ts:63-66 (500 fallback)
```

**Root cause chain:**
1. Frontend `DeviceFormModal` gọi `deviceApi.create()` → `POST /api/devices`
2. `device.route.ts:31` gọi `DeviceService.registerDevice(req.body)`
3. `DeviceService.registerDevice()` (line 141) gọi `this.connect(data.ipAddress, data.port)` — **đây là TCP connect qua `zkteco-js`**
4. Vì thiết bị là **Cloud-only** (IP `0.0.0.0`, port `1`), TCP connect **luôn fail** → throw Error
5. Error handler bắt generic Error → trả 500 "Đã xảy ra lỗi hệ thống"

**Fix:** Loại bỏ TCP connect requirement từ `registerDevice()`. Với Cloud-only mode, device info lấy từ YunAtt Cloud API thay vì kết nối trực tiếp.

### Bug 2: Nút Ping không hoạt động

**Root cause:** `DeviceService.ping()` (line 78-87) dùng `zkteco-js` TCP connect. Cloud-only devices không có IP thật → luôn return `false`.

**Fix:** Refactor Ping sang check qua YunAtt Cloud API `getDeviceStatus()`.

---

## 🛠️ Tech Stack

| Component | Technology | Status |
|-----------|-----------|--------|
| Backend API | Express + TypeScript + Sequelize | Existing |
| Frontend | Next.js 16 + React 19 + SCSS Modules | Existing |
| Cloud API | YunAtt Cloud (global.yunatt.com) | Existing integration |
| Device Protocol | ~~ZKTeco TCP (zkteco-js)~~ → **Cloud-only** | Migration needed |

---

## 📁 File Structure (Changes)

```
Server/src/
├── services/
│   ├── device.service.ts          ← REFACTOR: Cloud-only, remove TCP
│   └── yunatt-cloud.service.ts    ← MINOR: Add getStaff(), ping proxy
├── routes/
│   └── device.route.ts            ← UPDATE: Add PUT/:id, GET/:id/stats
├── models/
│   └── device.model.ts            ← STABLE (no changes needed)
└── jobs/
    └── sync-attendance.job.ts     ← UPDATE: Add offline alert check

Web/src/
├── app/(admin)/devices/
│   ├── page.tsx                   ← REWRITE: Full UI redesign
│   └── page.module.scss           ← REWRITE: Premium styles
├── components/devices/
│   ├── DeviceFormModal.tsx         ← REFACTOR: Support Edit mode
│   ├── DeviceFormModal.module.scss ← UPDATE: Styles
│   ├── DeviceCard.tsx              ← NEW: Reusable device card
│   ├── DeviceCard.module.scss      ← NEW
│   ├── DeviceStatsSection.tsx      ← NEW: Stats dashboard
│   └── DeviceStatsSection.module.scss ← NEW
└── services/
    └── attendance.service.ts       ← UPDATE: Add deviceApi.update(), stats
```

---

## 📝 Task Breakdown

### Phase 1: Bug Fixes (P0 — Critical)

---

#### Task 1.1: Refactor DeviceService to Cloud-Only

| Field | Value |
|-------|-------|
| **Agent** | `backend-specialist` |
| **Skills** | `clean-code`, `api-patterns` |
| **Priority** | P0 — Critical |
| **Dependencies** | None |
| **Estimated** | 10 min |

**INPUT:**
- `Server/src/services/device.service.ts` — hiện dùng `zkteco-js` TCP
- `Server/src/services/yunatt-cloud.service.ts` — đã có YunAtt Cloud integration

**CHANGES:**
1. Refactor `registerDevice()`: bỏ TCP connect, tạo device trực tiếp từ form data
2. Refactor `ping()`: check via YunAtt Cloud `getDeviceStatus()` thay vì TCP
3. Refactor `checkAllDeviceStatus()`: dùng cloud status thay TCP ping
4. Refactor `connect()` / `getUsers()` / `getAttendances()`: đánh deprecated hoặc xóa
5. Thêm `updateDevice()` method cho Edit feature

**OUTPUT:**
- `DeviceService` hoạt động 100% qua Cloud API
- Không import `zkteco-js` nữa (hoặc chỉ keep as optional)

**VERIFY:**
- [ ] `POST /api/devices` tạo device thành công, không lỗi 500
- [ ] `POST /api/devices/:id/ping` trả về `isOnline` chính xác từ cloud

---

#### Task 1.2: Fix Device Routes (Add Edit + Fix Ping)

| Field | Value |
|-------|-------|
| **Agent** | `backend-specialist` |
| **Skills** | `clean-code`, `api-patterns` |
| **Priority** | P0 |
| **Dependencies** | Task 1.1 |
| **Estimated** | 8 min |

**INPUT:**
- `Server/src/routes/device.route.ts`

**CHANGES:**
1. Sửa `POST /` handler: không cần `registerDevice()` nữa, dùng flow đơn giản
2. Sửa `POST /:id/ping` handler: dùng cloud ping
3. Thêm `PUT /:id` handler: update device info (name, location, model, serialNumber)
4. Thêm `GET /:id/stats` handler: trả về logs count, last sync, sync history

**OUTPUT:**
- CRUD hoàn chỉnh: GET list, POST create, PUT update, DELETE soft-delete
- Ping hoạt động qua cloud
- Stats endpoint mới

**VERIFY:**
- [ ] `PUT /api/devices/:id` update thành công
- [ ] `GET /api/devices/:id/stats` trả về dữ liệu đúng
- [ ] Ping endpoint trả kết quả từ cloud

---

### Phase 2: Backend Enhancements (P1)

---

#### Task 2.1: Device Stats Endpoint

| Field | Value |
|-------|-------|
| **Agent** | `backend-specialist` |
| **Skills** | `clean-code`, `database-design` |
| **Priority** | P1 |
| **Dependencies** | Task 1.2 |
| **Estimated** | 10 min |

**INPUT:**
- `AttendanceLog` model — đã có `deviceId` FK
- `Device` model — đã có `lastSyncAt`

**CHANGES:**
1. Thêm stats query: đếm logs theo device, group by date (last 7 days)
2. Trả về: `totalLogs`, `todayLogs`, `lastSyncAt`, `dailyLogCounts[]`
3. Thêm cloud device info merge (online/offline status from cloud)

**OUTPUT:**
```json
{
  "totalLogs": 1580,
  "todayLogs": 42,
  "lastSyncAt": "2026-04-09T07:30:00Z",
  "status": "online",
  "dailyLogCounts": [
    { "date": "2026-04-03", "count": 38 },
    { "date": "2026-04-04", "count": 41 }
  ]
}
```

**VERIFY:**
- [ ] Stats endpoint trả correct data
- [ ] Performance acceptable (< 500ms)

---

#### Task 2.2: Offline Alert Notification

| Field | Value |
|-------|-------|
| **Agent** | `backend-specialist` |
| **Skills** | `clean-code` |
| **Priority** | P1 |
| **Dependencies** | Task 1.1 |
| **Estimated** | 8 min |

**INPUT:**
- `Server/src/jobs/sync-attendance.job.ts` — cron chạy mỗi 5 phút
- `Server/src/models/notification.model.ts`
- `Server/src/services/notification.service.ts`

**CHANGES:**
1. Trong `runSync()`, sau khi check device status từ cloud:
   - Nếu device nào chuyển từ **online → offline** → tạo Notification cho Manager
   - Dùng `NotificationService` để lưu notification
2. Socket emit `device:offline` event cho managers
3. Rate limit: chỉ alert 1 lần / device / 30 phút (tránh spam)

**OUTPUT:**
- Managers nhận notification khi thiết bị mất kết nối
- Socket real-time event cho UI

**VERIFY:**
- [ ] Notification được tạo khi device offline
- [ ] Không spam (rate limited)
- [ ] Socket event emitted

---

### Phase 3: Frontend Service Layer (P1)

---

#### Task 3.1: Update Frontend DeviceAPI

| Field | Value |
|-------|-------|
| **Agent** | `frontend-specialist` |
| **Skills** | `clean-code` |
| **Priority** | P1 |
| **Dependencies** | Task 1.2, 2.1 |
| **Estimated** | 5 min |

**INPUT:**
- `Web/src/services/attendance.service.ts` — `deviceApi` object

**CHANGES:**
1. Thêm `update(id, data)` → `PUT /devices/:id`
2. Thêm `getStats(id)` → `GET /devices/:id/stats`
3. Thêm `getCloudDevices()` → `GET /attendance/cloud-status` (reuse existing)

**OUTPUT:**
- `deviceApi` hoàn chỉnh cho CRUD + Stats

**VERIFY:**
- [ ] Tất cả API calls work without 500 errors

---

### Phase 4: Frontend Components (P2)

---

#### Task 4.1: Refactor DeviceFormModal (Create + Edit)

| Field | Value |
|-------|-------|
| **Agent** | `frontend-specialist` |
| **Skills** | `frontend-design`, `clean-code` |
| **Priority** | P2 |
| **Dependencies** | Task 3.1 |
| **Estimated** | 10 min |

**INPUT:**
- `Web/src/components/devices/DeviceFormModal.tsx` — hiện chỉ hỗ trợ Create

**CHANGES:**
1. Thêm `device?: Device` prop (nếu có → Edit mode, không → Create mode)
2. Pre-fill form data khi Edit mode
3. Submit gọi `deviceApi.update(id, data)` thay vì `create(data)` khi Edit
4. Title dynamic: "Thêm thiết bị mới" / "Chỉnh sửa thiết bị"
5. Với Cloud-only: bỏ required IP/Port (set default `0.0.0.0:1`)
6. Thêm `Serial Number` field (required, dùng để match với YunAtt Cloud device)

**OUTPUT:**
- Modal hỗ trợ cả Create và Edit mode
- Cloud-friendly form (IP/Port optional)

**VERIFY:**
- [ ] Create mode tạo device mới thành công
- [ ] Edit mode cập nhật device thành công
- [ ] Form validation hoạt động cả 2 mode

---

#### Task 4.2: Create DeviceCard Component

| Field | Value |
|-------|-------|
| **Agent** | `frontend-specialist` |
| **Skills** | `frontend-design`, `clean-code` |
| **Priority** | P2 |
| **Dependencies** | Task 3.1 |
| **Estimated** | 10 min |

**INPUT:**
- Device data interface
- Design system: `@/styles/design-system.scss`

**CHANGES:**
1. Tạo `DeviceCard.tsx`: component hiển thị thông tin 1 thiết bị
2. Premium card design:
   - Status indicator (animated pulse cho online)
   - Device name + model
   - Key info (Serial, Location)
   - Quick stats (today's logs, last sync relative time)
   - Action buttons (Edit, Sync, Ping, Delete)
3. Tạo `DeviceCard.module.scss`: premium styles với design system tokens

**OUTPUT:**
- Reusable DeviceCard component
- Consistent with design system

**VERIFY:**
- [ ] Card renders correctly with all device states (online/offline/error)
- [ ] Action buttons trigger correct callbacks
- [ ] Responsive layout

---

#### Task 4.3: Create DeviceStatsSection Component

| Field | Value |
|-------|-------|
| **Agent** | `frontend-specialist` |
| **Skills** | `frontend-design` |
| **Priority** | P2 |
| **Dependencies** | Task 3.1 |
| **Estimated** | 8 min |

**INPUT:**
- Stats API response
- `StatCard` UI component (existing)

**CHANGES:**
1. Tạo `DeviceStatsSection.tsx`: overview section ở đầu page
2. Hiển thị:
   - Tổng thiết bị (online / offline)
   - Tổng logs hôm nay
   - Lần sync cuối (relative time)
   - Cloud connection status
3. Tạo styles: grid layout, consistent with design system

**OUTPUT:**
- Stats overview section
- Real-time data from API

**VERIFY:**
- [ ] Stats hiển thị đúng giá trị
- [ ] Loading state khi đang fetch

---

### Phase 5: UI Redesign — Devices Page (P2)

---

#### Task 5.1: Redesign Devices Page

| Field | Value |
|-------|-------|
| **Agent** | `frontend-specialist` |
| **Skills** | `frontend-design`, `clean-code` |
| **Priority** | P2 |
| **Dependencies** | Task 4.1, 4.2, 4.3 |
| **Estimated** | 15 min |

**INPUT:**
- Existing `page.tsx` — functional nhưng basic
- New components: `DeviceCard`, `DeviceStatsSection`, `DeviceFormModal`

**CHANGES:**
1. **Page layout redesign:**
   - TopBar: title + subtitle (device count + online count)
   - Actions: "Thêm thiết bị" + "Kiểm tra trạng thái" + "🔗 Cloud Status"
   - DeviceStatsSection: overview cards ở đầu
   - Device grid: sử dụng DeviceCard component
   - Empty state: premium design khi chưa có thiết bị

2. **Premium visuals:**
   - Animated online status dots (pulse animation)
   - Glassmorphism cards
   - Smooth transitions khi check status
   - Toast feedback cho actions (Ping, Sync, Delete)
   - Loading skeletons thay vì spinner đơn giản

3. **Interactive features:**
   - Click card → open Edit modal
   - Inline Ping result (toast with status)
   - Sync button với progress feedback
   - Auto-refresh device status mỗi 60s

4. **Responsive:** Grid 3 → 2 → 1 columns

**OUTPUT:**
- Fully redesigned Devices page
- Premium, modern UI
- All CRUD + monitoring features

**VERIFY:**
- [ ] Page renders correctly on desktop, tablet, mobile
- [ ] All actions work (Add, Edit, Delete, Ping, Sync, Check Status)
- [ ] Cloud status section works
- [ ] No console errors
- [ ] Premium look and feel

---

### Phase X: Verification

---

#### Task X.1: End-to-End Testing

| Field | Value |
|-------|-------|
| **Agent** | `debugger` |
| **Priority** | P3 |
| **Dependencies** | All previous tasks |

**Checklist:**
- [ ] Add device: form → API → DB → display on page
- [ ] Edit device: click card → form pre-filled → save → updated
- [ ] Delete device: confirm modal → soft delete → removed from grid
- [ ] Ping device: button → cloud API → toast result
- [ ] Sync device: button → cloud sync → logs processed → toast
- [ ] Check all status: button → cloud status → cards updated
- [ ] Cloud status: section shows connection + device count
- [ ] Stats: overview section shows correct numbers
- [ ] Offline alert: notification created when device offline
- [ ] Responsive: page works on all viewport sizes
- [ ] No runtime errors in console

---

## 🔗 Dependencies Graph

```mermaid
graph TD
    T1_1["1.1: Refactor DeviceService<br/>(Cloud-Only)"] --> T1_2["1.2: Fix Device Routes<br/>(Add Edit + Fix Ping)"]
    T1_1 --> T2_2["2.2: Offline Alert"]
    T1_2 --> T2_1["2.1: Device Stats Endpoint"]
    T1_2 --> T3_1["3.1: Update Frontend<br/>DeviceAPI"]
    T2_1 --> T3_1
    T3_1 --> T4_1["4.1: DeviceFormModal<br/>(Create + Edit)"]
    T3_1 --> T4_2["4.2: DeviceCard<br/>Component"]
    T3_1 --> T4_3["4.3: DeviceStatsSection"]
    T4_1 --> T5_1["5.1: Redesign<br/>Devices Page"]
    T4_2 --> T5_1
    T4_3 --> T5_1
    T5_1 --> TX_1["X.1: E2E Testing"]
    T2_2 --> TX_1
```

---

## ⚠️ Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|-----------|
| YunAtt Cloud API downtime | Device status unreachable | Graceful fallback: show "Không thể kết nối cloud" instead of 500 |
| Cloud session expired during check | API calls fail | Auto-retry logic already in `YunAttCloudService.apiCall()` |
| Device serial mismatch | Logs not mapped to device | Validate serial number format in form |
| Rate limiting from YunAtt | Too many ping requests | Debounce ping button (5s cooldown) |

---

## 📌 Implementation Priority Order

| # | Task | Agent | Parallel? |
|---|------|-------|-----------|
| 1 | Task 1.1: Refactor DeviceService | backend-specialist | Start |
| 2 | Task 1.2: Fix Routes | backend-specialist | After 1.1 |
| 3 | Task 2.1: Stats Endpoint | backend-specialist | After 1.2 |
| 4 | Task 2.2: Offline Alert | backend-specialist | Parallel with 2.1 |
| 5 | Task 3.1: Frontend API | frontend-specialist | After 2.1 |
| 6 | Task 4.1-4.3: Components | frontend-specialist | Parallel, after 3.1 |
| 7 | Task 5.1: Page Redesign | frontend-specialist | After 4.x |
| 8 | Task X.1: E2E Testing | debugger | After all |
