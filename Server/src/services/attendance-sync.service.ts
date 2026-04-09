import { Op } from "sequelize";
import { Device, DeviceStatus } from "../models/device.model";
import { AttendanceLog } from "../models/attendance-log.model";
import { AttendanceRecord, AttendanceStatus } from "../models/attendance-record.model";


import { User } from "../models/user.model";
import { DeviceService } from "./device.service";
import { YunAttCloudService } from "./yunatt-cloud.service";
import { AttendanceRecordCalculator } from "./attendance-record-calculator.service";
import { EmployeeShiftAssignmentService } from "./employee-shift-assignment.service";
import { EmployeeShiftAssignment } from "../models/employee-shift-assignment.model";
import { WorkSchedule } from "../models/work-schedule.model";
import logger from "../utils/logger";

// =====================================================
// TYPES
// =====================================================

interface ProcessLogsResult {
  processedCount: number;
  affectedUserIds: number[];
}

// =====================================================
// SERVICE
// =====================================================

export class AttendanceSyncService {
  private static normalizeDateOnly(value: string | Date | null | undefined): string | null {
    if (!value) return null;
    if (value instanceof Date) {
      return value.toISOString().split("T")[0];
    }
    return value.split("T")[0];
  }

  private static parseVietnamTime(timeStr: string): Date {
    let iso = timeStr;
    if (!iso.includes("T")) iso = iso.replace(" ", "T");
    const timePart = iso.split("T")[1];
    if (timePart && !timePart.includes("+") && !timePart.includes("-") && !timePart.includes("Z")) {
      if (timePart.split(":").length === 2) {
        iso += ":00";
      }
      iso += "+07:00";
    }
    return new Date(iso);
  }

  private static isWithinEmploymentDate(
    date: string,
    user: { hireDate?: string | Date | null; resignDate?: string | Date | null }
  ): boolean {
    const hireDate = this.normalizeDateOnly(user.hireDate);
    const resignDate = this.normalizeDateOnly(user.resignDate);

    if (hireDate && date < hireDate) return false;
    if (resignDate && date > resignDate) return false;
    return true;
  }


  /**
   * Pull attendance logs from a specific device and save to DB
   * Deduplicates by (fingerprintId + deviceId + timestamp)
   */
  static async syncDevice(deviceId: number): Promise<number> {
    const device = await Device.findByPk(deviceId);
    if (!device) throw new Error(`Device ${deviceId} not found`);

    if (device.ipAddress !== "0.0.0.0" && device.model !== "Cloud Sync") {
      throw new Error(`Device ${device.name} uses deprecated TCP sync.`);
    }
    
    return 0; // Legacy TCP sync removed
  }

  /**
   * Sync all registered devices
   */
  static async syncAllDevices(): Promise<{ deviceId: number; name: string; synced: number; error?: string }[]> {
    const devices = await Device.findAll({ where: { isDelete: false } });
    const results = [];

    for (const device of devices) {
      if (device.ipAddress === "0.0.0.0" || device.model === "Cloud Sync") {
        continue;
      }
      results.push({
        deviceId: device.id,
        name: device.name,
        synced: 0,
        error: "Legacy TCP sync is deprecated",
      });
    }

    return results;
  }

