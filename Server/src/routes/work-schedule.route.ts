import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { checkAnyPermission, checkPermission } from "../middlewares/permission.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { PERMISSIONS } from "../constants/permissions.constant";
import { WorkScheduleService } from "../services/work-schedule.service";
import { OK } from "../utils/response.helper";
import { createWorkScheduleSchema, updateWorkScheduleSchema } from "../validators/work-schedule.validator";

const router = Router();

router.use(requireAuth);

/**
 * GET /api/work-schedule
 */
router.get(
  "/",
  checkAnyPermission(PERMISSIONS.SETTINGS.VIEW, PERMISSIONS.ATTENDANCE.VIEW),
  async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const schedules = await WorkScheduleService.findAll();
    OK.Result(res, schedules);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/work-schedule
 */
router.post(
  "/",
  checkPermission(PERMISSIONS.SETTINGS.MANAGE),
  validateBody(createWorkScheduleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schedule = await WorkScheduleService.create(req.body);
      OK.Created(res, schedule, "Tạo ca làm việc thành công");
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /api/work-schedule/:id
 */
router.put(
  "/:id",
  checkPermission(PERMISSIONS.SETTINGS.MANAGE),
  validateBody(updateWorkScheduleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schedule = await WorkScheduleService.update(Number(req.params.id), req.body);
      OK.Result(res, schedule, "Cập nhật giờ làm việc thành công");
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/work-schedule/:id
 */
router.delete(
  "/:id",
  checkPermission(PERMISSIONS.SETTINGS.MANAGE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await WorkScheduleService.delete(Number(req.params.id));
      OK.Result(res, null, "Xoá ca làm việc thành công");
    } catch (error) {
      next(error);
    }
  }
);

export default router;
