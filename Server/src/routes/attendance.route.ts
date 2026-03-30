import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { checkPermission } from "../middlewares/permission.middleware";
import { validateBody, validateParams } from "../middlewares/validate.middleware";
import { PERMISSIONS, UserRole } from "../constants/permissions.constant";
import { AttendanceService } from "../services/attendance.service";
import { AttendanceSyncService } from "../services/attendance-sync.service";
import { AttendanceAccessService } from "../services/attendance-access.service";
import { OK, Err } from "../utils/response.helper";
import {
  attendanceRecordParamsSchema,
  attendanceRecordUpdateSchema,
} from "../validators/attendance.validator";
import { extractAuditInfo } from "../utils/request-audit";
import { getSocketInstance } from "../jobs/socket-registry";

const router = Router();

router.use(requireAuth);

const ensureAttendanceAccess = (mode: "view" | "edit") => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await AttendanceAccessService.getAccessForUser(Number(req.user!.id), Number(req.params.id));
      const allowed = mode === "edit" ? access.canEdit : access.canView;

      if (!allowed) {
        return Err.Forbidden(
          res,
          mode === "edit"
            ? "Bạn không có quyền sửa công của nhân viên này"
            : "Bạn không có quyền xem công của nhân viên này"
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

function emitAttendanceUpdated(recipientUserIds: number[], employeeId: number, date: string) {
  const io = getSocketInstance();
  if (!io) return;

  const uniqueRecipientIds = [...new Set(recipientUserIds)];
  uniqueRecipientIds.forEach((recipientUserId) => {
    io.to(`user:${recipientUserId}`).emit("attendance:updated", {
      employeeId,
      date,
      timestamp: new Date().toISOString(),
    });
  });

  io
    .to(`role:${UserRole.MANAGER}`)
    .emit("attendance:updated", {
      employeeId,
      date,
      timestamp: new Date().toISOString(),
    });
}

router.get("/today", checkPermission(PERMISSIONS.ATTENDANCE.VIEW_ALL),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const dashboard = await AttendanceService.getTodayDashboard();
      OK.Result(res, dashboard);
    } catch (error) {
      next(error);
    }
  }
);

router.get("/accessible-employees", checkPermission(PERMISSIONS.ATTENDANCE.VIEW),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await AttendanceService.getAccessibleEmployees(Number(req.user!.id));
      OK.Result(res, data);
    } catch (error) {
      next(error);
    }
  }
);

router.get("/my", checkPermission(PERMISSIONS.ATTENDANCE.VIEW),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
      const data = await AttendanceService.getMyAttendance(Number(userId), month);
      OK.Result(res, data);
    } catch (error) {
      next(error);
    }
  }
);

router.get("/employee/:id", ensureAttendanceAccess("view"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
      const data = await AttendanceService.getEmployeeAttendance(Number(req.params.id), month);
      OK.Result(res, data);
    } catch (error) {
      next(error);
    }
  }
);

router.get("/employee/:id/logs", ensureAttendanceAccess("view"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = (req.query.date as string) || new Date().toISOString().split("T")[0];
      const logs = await AttendanceService.getEmployeeLogs(Number(req.params.id), date);
      OK.Result(res, logs);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  "/employee/:id/records/:date",
  validateParams(attendanceRecordParamsSchema),
  validateBody(attendanceRecordUpdateSchema),
  ensureAttendanceAccess("edit"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await AttendanceService.updateEmployeeAttendanceRecord({
        actorUserId: Number(req.user!.id),
        employeeId: Number(req.params.id),
        date: req.params.date,
        checkInTime: req.body.checkInTime,
        checkOutTime: req.body.checkOutTime,
        note: req.body.note,
        auditInfo: req.auditInfo || extractAuditInfo(req),
      });

      emitAttendanceUpdated(result.recipientUserIds, Number(req.params.id), req.params.date);
      OK.Result(res, result.record, "Cập nhật công thành công");
    } catch (error) {
      next(error);
    }
  }
);