  /**
   * Sync attendance data from YunAtt Cloud (for devices using push mode)
   * This replaces direct device connection when using cloud bridge
   */
  static async syncFromCloud(date?: string): Promise<number> {
    const targetDate = date || new Date().toISOString().split("T")[0];
    const cloud = new YunAttCloudService();

    const records = await cloud.getPunchRecords(targetDate, targetDate);
    if (!records.length) {
      logger.info(`YunAtt Cloud: No records for ${targetDate}`);
      return 0;
    }

    // Find or create device by serial number
    let insertedCount = 0;
    for (const record of records) {
      let device = await Device.findOne({
        where: { serialNumber: record.machineSeries },
      });

      if (!device) {
        device = await Device.create({
          name: record.machineName || `YunAtt-${record.machineSeries}`,
          serialNumber: record.machineSeries,
          ipAddress: "0.0.0.0",   // Cloud-synced device (no direct IP)
          port: 1,                // Placeholder — cloud devices don't use port
          model: "Cloud Sync",
          status: DeviceStatus.ONLINE,
          lastOnlineAt: new Date(),
        });
      }

      // Parse the cardTime explicitly as Vietnam Time
      const timestamp = this.parseVietnamTime(record.cardTime);
      if (isNaN(timestamp.getTime())) {
        logger.warn(`Invalid timestamp: ${record.cardTime}`);
        continue;
      }

      // Map staffNo → fingerprintId
      const fingerprintId = parseInt(record.staffNo, 10) || record.id;

      try {
        await AttendanceLog.create({
          fingerprintId,
          deviceId: device.id,
          timestamp,
          type: record.verifyType || 0,
          deviceSerialNumber: record.machineSeries,
        });
        insertedCount++;
      } catch (error: any) {
        // Skip duplicates (unique constraint)
        if (error.name !== "SequelizeUniqueConstraintError") {
          logger.error("Failed to insert cloud record", { error, record });
        }
      }
    }

    // Update device last sync
    if (records.length > 0) {
      const serials = [...new Set(records.map((r) => r.machineSeries))];
      for (const serial of serials) {
        await Device.update(
          { lastSyncAt: new Date(), status: DeviceStatus.ONLINE, lastOnlineAt: new Date() },
          { where: { serialNumber: serial } }
        );
      }
    }

    logger.info(`YunAtt Cloud: Synced ${insertedCount} new logs for ${targetDate}`);
    return insertedCount;
  }

  /**
   * Process raw AttendanceLogs into AttendanceRecords for a given date
   * Logic: Group by fingerprintId → first scan = checkIn, last scan = checkOut
   */
  static async processLogsForDate(date: string): Promise<ProcessLogsResult> {
    const startOfDay = new Date(`${date}T00:00:00`);
    const endOfDay = new Date(`${date}T23:59:59`);

    // Get all raw logs for the date
    const logs = await AttendanceLog.findAll({
      where: {
        timestamp: { [Op.between]: [startOfDay, endOfDay] },
      },
      order: [["timestamp", "ASC"]],
    });

    if (!logs.length) return { processedCount: 0, affectedUserIds: [] };

    // Map fingerprintId → userId
    const fingerprintIds = [...new Set(logs.map((l) => l.fingerprintId))];
    const users = await User.findAll({
      where: {
        fingerprintId: { [Op.in]: fingerprintIds },
        isDelete: false,
      },
    });

    const fpToUser = new Map<number, number>();
    const userById = new Map<number, User>();
    for (const user of users) {
      userById.set(user.id, user);
      if (user.fingerprintId) {
        fpToUser.set(user.fingerprintId, user.id);
      }
    }

    // Get default schedule for fallback (resolved per-user below)
    // Map fingerprintId → userId
    const grouped = new Map<number, typeof logs>();
    for (const log of logs) {
      const existing = grouped.get(log.fingerprintId) || [];
      existing.push(log);
      grouped.set(log.fingerprintId, existing);
    }

    const existingRecords = await AttendanceRecord.findAll({
      where: {
        userId: { [Op.in]: users.map((user) => user.id) },
        date,
      },
    });
    const existingByUserId = new Map(existingRecords.map((record) => [record.userId, record]));

    // Process each user's logs
    let processedCount = 0;
    const affectedUserIds = new Set<number>();
    for (const [fpId, userLogs] of grouped) {
      const userId = fpToUser.get(fpId);
      if (!userId) {
        logger.warn(`No user mapped to fingerprintId ${fpId}, skipping`);
        continue;
      }

      const user = userById.get(userId);
      if (!user || !this.isWithinEmploymentDate(date, user)) {
        logger.debug(`Skipping fingerprintId ${fpId} on ${date} because user is outside employment window`);
        continue;
      }

      // Resolve per-user schedule (falls back to default if no assignment)
      let schedule;
      try {
        schedule = await EmployeeShiftAssignmentService.resolveSchedule(userId, date);
      } catch {
        logger.warn(`No schedule (default or assigned) for user ${userId} on ${date}, skipping`);
        continue;
      }

      const existingRecord = existingByUserId.get(userId);
      if (schedule.assignmentType === "off") {
        const hasChanged =
          !existingRecord ||
          existingRecord.checkIn !== null ||
          existingRecord.checkOut !== null ||
          existingRecord.totalMinutes !== null ||
          existingRecord.lunchDeducted !== false ||
          existingRecord.status !== AttendanceStatus.DAY_OFF ||
          existingRecord.autoGenerated !== true;

        if (!hasChanged) {
          continue;
        }

        await AttendanceRecord.upsert({
          userId,
          date,
          checkIn: null,
          checkOut: null,
          totalMinutes: null,
          lunchDeducted: false,
          status: AttendanceStatus.DAY_OFF,
          autoGenerated: true,
        });

        processedCount++;
        affectedUserIds.add(userId);
        continue;
      }

      const processed = AttendanceRecordCalculator.calculateFromLogs(date, userLogs, schedule);
      const hasChanged =
        !existingRecord ||
        String(existingRecord.checkIn || "") !== String(processed.checkIn || "") ||
        String(existingRecord.checkOut || "") !== String(processed.checkOut || "") ||
        existingRecord.totalMinutes !== processed.totalMinutes ||
        existingRecord.lunchDeducted !== processed.lunchDeducted ||
        existingRecord.status !== processed.status ||
        existingRecord.autoGenerated !== true;

      if (!hasChanged) {
        continue;
      }

      await AttendanceRecord.upsert({
        userId,
        date: processed.date,
        checkIn: processed.checkIn,
        checkOut: processed.checkOut,
        totalMinutes: processed.totalMinutes,
        lunchDeducted: processed.lunchDeducted,
        status: processed.status,
        autoGenerated: true,
      });

      processedCount++;
      affectedUserIds.add(userId);
    }

    return {
      processedCount,
      affectedUserIds: [...affectedUserIds],
    };
  }

