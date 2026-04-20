# PLAN: Employee Field Cleanup & Avatar Cloud Sync

> **Created**: 2026-04-20  
> **Status**: 📋 Ready for Review  
> **Scope**: Backend (Server) + Frontend (Web)  
> **Risk**: ⚠️ Medium — DB schema changes + field rename across entire codebase

---

## 📌 Tổng quan yêu cầu

| # | Yêu cầu | Mức độ |
|---|---------|--------|
| 1 | Lấy avatar từ YunAtt Cloud khi sync nhân viên | Feature |
| 2 | Bỏ `employeeCode`, bỏ cột "Khuôn mặt ID", đổi `fingerprintId` → `faceId`, cột "Mã NV" hiển thị `faceId` | Refactor |
| 3 | Bỏ `position`, bỏ cột "Chức vụ" | Refactor |
| 4 | Tự động gán `hireDate = createdAt` khi tạo tài khoản | Logic change |

---

## 📊 Impact Analysis

### Files Affected

#### Server (Backend) — 11 files

| File | Changes |
|------|---------|
| `models/user.model.ts` | Remove `employeeCode`, `position`. Rename `fingerprintId` → `faceId`. Auto-set `hireDate` in hook. |
| `models/attendance-log.model.ts` | Rename `fingerprintId` → `faceId` (column + indexes) |
| `validators/employee.validator.ts` | Remove `employeeCode`, `position`, `hireDate` from create. Rename `fingerprintId` → `faceId` |
| `validators/user.validator.ts` | Remove `position` from create/update schemas |
| `services/employee.service.ts` | Remove `employeeCode`/`position` refs, rename `fingerprintId` → `faceId`, auto-set `hireDate` |
| `services/attendance-sync.service.ts` | Rename all `fingerprintId` → `faceId` (~15 occurrences) |
| `services/attendance.service.ts` | Remove `employeeCode` from types/queries. Rename `fingerprintId` → `faceId` |
| `services/yunatt-cloud.service.ts` | Add avatar/photo fetching from cloud API |
| `routes/employee.route.ts` | Rename fingerprint endpoint, update messages |
| `scripts/seed.ts` | Remove `employeeCode`, rename `fingerprintId` → `faceId` |
| `server.ts` | Remove `employeeCode` from admin seed |

#### Web (Frontend) — 8 files

| File | Changes |
|------|---------|
| `types/user.ts` | Remove `employeeCode`, `position`. Rename `fingerprintId` → `faceId` |
| `app/(admin)/employees/page.tsx` | Remove "Chức vụ" + "Khuôn mặt ID" columns. "Mã NV" shows `faceId` |
| `components/employees/EmployeeFormModal.tsx` | Remove `employeeCode`/`position`. Rename `fingerprintId` → `faceId` |
| `app/(admin)/attendance/attendance.types.ts` | Remove `employeeCode` from all interfaces |
| `app/(admin)/attendance/attendance.utils.ts` | Remove `employeeCode` from mapping |
| `app/(admin)/attendance/components/DaySummaryView.tsx` | Remove `emp.employeeCode` display |
| `app/(admin)/attendance/components/TimesheetTable.tsx` | Remove `row.employee.employeeCode` display |
| `app/(admin)/profile/page.tsx` | Remove `employeeCode`/`position` from interface + display |

---

## 🔧 Implementation Phases

### Phase 1: Backend — Model & Schema Changes
**Priority**: 🔴 Critical (must be done first — all other changes depend on this)

#### Task 1.1: User Model — Remove fields & rename
**File**: `Server/src/models/user.model.ts`

**Changes**:
- Remove `employeeCode` from: `UserAttributes`, `UserCreationAttributes`, class properties, `User.init()`, indexes
- Remove `position` from: `UserAttributes`, `UserCreationAttributes`, class properties, `User.init()`
- Rename `fingerprintId` → `faceId` in: `UserAttributes`, `UserCreationAttributes`, class properties, `User.init()`, indexes
- Add `beforeCreate` hook to auto-set `hireDate = new Date()` if not provided

