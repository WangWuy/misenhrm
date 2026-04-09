import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { checkPermission } from "../middlewares/permission.middleware";
import { PERMISSIONS } from "../constants/permissions.constant";
import { Device } from "../models/device.model";
import { DeviceService } from "../services/device.service";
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
    const { name, serialNumber, model, location } = req.body;

    if (!name?.trim()) return Err.BadRequest(res, "Tên thiết bị là bắt buộc");
    if (!serialNumber?.trim()) return Err.BadRequest(res, "Serial number là bắt buộc");

    const device = await DeviceService.registerDevice({
      name: name.trim(),
      serialNumber: serialNumber.trim(),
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
// POST /api/devices/check-status
// Queries YunAtt Cloud for device online/offline status
// and updates the DB accordingly.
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