  /**
   * Kiểm tra lại các record MISSING_CHECKOUT của hôm nay:
   * nếu ca chưa kết thúc → chuyển sang WORKING.
   * Chạy sau mỗi lần sync để fix record bị lưu sai từ lần trước.
   */
  static async rectifyWorkingStatus(date: string): Promise<number> {
    const now = new Date();
    // Giờ VN = UTC+7
    const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const currentMinutes = vnNow.getUTCHours() * 60 + vnNow.getUTCMinutes();

    const missingRecords = await AttendanceRecord.findAll({
      where: {
        date,
        status: AttendanceStatus.MISSING_CHECKOUT,
        checkIn: { [Op.not]: null },
        checkOut: null,
      },
    });

    if (!missingRecords.length) return 0;

    const userIds = missingRecords.map((r) => r.userId);
    const shiftAssignments = await EmployeeShiftAssignment.findAll({
      where: { userId: { [Op.in]: userIds }, date, isDelete: false },
      include: [
        { model: WorkSchedule, as: "workSchedule", attributes: ["id", "endTime", "checkoutGraceMinutes"] },
      ],
    });
    const shiftByUser = new Map<number, EmployeeShiftAssignment>();
    for (const s of shiftAssignments) shiftByUser.set(s.userId, s);

    const defaultSchedule = await WorkSchedule.findOne({ where: { isDefault: true } });

    let updated = 0;
    for (const record of missingRecords) {
      const shift = shiftByUser.get(record.userId);
      let endTime: string = defaultSchedule?.endTime ?? "17:30";
      let graceMinutes: number = defaultSchedule?.checkoutGraceMinutes ?? 15;

      if (shift) {
        if (shift.overrideEndTime) {
          endTime = shift.overrideEndTime;
        } else {
          const ws = (shift as any).workSchedule as WorkSchedule | null;
          if (ws?.endTime) endTime = ws.endTime;
          if (ws?.checkoutGraceMinutes != null) graceMinutes = ws.checkoutGraceMinutes;
        }
      }

      const [endH, endM] = endTime.split(":").map(Number);
      const deadline = endH * 60 + endM + graceMinutes;

      if (currentMinutes < deadline) {
        await record.update({ status: AttendanceStatus.WORKING });
        updated++;
        logger.info(`[SYNC:rectify] userId=${record.userId} MISSING_CHECKOUT → WORKING (ca kết thúc ${endTime}+${graceMinutes}min)`);
      }
    }

    return updated;
  }
}