> ⚠️ **WARNING**: DB column rename (`fingerprintId` → `faceId`) requires manual SQL migration first. Sequelize `alter` will ADD new column + DROP old, losing existing data.

#### Task 1.2: AttendanceLog Model — Rename field
**File**: `Server/src/models/attendance-log.model.ts`

**Changes**:
- Rename `fingerprintId` → `faceId` in: `AttendanceLogAttributes`, `AttendanceLogCreationAttributes`, class properties, `AttendanceLog.init()`, indexes (including unique constraint `unique_scan_record`)

#### Task 1.3: Validators — Remove & rename fields
**File**: `Server/src/validators/employee.validator.ts`

- `createEmployeeSchema`: Remove `employeeCode`, `position`, `hireDate`. Rename `fingerprintId` → `faceId`
- `updateEmployeeSchema`: Remove `employeeCode`, `position`. Rename `fingerprintId` → `faceId`

**File**: `Server/src/validators/user.validator.ts`

- `createUserSchema`: Remove `position`
- `updateUserSchema`: Remove `position`

---

### Phase 2: Backend — Service & Route Logic
**Priority**: 🟡 High

#### Task 2.1: Employee Service
**File**: `Server/src/services/employee.service.ts`

- `findAll()`: Remove `employeeCode` from search `Op.or` conditions
- `create()`: Remove `employeeCode`/`position` from data type. Rename `fingerprintId` → `faceId`. Auto-set `hireDate: new Date()`
- `update()`: Remove `employeeCode`/`position`. Rename `fingerprintId` → `faceId`
- `assignFingerprint()` → rename to `assignFaceId()`. Update all internal refs
- `syncYunatt()`: Rename `fingerprintId` → `faceId`. **Add avatar URL fetch + save logic**

#### Task 2.2: Attendance Sync Service
**File**: `Server/src/services/attendance-sync.service.ts`

- All `fingerprintId` → `faceId` (≈15 occurrences)
- Comments updated accordingly

#### Task 2.3: Attendance Service
**File**: `Server/src/services/attendance.service.ts`

- `DaySummaryEmployee` interface: Remove `employeeCode`
- `BoardEmployee` interface: Remove `employeeCode`
- All `User.findAll()` attribute lists: Remove `"employeeCode"`, replace `"fingerprintId"` → `"faceId"` where needed
- Timesheet response object: Remove `employeeCode` mapping

#### Task 2.4: YunAtt Cloud Service — Avatar Fetching
**File**: `Server/src/services/yunatt-cloud.service.ts`

- The `YunAttStaff` interface needs investigation for photo fields from `/staff/query` API
- Add avatar download logic: if cloud returns a photo URL, download to `uploads/avatars/` and set `avatarUrl`
- The `logimage` field from `YunAttRawPunchRecord` is scan-time photos, NOT profile avatars
- **Approach**: During `syncYunatt()` in employee.service.ts, after creating/finding user, check if cloud staff has photo → download → save as `avatarUrl`

> ⚠️ **IMPORTANT**: Need to verify what fields the YunAtt `/staff/query` API actually returns for photo/avatar. May need to call a separate endpoint or use `logimage` from latest punch record as fallback.

#### Task 2.5: Employee Route
**File**: `Server/src/routes/employee.route.ts`

- `PATCH /:id/fingerprint` → rename to `PATCH /:id/face-id`
- Update request body: `req.body.fingerprintId` → `req.body.faceId`
- Update success message: "Gán Face ID thành công"

#### Task 2.6: Seed & Server Bootstrap
**Files**: `Server/src/scripts/seed.ts`, `Server/src/server.ts`

- Remove all `employeeCode` from seed data
- Rename `fingerprintId` → `faceId` in seed data
- Remove `employeeCode` from admin bootstrap in `server.ts`

---

### Phase 3: Frontend — Types & UI
**Priority**: 🟡 High

