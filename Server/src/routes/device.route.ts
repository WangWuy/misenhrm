import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { checkPermission } from "../middlewares/permission.middleware";
import { PERMISSIONS } from "../constants/permissions.constant";
import { Device } from "../models/device.model";
import { DeviceService } from "../services/device.service";
import { AttendanceSyncService } from "../services/attendance-sync.service";
import { OK, Err } from "../utils/response.helper";

const router = Router();

router.use(requireAuth);

/**
 * GET /api/devices
 */
router.get("/", checkPermission(PERMISSIONS.SETTINGS.VIEW), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const devices = await Device.findAll({ where: { isDelete: false }, order: [["name", "ASC"]] });
    OK.Result(res, devices);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/devices
 */
router.post("/", checkPermission(PERMISSIONS.SETTINGS.MANAGE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const device = await DeviceService.registerDevice(req.body);
    OK.Created(res, device, "Thêm thiết bị thành công");
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/devices/:id/ping
 */
router.post("/:id/ping", checkPermission(PERMISSIONS.SETTINGS.VIEW), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const device = await Device.findByPk(Number(req.params.id));
    if (!device) return Err.NotFound(res, "Thiết bị không tồn tại");

    const isOnline = await DeviceService.ping(device.ipAddress, device.port);
    OK.Result(res, { isOnline }, isOnline ? "Thiết bị đang hoạt động" : "Thiết bị không phản hồi");
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/devices/:id/sync
 */
router.post("/:id/sync", checkPermission(PERMISSIONS.ATTENDANCE.MANAGE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const synced = await AttendanceSyncService.syncDevice(Number(req.params.id));
    const today = new Date().toISOString().split("T")[0];
    const processed = await AttendanceSyncService.processLogsForDate(today);
    OK.Result(res, { synced, processed: processed.processedCount }, "Đồng bộ thiết bị thành công");
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/devices/check-status
 */
router.post("/check-status", checkPermission(PERMISSIONS.SETTINGS.VIEW), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await DeviceService.checkAllDeviceStatus();
    const devices = await Device.findAll({ where: { isDelete: false } });
    OK.Result(res, devices, "Kiểm tra trạng thái hoàn tất");
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/devices/:id
 */
router.delete("/:id", checkPermission(PERMISSIONS.SETTINGS.MANAGE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const device = await Device.findByPk(Number(req.params.id));
    if (!device) return Err.NotFound(res, "Thiết bị không tồn tại");
    await device.update({ isDelete: true });
    OK.Result(res, null, "Xóa thiết bị thành công");
  } catch (error) {
    next(error);
  }
});

export default router;
