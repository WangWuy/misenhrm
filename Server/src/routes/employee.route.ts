import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { checkPermission } from "../middlewares/permission.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { PERMISSIONS } from "../constants/permissions.constant";
import { UserRole } from "../constants/permissions.constant";
import { EmployeeService } from "../services/employee.service";
import { OK, Err } from "../utils/response.helper";
import { createEmployeeSchema, updateEmployeeSchema } from "../validators/employee.validator";
import { uploadAvatar } from "../middlewares/upload.middleware";
import { User } from "../models/user.model";
import path from "path";
import fs from "fs";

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
 * GET /api/employees/deleted
 */
router.get("/deleted", checkPermission(PERMISSIONS.EMPLOYEES.VIEW), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page, limit, search } = req.query;
    const result = await EmployeeService.findAllDeleted({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search: search as string,
    });
    OK.Paginated(res, result.employees as any, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/employees/:id/rollback
 */
router.patch("/:id/rollback", checkPermission(PERMISSIONS.EMPLOYEES.UPDATE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = await EmployeeService.restoreDeleted(Number(req.params.id));
    OK.Result(res, employee.toSafeJSON(), "Khôi phục nhân viên thành công");
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/employees/:id/hard-delete
 */
router.delete("/:id/hard-delete", checkPermission(PERMISSIONS.EMPLOYEES.DELETE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    await EmployeeService.hardDelete(Number(req.params.id));
    OK.Result(res, null, "Xóa vĩnh viễn nhân viên thành công");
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
 * POST /api/employees/sync-yunatt
 */
router.post("/sync-yunatt", checkPermission(PERMISSIONS.EMPLOYEES.CREATE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await EmployeeService.syncYunatt();
    OK.Result(res, result, `Đồng bộ thành công ${result.created} nhân viên mới từ hệ thống.`);
  } catch (error) {
    next(error);
  }
});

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
 * PATCH /api/employees/:id/face-id
 */
router.patch("/:id/face-id", checkPermission(PERMISSIONS.EMPLOYEES.UPDATE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { faceId } = req.body;
    if (!faceId && faceId !== 0) return Err.BadRequest(res, "faceId là bắt buộc");
    const employee = await EmployeeService.assignFaceId(Number(req.params.id), Number(faceId));
    OK.Result(res, employee.toSafeJSON(), "Gán Face ID thành công");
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
 * PATCH /api/employees/:id/restore
 */
router.patch("/:id/restore", checkPermission(PERMISSIONS.EMPLOYEES.UPDATE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = await EmployeeService.markActive(Number(req.params.id));
    OK.Result(res, employee.toSafeJSON(), "Kích hoạt nhân viên thành công");
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/employees/:id/avatar
 */
router.patch("/:id/avatar", checkPermission(PERMISSIONS.EMPLOYEES.UPDATE), (req: Request, res: Response, next: NextFunction) => {
  uploadAvatar(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn file ảnh' });
    }

    try {
      const user = await User.findByPk(Number(req.params.id));
      if (!user || user.isDelete) {
        fs.unlinkSync(req.file.path);
        return Err.NotFound(res, "Nhân viên không tồn tại");
      }

      // Delete old avatar file if exists
      if (user.avatarUrl) {
        const oldPath = path.join(process.cwd(), user.avatarUrl.replace(/^\//, ''));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }

      const avatarUrl = `/uploads/avatars/${req.file.filename}`;
      await user.update({ avatarUrl });
      OK.Result(res, user.toSafeJSON(), "Cập nhật ảnh đại diện thành công");
    } catch (error) {
      next(error);
    }
  });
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
