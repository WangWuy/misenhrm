import Zkteco from "zkteco-js";
import { Device, DeviceStatus } from "../models/device.model";
import logger from "../utils/logger";

// =====================================================
// TYPES
// =====================================================

interface DeviceInfo {
  serialNumber: string;
  deviceName: string;
  platform: string;
  firmware: string;
  mac: string;
  userCount?: number;
  logCount?: number;
}

interface ZkUser {
  uid: number;
  userid: string;
  name: string;
  role: number;
  cardno: number;
}

interface ZkAttendance {
  id: number;
  deviceUserId: string;
  timestamp: string;
  type: number;
}

// =====================================================
// SERVICE
// =====================================================

const CONNECT_TIMEOUT = 5000;
const INACTIVITY_TIMEOUT = 5200;

export class DeviceService {

  /**
   * Connect to a ZKTeco device and return basic info
   */
  static async connect(ip: string, port = 4370): Promise<{ device: Zkteco; info: DeviceInfo }> {
    const device = new Zkteco(ip, port, INACTIVITY_TIMEOUT, CONNECT_TIMEOUT);

    try {
      await device.createSocket();

      const [serialNumber, deviceName, platform, firmware, mac] = await Promise.allSettled([
        device.getInfo(),
        device.getDeviceName(),
        device.getPlatform(),
        device.getDeviceVersion(),
        device.getMacAddress(),
      ]);

      const info: DeviceInfo = {
        serialNumber: (serialNumber.status === "fulfilled" ? (serialNumber.value as any)?.serialNumber : "") || "",
        deviceName: (deviceName.status === "fulfilled" ? deviceName.value : "") || "",
        platform: (platform.status === "fulfilled" ? platform.value : "") || "",
        firmware: (firmware.status === "fulfilled" ? firmware.value : "") || "",
        mac: (mac.status === "fulfilled" ? mac.value : "") || "",
      };

      return { device, info };
    } catch (error) {
      logger.error(`Failed to connect to device at ${ip}:${port}`, { error });
      throw error;
    }
  }

  /**
   * Ping a device — check if it's reachable
   */
  static async ping(ip: string, port = 4370): Promise<boolean> {
    const device = new Zkteco(ip, port, INACTIVITY_TIMEOUT, 3000);
    try {
      await device.createSocket();
      await device.disconnect();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get all users registered on device
   */
  static async getUsers(ip: string, port = 4370): Promise<ZkUser[]> {
    const { device } = await this.connect(ip, port);
    try {
      const result = await device.getUsers();
      return (result?.data || []) as ZkUser[];
    } finally {
      await device.disconnect().catch(() => {});
    }
  }

  /**
   * Get all attendance logs from device
   */
  static async getAttendances(ip: string, port = 4370): Promise<ZkAttendance[]> {
    const { device } = await this.connect(ip, port);
    try {
      const result = await device.getAttendances();
      return (result?.data || []) as ZkAttendance[];
    } finally {
      await device.disconnect().catch(() => {});
    }
  }

  /**
   * Update status of all registered devices
   */
  static async checkAllDeviceStatus(): Promise<void> {
    const devices = await Device.findAll({ where: { isDelete: false } });

    await Promise.allSettled(
      devices.map(async (dev) => {
        const isOnline = await this.ping(dev.ipAddress, dev.port);
        await dev.update({
          status: isOnline ? DeviceStatus.ONLINE : DeviceStatus.OFFLINE,
          ...(isOnline ? { lastOnlineAt: new Date() } : {}),
        });
      })
    );
  }

  /**
   * Register a new device in the database
   */
  static async registerDevice(data: {
    name: string;
    ipAddress: string;
    port?: number;
    location?: string;
  }): Promise<Device> {
    const { device: zk, info } = await this.connect(data.ipAddress, data.port || 4370);
    await zk.disconnect().catch(() => {});

    const existing = await Device.findOne({
      where: { serialNumber: info.serialNumber || data.ipAddress },
    });
    if (existing) {
      throw new Error(`Thiết bị với serial ${info.serialNumber} đã tồn tại`);
    }

    return Device.create({
      name: data.name,
      serialNumber: info.serialNumber || data.ipAddress,
      ipAddress: data.ipAddress,
      port: data.port || 4370,
      status: DeviceStatus.ONLINE,
      model: info.deviceName || undefined,
      location: data.location || undefined,
      lastOnlineAt: new Date(),
    });
  }
}
