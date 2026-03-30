import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { checkPermission } from "../middlewares/permission.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { PERMISSIONS } from "../constants/permissions.constant";
import { UserRole } from "../constants/permissions.constant";
import { EmployeeService } from "../services/employee.service";
import { OK, Err } from "../utils/response.helper";
import { createEmployeeSchema, updateEmployeeSchema } from "../validators/employee.validator";
import { attendanceViewerSchema } from "../validators/attendance.validator";

const router = Router();

// All routes require auth
router.use(requireAuth);

/**
 * GET /api/employees
 */
router.get("/", checkPermission(PERMISSIONS.EMPLOYEES.VIEW), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page, limit, search, status } = req.query;
    const result = await EmployeeService.findAll({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search: search as string,
      status: status ? Number(status) : undefined,
    });
    OK.Paginated(res, result.employees as any, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/employees/:id
 */
router.get("/:id", checkPermission(PERMISSIONS.EMPLOYEES.VIEW), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = await EmployeeService.findById(Number(req.params.id));
    if (!employee) return Err.NotFound(res, "Nhân viên không tồn tại");
    OK.Result(res, employee);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/employees/:id/attendance-viewers
 */
router.get("/:id/attendance-viewers", checkPermission(PERMISSIONS.EMPLOYEES.UPDATE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewers = await EmployeeService.getAttendanceViewers(Number(req.params.id));
    OK.Result(res, { viewers });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/employees/:id/attendance-viewers
 */
router.put(
  "/:id/attendance-viewers",
  checkPermission(PERMISSIONS.EMPLOYEES.UPDATE),
  validateBody(attendanceViewerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const viewers = await EmployeeService.updateAttendanceViewers(Number(req.params.id), req.body.viewerUserIds || []);
      OK.Result(res, { viewers }, "Cập nhật phân quyền attendance thành công");
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/employees
 */
router.post(
  "/",
  checkPermission(PERMISSIONS.EMPLOYEES.CREATE),
  validateBody(createEmployeeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = { ...req.body };
    if (req.user?.role !== UserRole.MANAGER) {
      payload.role = UserRole.EMPLOYEE;
    }

    const employee = await EmployeeService.create(payload);
    OK.Created(res, employee.toSafeJSON(), "Thêm nhân viên thành công");
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/employees/:id
 */
router.put(
  "/:id",
  checkPermission(PERMISSIONS.EMPLOYEES.UPDATE),
  validateBody(updateEmployeeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = { ...req.body };
    if (req.user?.role !== UserRole.MANAGER) {
      delete payload.role;
      delete payload.status;
    }

    const employee = await EmployeeService.update(Number(req.params.id), payload);
    OK.Result(res, employee.toSafeJSON(), "Cập nhật nhân viên thành công");
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/employees/:id/fingerprint
 */
router.patch("/:id/fingerprint", checkPermission(PERMISSIONS.EMPLOYEES.UPDATE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { fingerprintId } = req.body;
    if (!fingerprintId && fingerprintId !== 0) return Err.BadRequest(res, "fingerprintId là bắt buộc");
    const employee = await EmployeeService.assignFingerprint(Number(req.params.id), Number(fingerprintId));
    OK.Result(res, employee.toSafeJSON(), "Gán vân tay thành công");
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/employees/:id/resign
 */
router.patch("/:id/resign", checkPermission(PERMISSIONS.EMPLOYEES.UPDATE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = await EmployeeService.markResigned(Number(req.params.id));
    OK.Result(res, employee.toSafeJSON(), "Đánh dấu nghỉ việc thành công");
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/employees/:id
 */
router.delete("/:id", checkPermission(PERMISSIONS.EMPLOYEES.DELETE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = await EmployeeService.findById(Number(req.params.id));
    if (!employee) return Err.NotFound(res, "Nhân viên không tồn tại");
    await employee.update({ isDelete: true });
    OK.Result(res, null, "Xóa nhân viên thành công");
  } catch (error) {
    next(error);
  }
});

export default router;
