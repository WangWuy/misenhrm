import { Op } from "sequelize";
import { Device, DeviceStatus } from "../models/device.model";
import { AttendanceLog } from "../models/attendance-log.model";
import { AttendanceRecord, AttendanceStatus } from "../models/attendance-record.model";


import { User } from "../models/user.model";
import { DeviceService } from "./device.service";
import { YunAttCloudService } from "./yunatt-cloud.service";
import { AttendanceRecordCalculator } from "./attendance-record-calculator.service";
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
   * Deduplicates by (faceId + deviceId + timestamp)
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

      // Map staffNo → faceId
      const faceId = parseInt(record.staffNo, 10) || record.id;

      try {
        await AttendanceLog.create({
          faceId,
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
   * Logic: Group by faceId → first scan = checkIn, last scan = checkOut
   */
  static async processLogsForDate(date: string): Promise<ProcessLogsResult> {
    // Use explicit +07:00 boundaries, applying 06:00 AM cutoff for night shifts
    const startOfDay = new Date(`${date}T06:00:00+07:00`);
    const nextDate = new Date(new Date(date).getTime() + 24 * 3600 * 1000).toISOString().split('T')[0];
    const endOfDay = new Date(`${nextDate}T05:59:59+07:00`);

    // Get all raw logs for the date
    const logs = await AttendanceLog.findAll({
      where: {
        timestamp: { [Op.between]: [startOfDay, endOfDay] },
      },
      order: [["timestamp", "ASC"]],
    });

    if (!logs.length) return { processedCount: 0, affectedUserIds: [] };

    // Map faceId → userId
    const faceIds = [...new Set(logs.map((l) => l.faceId))];
    const users = await User.findAll({
      where: {
        faceId: { [Op.in]: faceIds },
        isDelete: false,
      },
    });

    const fpToUser = new Map<number, number>();
    const userById = new Map<number, User>();
    for (const user of users) {
      userById.set(user.id, user);
      if (user.faceId) {
        fpToUser.set(user.faceId, user.id);
      }
    }


    const grouped = new Map<number, typeof logs>();
    for (const log of logs) {
      const existing = grouped.get(log.faceId) || [];
      existing.push(log);
      grouped.set(log.faceId, existing);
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
        logger.warn(`No user mapped to faceId ${fpId}, skipping`);
        continue;
      }

      const user = userById.get(userId);
      if (!user || !this.isWithinEmploymentDate(date, user)) {
        logger.debug(`Skipping faceId ${fpId} on ${date} because user is outside employment window`);
        continue;
      }

      const existingRecord = existingByUserId.get(userId);

      // Guard: Protect manually edited records
      if (existingRecord && !existingRecord.autoGenerated) {
        // If checkOut is missing, fill it from the latest cloud log
        if (!existingRecord.checkOut && existingRecord.checkIn) {
          const lastLog = userLogs[userLogs.length - 1]; // already sorted ASC
          const lastLogTime = new Date(lastLog.timestamp);
          const checkInTime = new Date(existingRecord.checkIn);

          // Only assign if the last log is AFTER the manual checkIn
          if (lastLogTime.getTime() > checkInTime.getTime()) {
            const totalMinutes = Math.max(0, Math.floor(
              (lastLogTime.getTime() - checkInTime.getTime()) / 60000
            ));
            await existingRecord.update({
              checkOut: lastLogTime,
              totalMinutes,
              lunchDeducted: false,
              status: AttendanceStatus.PRESENT,
            });
            processedCount++;
            affectedUserIds.add(userId);
            logger.info(`Filled checkOut for userId ${userId} on ${date} from cloud log: ${lastLogTime.toISOString()}`);
          }
        }
        logger.debug(`Skipping userId ${userId} on ${date} — manually edited record (checkIn preserved)`);
        continue;
      }

      const processed = AttendanceRecordCalculator.calculateFromLogs(date, userLogs);
      const hasChanged =
        !existingRecord ||
        String(existingRecord.checkIn || "") !== String(processed.checkIn || "") ||
        String(existingRecord.checkOut || "") !== String(processed.checkOut || "") ||
        existingRecord.totalMinutes !== processed.totalMinutes ||
        existingRecord.lunchDeducted !== processed.lunchDeducted ||
        existingRecord.status !== processed.status;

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
   * Status fixes are now handled internally by calculateStatus based on calendar date.
   */
  static async rectifyWorkingStatus(date: string): Promise<number> {
    return 0;
  }
}
