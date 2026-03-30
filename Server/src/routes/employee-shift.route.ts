import { Router, Request, Response, NextFunction } from "express";
import { validateBody } from "../middlewares/validate.middleware";
import { requireAuth } from "../middlewares/auth.middleware";
import { UserRole } from "../constants/permissions.constant";
import { EmployeeShiftAssignmentService } from "../services/employee-shift-assignment.service";
import { AttendanceAccessService } from "../services/attendance-access.service";
import { AttendanceService } from "../services/attendance.service";
import { OK } from "../utils/response.helper";
import { ForbiddenError, BadRequestError } from "../errors";
import { assignShiftSchema, batchShiftSchema, bulkAssignShiftSchema } from "../validators/employee-shift.validator";
import { getSocketInstance } from "../jobs/socket-registry";

const router = Router({ mergeParams: true });

router.use(requireAuth);

// ============================================================
// HELPER: check if caller can manage shifts for a given employee
// Admin / HR → always yes | AttendanceViewer → only their assigned
// ============================================================

async function canManageShifts(actorId: number, actorRole: number, employeeId: number): Promise<boolean> {
  if (actorRole === (UserRole.MANAGER as number)) return true;
  const access = await AttendanceAccessService.getAccessForUser(actorId, employeeId);
  return access.canEdit;
}

async function recalculateAndEmit(employeeId: number, dates: string[]) {
  const changedDates = await AttendanceService.recalculateEmployeeAttendanceForDates(employeeId, dates);
  if (changedDates.length === 0) return;

  const io = getSocketInstance();
  if (!io) return;

  const recipientUserIds = [
    employeeId,
    ...(await AttendanceAccessService.getViewerIdsForEmployee(employeeId)),
  ];
  const uniqueRecipientIds = [...new Set(recipientUserIds)];

  changedDates.forEach((date) => {
    uniqueRecipientIds.forEach((recipientUserId) => {
      io.to(`user:${recipientUserId}`).emit("attendance:updated", {
        employeeId,
        date,
        timestamp: new Date().toISOString(),
      });
    });

    io.to(`role:${UserRole.MANAGER}`).emit("attendance:updated", {
      employeeId,
      date,
      timestamp: new Date().toISOString(),
    });
  });
}

/**
 * GET /api/employees/:id/shifts?start=YYYY-MM-DD&end=YYYY-MM-DD
 */
router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employeeId = Number(req.params.id);
    const actorId = Number(req.user!.id);

    const access = await AttendanceAccessService.getAccessForUser(actorId, employeeId);
    if (!access.canView) throw new ForbiddenError("Bạn không có quyền xem lịch ca của nhân viên này");

    const { start, end } = req.query as { start?: string; end?: string };
    if (!start || !end) throw new BadRequestError("Cần truyền start và end (YYYY-MM-DD)");

    const assignments = await EmployeeShiftAssignmentService.getAssignments(employeeId, start, end);
    OK.Result(res, assignments);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/employees/:id/shifts
 * Assign a single day shift
 */
router.post(
  "/",
  validateBody(assignShiftSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = Number(req.params.id);
      const actorId = Number(req.user!.id);
      const actorRole = Number(req.user!.role);

      if (!(await canManageShifts(actorId, actorRole, employeeId))) {
        throw new ForbiddenError("Bạn không có quyền xếp ca cho nhân viên này");
      }

      const { workScheduleId, date, overrideStartTime, overrideEndTime } = req.body;
      const assignment = await EmployeeShiftAssignmentService.assign(employeeId, {
        workScheduleId,
        date,
        overrideStartTime,
        overrideEndTime,
      }, actorId);
      await recalculateAndEmit(employeeId, [date]);
      OK.Created(res, assignment, "Gán ca làm việc thành công");
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/employees/:id/shifts/bulk
 * Bulk assign same shift to multiple days
 */
router.post(
  "/bulk",
  validateBody(bulkAssignShiftSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = Number(req.params.id);
      const actorId = Number(req.user!.id);
      const actorRole = Number(req.user!.role);

      if (!(await canManageShifts(actorId, actorRole, employeeId))) {
        throw new ForbiddenError("Bạn không có quyền xếp ca cho nhân viên này");
      }

      const { workScheduleId, dates, overrideStartTime, overrideEndTime } = req.body;
      const results = await EmployeeShiftAssignmentService.bulkAssign(
        employeeId,
        workScheduleId,
        dates,
        actorId,
        { overrideStartTime, overrideEndTime }
      );
      await recalculateAndEmit(employeeId, dates);
      OK.Result(res, { assigned: results.length }, `Đã xếp ca cho ${results.length} ngày`);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/batch",
  validateBody(batchShiftSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = Number(req.params.id);
      const actorId = Number(req.user!.id);
      const actorRole = Number(req.user!.role);

      if (!(await canManageShifts(actorId, actorRole, employeeId))) {
        throw new ForbiddenError("Bạn không có quyền xếp ca cho nhân viên này");
      }

      const result = await EmployeeShiftAssignmentService.applyBatch(employeeId, actorId, req.body);
      await recalculateAndEmit(employeeId, result.dates);
      OK.Result(
        res,
        {
          dates: result.dates,
          assignments: result.assignments,
        },
        req.body.mode === "reset"
          ? `Đã trả về lịch mặc định cho ${result.dates.length} ngày`
          : `Đã áp dụng lịch làm cho ${result.dates.length} ngày`
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/employees/:id/shifts/:date
 * Remove single day shift (revert to default)
 */
router.delete(
  "/:date",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = Number(req.params.id);
      const actorId = Number(req.user!.id);
      const actorRole = Number(req.user!.role);

      if (!(await canManageShifts(actorId, actorRole, employeeId))) {
        throw new ForbiddenError("Bạn không có quyền xếp ca cho nhân viên này");
      }

      await EmployeeShiftAssignmentService.removeAssignment(employeeId, req.params.date);
      await recalculateAndEmit(employeeId, [req.params.date]);
      OK.Result(res, null, "Đã xoá lịch ca, nhân viên sẽ dùng ca mặc định");
    } catch (error) {
      next(error);
    }
  }
);

export default router;