router.get("/timesheet", checkPermission(PERMISSIONS.ATTENDANCE.VIEW_ALL),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
      const name = req.query.name as string | undefined;
      const status = req.query.status
        ? (req.query.status as string).split(",").map(Number).filter(Boolean)
        : undefined;
      const parsedRole = req.query.role ? Number(req.query.role) : undefined;
      const role = parsedRole && [UserRole.MANAGER, UserRole.EMPLOYEE].includes(parsedRole as UserRole)
        ? parsedRole
        : undefined;
      const data = await AttendanceService.getTimesheet({ month, name, status, role });
      OK.Result(res, data);
    } catch (error) {
      next(error);
    }
  }
);

router.get("/schedule-board", checkPermission(PERMISSIONS.ATTENDANCE.VIEW_ALL),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
      const name = req.query.name as string | undefined;
      const parsedRole = req.query.role ? Number(req.query.role) : undefined;
      const role = parsedRole && [UserRole.MANAGER, UserRole.EMPLOYEE].includes(parsedRole as UserRole)
        ? parsedRole
        : undefined;
      const data = await AttendanceService.getScheduleBoard({ month, name, role });
      OK.Result(res, data);
    } catch (error) {
      next(error);
    }
  }
);

router.get("/day-summary", checkPermission(PERMISSIONS.ATTENDANCE.VIEW_ALL),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = (req.query.date as string) || new Date().toISOString().split("T")[0];
      const parsedRole = req.query.role ? Number(req.query.role) : undefined;
      const role = parsedRole && [UserRole.MANAGER, UserRole.EMPLOYEE].includes(parsedRole as UserRole)
        ? parsedRole
        : undefined;
      const data = await AttendanceService.getDaySummary(date, { role });
      OK.Result(res, data);
    } catch (error) {
      next(error);
    }
  }
);

router.post("/sync", checkPermission(PERMISSIONS.ATTENDANCE.MANAGE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = (req.query.date as string) || new Date().toISOString().split("T")[0];

      let cloudSynced = 0;
      try {
        cloudSynced = await AttendanceSyncService.syncFromCloud(date);
      } catch {
        // Cloud sync failed, fallback to direct device sync
      }

      let deviceResults: any[] = [];
      try {
        deviceResults = await AttendanceSyncService.syncAllDevices();
      } catch {
        // Direct sync not available
      }

      const processed = await AttendanceSyncService.processLogsForDate(date);

      OK.Result(res, {
        cloudSynced,
        deviceResults,
        processedRecords: processed.processedCount,
      }, "Đồng bộ thành công");
    } catch (error) {
      next(error);
    }
  }
);

router.post("/sync/cloud", checkPermission(PERMISSIONS.ATTENDANCE.MANAGE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = (req.query.date as string) || new Date().toISOString().split("T")[0];
      const synced = await AttendanceSyncService.syncFromCloud(date);
      const processed = await AttendanceSyncService.processLogsForDate(date);

      OK.Result(res, { cloudSynced: synced, processedRecords: processed.processedCount }, "Đồng bộ từ Cloud thành công");
    } catch (error) {
      next(error);
    }
  }
);

router.get("/cloud-status", checkPermission(PERMISSIONS.ATTENDANCE.MANAGE),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { YunAttCloudService } = await import("../services/yunatt-cloud.service");
      const cloud = new YunAttCloudService();

      const connection = await cloud.testConnection();
      const devices = connection.connected ? await cloud.getDevices() : [];

      OK.Result(res, { connection, devices });
    } catch (error) {
      next(error);
    }
  }
);

router.get("/sync-status", checkPermission(PERMISSIONS.ATTENDANCE.MANAGE),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { getSyncStatus } = await import("../jobs/sync-attendance.job");
      OK.Result(res, getSyncStatus());
    } catch (error) {
      next(error);
    }
  }
);

export default router;