#### Task 3.1: Type Definitions
**File**: `Web/src/types/user.ts`

- Remove `employeeCode`, `position`
- Rename `fingerprintId` → `faceId`

#### Task 3.2: Employee List Page
**File**: `Web/src/app/(admin)/employees/page.tsx`

- `Employee` interface: Remove `employeeCode`, `position`. Rename `fingerprintId` → `faceId`
- Table headers: Remove "Chức vụ", "Khuôn mặt ID". Keep "Mã NV" → shows `faceId`
- Table body:
  - "Mã NV" td: `{emp.faceId ?? '--'}` (was `{emp.employeeCode || '--'}`)
  - Remove position td
  - Remove fingerprintId/Khuôn mặt ID td
- `colSpan` on empty row: 7 → 5

#### Task 3.3: Employee Form Modal
**File**: `Web/src/components/employees/EmployeeFormModal.tsx`

- `EmployeeData` + `EmployeeFormData` interfaces: Rename field
- `INITIAL_FORM`: Rename key
- Form load (useEffect): Rename field mapping
- `handleSubmit()`: Rename payload field
- Form UI: Label "Khuôn mặt / Staff ID" → "Face ID"

#### Task 3.4: Attendance Types & Utils
- Remove `employeeCode` from all interfaces in `attendance.types.ts`
- Remove `employeeCode` mapping in `attendance.utils.ts`

#### Task 3.5: Attendance Components
- `DaySummaryView.tsx`: Remove `{emp.employeeCode && <span>...}` block
- `TimesheetTable.tsx`: Remove `{row.employee.employeeCode && <span>...}` block

#### Task 3.6: Profile Page
- Remove `employeeCode`, `position` from `UserProfile` interface
- Remove "Mã nhân viên" read-only field (or repurpose to show `faceId`)

---

### Phase 4: Database Migration
**Priority**: 🔴 Must run BEFORE code deployment

#### SQL Migration Script:
```sql
-- Step 1: Rename columns (preserves data)
ALTER TABLE "Users" RENAME COLUMN "fingerprintId" TO "faceId";
ALTER TABLE "AttendanceLogs" RENAME COLUMN "fingerprintId" TO "faceId";

-- Step 2: Recreate indexes with new name
DROP INDEX IF EXISTS "unique_scan_record";
CREATE UNIQUE INDEX "unique_scan_record" ON "AttendanceLogs" ("faceId", "deviceId", "timestamp");

-- Step 3 (Optional): Drop unused columns
-- ALTER TABLE "Users" DROP COLUMN IF EXISTS "employeeCode";
-- ALTER TABLE "Users" DROP COLUMN IF EXISTS "position";
```

#### Strategy:
1. Run SQL migration on database
2. Deploy updated code
3. Sequelize `alter: true` will see columns already exist → no data loss

---

## ✅ Verification Checklist

| # | Check | How to Verify |
|---|-------|--------------|
| 1 | Server compiles | `npx tsc --noEmit` |
| 2 | Employee list loads | Open /employees → verify columns: Mã NV (faceId), Họ tên, Tên đăng nhập, Vai trò, Trạng thái |
| 3 | Employee create works | Create employee → verify `hireDate` auto-set, no `employeeCode`/`position` fields |
| 4 | Employee edit works | Edit employee → verify `faceId` field, no old fields |
| 5 | YunAtt sync → avatars | Click "Đồng bộ" → verify avatars fetched and displayed |
| 6 | Timesheet loads | Open /attendance → verify no `employeeCode` in display |
| 7 | Day summary works | Switch to day view → verify employee cards show correctly |
| 8 | Profile page works | Open /profile → verify no `employeeCode`/`position` |
| 9 | Attendance cron works | Trigger sync → verify `faceId` mapping works |

---

## 🔀 Execution Order

```
Phase 4 (DB Migration SQL)
  → Phase 1 (Models + Validators)
    → Phase 2 (Services + Routes)
      → Phase 3 (Frontend)
        → Verify
```
