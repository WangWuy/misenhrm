import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { checkPermission } from "../middlewares/permission.middleware";
import { PERMISSIONS } from "../constants/permissions.constant";
import { ExportService } from "../services/export.service";

const router = Router();

router.use(requireAuth);

/**
 * GET /api/export/timesheet?month=2026-03
 * Download Excel timesheet
 */
router.get("/timesheet", checkPermission(PERMISSIONS.ATTENDANCE.EXPORT),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);

      const buffer = await ExportService.generateTimesheetExcel(month);

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename=bang-cong-${month}.xlsx`);
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
