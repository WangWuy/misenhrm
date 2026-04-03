import { Router, Request, Response, NextFunction } from "express";
import { validateBody } from "../middlewares/validate.middleware";
import { requireAuth } from "../middlewares/auth.middleware";
import { UserRole } from "../constants/permissions.constant";
import { EmployeeShiftAssignmentService } from "../services/employee-shift-assignment.service";
import { AttendanceService } from "../services/attendance.service";
import { OK } from "../utils/response.helper";
import { ForbiddenError, BadRequestError } from "../errors";
import { assignShiftSchema, batchShiftSchema, bulkAssignShiftSchema } from "../validators/employee-shift.validator";
import { getSocketInstance } from "../jobs/socket-registry";

const router = Router({ mergeParams: true });

router.use(requireAuth);

function ensureManager(actorRole: number) {
  if (actorRole !== (UserRole.MANAGER as number)) {
    throw new ForbiddenError("Bạn không có quyền xếp ca");
  }
}

async function recalculateAndEmit(employeeId: number, dates: string[]) {
  const changedDates = await AttendanceService.recalculateEmployeeAttendanceForDates(employeeId, dates);
  if (changedDates.length === 0) return;

  const io = getSocketInstance();
  if (!io) return;

  changedDates.forEach((date) => {
    io.to(`user:${employeeId}`).emit("attendance:updated", {
      employeeId,
      date,
      timestamp: new Date().toISOString(),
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
    ensureManager(Number(req.user!.role));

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
      ensureManager(Number(req.user!.role));

      const { assignmentType, workScheduleId, date, overrideStartTime, overrideEndTime, overrideLunchStart, overrideLunchEnd } = req.body;
      const assignment = await EmployeeShiftAssignmentService.assign(employeeId, {
        assignmentType,
        workScheduleId,
        date,
        overrideStartTime,
        overrideEndTime,
        overrideLunchStart,
        overrideLunchEnd,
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
      ensureManager(Number(req.user!.role));

      const { assignmentType, workScheduleId, dates, overrideStartTime, overrideEndTime, overrideLunchStart, overrideLunchEnd } = req.body;
      const results = await EmployeeShiftAssignmentService.bulkAssign(employeeId, {
        assignmentType,
        workScheduleId,
        dates,
        overrideStartTime,
        overrideEndTime,
        overrideLunchStart,
        overrideLunchEnd,
      }, actorId);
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
      ensureManager(Number(req.user!.role));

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
      ensureManager(Number(req.user!.role));

      await EmployeeShiftAssignmentService.removeAssignment(employeeId, req.params.date);
      await recalculateAndEmit(employeeId, [req.params.date]);
      OK.Result(res, null, "Đã xoá lịch ca, nhân viên sẽ dùng ca mặc định");
    } catch (error) {
      next(error);
    }
  }
);

export default router;
