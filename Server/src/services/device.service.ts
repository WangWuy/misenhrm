import { Op } from "sequelize";
import { Device, DeviceStatus } from "../models/device.model";
import { AttendanceLog } from "../models/attendance-log.model";
import { YunAttCloudService } from "./yunatt-cloud.service";
import logger from "../utils/logger";

// =====================================================
// TYPES
// =====================================================

export interface DeviceCreateData {
  name: string;
  serialNumber: string;
  ipAddress?: string;
  port?: number;
  model?: string;
  location?: string;
}

export interface DeviceUpdateData {
  name?: string;
  serialNumber?: string;
  ipAddress?: string;
  port?: number;
  model?: string;
  location?: string;
}

export interface DeviceStats {
  totalLogs: number;
  todayLogs: number;
  lastSyncAt: Date | null;
  status: DeviceStatus;
  dailyLogCounts: { date: string; count: number }[];
}

// =====================================================
// SERVICE (Cloud-Only Mode)
// =====================================================

export class DeviceService {

  /**
   * Ping a device via YunAtt Cloud.
   * Checks device online status against Cloud device list.
   */
  static async ping(serialNumber: string): Promise<boolean> {
    try {
      const cloud = new YunAttCloudService();
      const loggedIn = await cloud.login();
      if (!loggedIn) return false;

      const devices = await cloud.getDevices();
      const found = devices.find((d) => d.series === serialNumber);

      if (!found) {
        logger.warn(`Device serial ${serialNumber} not found in YunAtt Cloud`);
        return false;
      }

      // YunAtt: status 0 = online, 1 = offline
      return found.status === 0;
    } catch (error) {
      logger.error(`Cloud ping failed for ${serialNumber}`, { error });
      return false;
    }
  }

  /**
   * Update DB status for all registered devices using Cloud status.
   */
  static async checkAllDeviceStatus(): Promise<void> {
    const devices = await Device.findAll({ where: { isDelete: false } });
    if (!devices.length) return;

    try {
      const cloud = new YunAttCloudService();
      const loggedIn = await cloud.login();
      if (!loggedIn) {
        logger.warn("DeviceService.checkAllDeviceStatus: Cloud login failed");
        return;
      }

      const cloudDevices = await cloud.getDevices();
      const cloudStatusMap = new Map(cloudDevices.map((d) => [d.series, d.status]));

      await Promise.allSettled(
        devices.map(async (dev) => {
          const cloudStatus = cloudStatusMap.get(dev.serialNumber);
          if (cloudStatus === undefined) return; // Not in cloud

          const isOnline = cloudStatus === 0; // YunAtt: 0=online, 1=offline
          await dev.update({
            status: isOnline ? DeviceStatus.ONLINE : DeviceStatus.OFFLINE,
            ...(isOnline ? { lastOnlineAt: new Date() } : {}),
          });
        })
      );
    } catch (error) {
      logger.error("DeviceService.checkAllDeviceStatus failed", { error });
    }
  }

  /**
   * Register a new device (Cloud-only — no TCP connection required).
   * Validates that the serial number is not duplicated.
   */
  static async registerDevice(data: DeviceCreateData): Promise<Device> {
    const existing = await Device.findOne({
      where: { serialNumber: data.serialNumber, isDelete: false },
    });

    if (existing) {
      throw new Error(`Thiết bị với serial "${data.serialNumber}" đã tồn tại trong hệ thống`);
    }

    // Try to get online status from cloud
    let initialStatus = DeviceStatus.OFFLINE;
    try {
      const cloud = new YunAttCloudService();
      const loggedIn = await cloud.login();
      if (loggedIn) {
        const cloudDevices = await cloud.getDevices();
        const found = cloudDevices.find((d) => d.series === data.serialNumber);
        if (found) {
          initialStatus = found.status === 0 ? DeviceStatus.ONLINE : DeviceStatus.OFFLINE;
        }
      }
    } catch {
      // Cloud check is optional — don't fail registration if cloud is unavailable
      logger.warn(`Could not check cloud status for ${data.serialNumber} during registration`);
    }

    return Device.create({
      name: data.name,
      serialNumber: data.serialNumber,
      ipAddress: data.ipAddress || "0.0.0.0",
      port: data.port || 1,
      model: data.model || "Cloud Sync",
      location: data.location,
      status: initialStatus,
      ...(initialStatus === DeviceStatus.ONLINE ? { lastOnlineAt: new Date() } : {}),
    });
  }

  /**
   * Update device info (name, location, model, serial, IP/port).
   */
  static async updateDevice(id: number, data: DeviceUpdateData): Promise<Device> {
    const device = await Device.findOne({ where: { id, isDelete: false } });
    if (!device) throw new Error("Thiết bị không tồn tại");

    // Check serial uniqueness if changing serial
    if (data.serialNumber && data.serialNumber !== device.serialNumber) {
      const conflict = await Device.findOne({
        where: { serialNumber: data.serialNumber, isDelete: false, id: { [Op.ne]: id } },
      });
      if (conflict) {
        throw new Error(`Serial "${data.serialNumber}" đã được dùng bởi thiết bị khác`);
      }
    }

    await device.update({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.serialNumber !== undefined ? { serialNumber: data.serialNumber } : {}),
      ...(data.ipAddress !== undefined ? { ipAddress: data.ipAddress } : {}),
      ...(data.port !== undefined ? { port: data.port } : {}),
      ...(data.model !== undefined ? { model: data.model } : {}),
      ...(data.location !== undefined ? { location: data.location } : {}),
    });

    return device;
  }

  /**
   * Get log statistics for a device (last 7 days).
   */
  static async getDeviceStats(id: number): Promise<DeviceStats> {
    const device = await Device.findOne({ where: { id, isDelete: false } });
    if (!device) throw new Error("Thiết bị không tồn tại");

    const today = new Date().toISOString().split("T")[0];
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const rangeStart = sevenDaysAgo.toISOString().split("T")[0];

    const [totalLogs, todayLogs, rawDailyLogs] = await Promise.all([
      AttendanceLog.count({ where: { deviceId: id } }),
      AttendanceLog.count({
        where: {
          deviceId: id,
          timestamp: {
            [Op.gte]: new Date(`${today}T00:00:00`),
            [Op.lte]: new Date(`${today}T23:59:59`),
          },
        },
      }),
      AttendanceLog.findAll({
        where: {
          deviceId: id,
          timestamp: { [Op.gte]: new Date(`${rangeStart}T00:00:00`) },
        },
        attributes: ["timestamp"],
        order: [["timestamp", "ASC"]],
      }),
    ]);

    // Group by date
    const countsByDate = new Map<string, number>();
    for (const log of rawDailyLogs) {
      const date = new Date(log.timestamp).toISOString().split("T")[0];
      countsByDate.set(date, (countsByDate.get(date) || 0) + 1);
    }

    // Build 7-day array
    const dailyLogCounts: { date: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      dailyLogCounts.push({ date: dateStr, count: countsByDate.get(dateStr) || 0 });
    }

    return {
      totalLogs,
      todayLogs,
      lastSyncAt: device.lastSyncAt || null,
      status: device.status,
      dailyLogCounts,
    };
  }
}
