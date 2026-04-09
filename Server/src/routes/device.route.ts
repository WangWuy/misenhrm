import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { checkPermission } from "../middlewares/permission.middleware";
import { PERMISSIONS } from "../constants/permissions.constant";
import { Device, DeviceStatus } from "../models/device.model";
import { DeviceService } from "../services/device.service";
import { AttendanceSyncService } from "../services/attendance-sync.service";
import { OK, Err } from "../utils/response.helper";

const router = Router();

router.use(requireAuth);

// =====================================================
// GET /api/devices
// =====================================================
router.get("/", checkPermission(PERMISSIONS.SETTINGS.VIEW), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const devices = await Device.findAll({ where: { isDelete: false }, order: [["name", "ASC"]] });
    OK.Result(res, devices);
  } catch (error) {
    next(error);
  }
});

// =====================================================
// POST /api/devices
// =====================================================
router.post("/", checkPermission(PERMISSIONS.SETTINGS.MANAGE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, serialNumber, ipAddress, port, model, location } = req.body;

    if (!name?.trim()) return Err.BadRequest(res, "Tên thiết bị là bắt buộc");
    if (!serialNumber?.trim()) return Err.BadRequest(res, "Serial number là bắt buộc");

    const device = await DeviceService.registerDevice({
      name: name.trim(),
      serialNumber: serialNumber.trim(),
      ipAddress: ipAddress?.trim() || "0.0.0.0",
      port: port ? Number(port) : 1,
      model: model?.trim() || "Cloud Sync",
      location: location?.trim() || undefined,
    });

    OK.Created(res, device, "Thêm thiết bị thành công");
  } catch (error) {
    next(error);
  }
});

// =====================================================
// PUT /api/devices/:id
// =====================================================
router.put("/:id", checkPermission(PERMISSIONS.SETTINGS.MANAGE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const device = await DeviceService.updateDevice(Number(req.params.id), {
      name: req.body.name?.trim(),
      serialNumber: req.body.serialNumber?.trim(),
      ipAddress: req.body.ipAddress?.trim(),
      port: req.body.port ? Number(req.body.port) : undefined,
      model: req.body.model?.trim(),
      location: req.body.location?.trim(),
    });
    OK.Result(res, device, "Cập nhật thiết bị thành công");
  } catch (error) {
    next(error);
  }
});

// =====================================================
// GET /api/devices/:id/stats
// =====================================================
router.get("/:id/stats", checkPermission(PERMISSIONS.SETTINGS.VIEW), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await DeviceService.getDeviceStats(Number(req.params.id));
    OK.Result(res, stats);
  } catch (error) {
    next(error);
  }
});

// =====================================================
// POST /api/devices/:id/ping
// =====================================================
router.post("/:id/ping", checkPermission(PERMISSIONS.SETTINGS.VIEW), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const device = await Device.findOne({ where: { id: Number(req.params.id), isDelete: false } });
    if (!device) return Err.NotFound(res, "Thiết bị không tồn tại");

    const isOnline = await DeviceService.ping(device.serialNumber);

    // Update DB status
    await device.update({
      status: isOnline ? DeviceStatus.ONLINE : DeviceStatus.OFFLINE,
      ...(isOnline ? { lastOnlineAt: new Date() } : {}),
    });

    OK.Result(res, { isOnline }, isOnline ? "Thiết bị đang hoạt động" : "Thiết bị không phản hồi");
  } catch (error) {
    next(error);
  }
});

// =====================================================
// POST /api/devices/:id/sync
// =====================================================
router.post("/:id/sync", checkPermission(PERMISSIONS.ATTENDANCE.MANAGE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const device = await Device.findOne({ where: { id: Number(req.params.id), isDelete: false } });
    if (!device) return Err.NotFound(res, "Thiết bị không tồn tại");

    // Cloud sync by date (default: today)
    const date = (req.query.date as string) || new Date().toISOString().split("T")[0];
    const synced = await AttendanceSyncService.syncFromCloud(date);
    const processed = await AttendanceSyncService.processLogsForDate(date);

    OK.Result(res, { synced, processed: processed.processedCount }, "Đồng bộ thiết bị thành công");
  } catch (error) {
    next(error);
  }
});

// =====================================================
// POST /api/devices/check-status
// =====================================================
router.post("/check-status", checkPermission(PERMISSIONS.SETTINGS.VIEW), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await DeviceService.checkAllDeviceStatus();
    const devices = await Device.findAll({ where: { isDelete: false }, order: [["name", "ASC"]] });
    OK.Result(res, devices, "Kiểm tra trạng thái hoàn tất");
  } catch (error) {
    next(error);
  }
});

// =====================================================
// DELETE /api/devices/:id
// =====================================================
router.delete("/:id", checkPermission(PERMISSIONS.SETTINGS.MANAGE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const device = await Device.findOne({ where: { id: Number(req.params.id), isDelete: false } });
    if (!device) return Err.NotFound(res, "Thiết bị không tồn tại");
    await device.update({ isDelete: true });
    OK.Result(res, null, "Xóa thiết bị thành công");
  } catch (error) {
    next(error);
  }
});

export default router;
