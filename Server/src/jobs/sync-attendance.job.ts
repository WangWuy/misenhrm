import cron from "node-cron";
import { UserRole } from "../constants/permissions.constant";
import { AttendanceSyncService } from "../services/attendance-sync.service";
import { DeviceService } from "../services/device.service";
import { NotificationService } from "../services/notification.service";
import { NotificationType } from "../models/notification.model";
import { Device, DeviceStatus } from "../models/device.model";
import { User, UserStatus } from "../models/user.model";
import logger from "../utils/logger";
import { getSocketInstance } from "./socket-registry";

// =====================================================
// SYNC STATUS TRACKING
// =====================================================

interface SyncStatus {
  lastSyncAt: string | null;
  lastResult: { cloudSynced: number; deviceSynced: number; processed: number } | null;
  isRunning: boolean;
  consecutiveFailures: number;
  lastError: string | null;
  backfillRange: string | null;
}

const syncStatus: SyncStatus = {
  lastSyncAt: null,
  lastResult: null,
  isRunning: false,
  consecutiveFailures: 0,
  lastError: null,
  backfillRange: null,
};

// Track offline alert timestamps per device (in-memory rate limit)
const deviceAlertSentAt = new Map<number, number>();
const ALERT_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes

export function getSyncStatus(): SyncStatus & { nextRun: string } {
  return {
    ...syncStatus,
    nextRun: "Every 5 minutes",
  };
}

// =====================================================
// HELPERS
// =====================================================

/**
 * Generate date strings between two dates (inclusive)
 */
function getDateRange(from: string, to: string): string[] {
  const dates: string[] = [];
  const current = new Date(from + "T00:00:00");
  const end = new Date(to + "T00:00:00");

  while (current <= end) {
    dates.push(current.toISOString().split("T")[0]);
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

/**
 * Determine the backfill range — from 3 days ago to yesterday
 * (today is always synced by the main loop)
 */
function getBackfillDates(): string[] {
  const today = new Date();
  const threeDaysAgo = new Date(today);
  threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  return getDateRange(
    threeDaysAgo.toISOString().split("T")[0],
    yesterday.toISOString().split("T")[0],
  );
}

// =====================================================
// SYNC EXECUTION
// =====================================================

async function runSync(isRetry = false): Promise<void> {
  if (syncStatus.isRunning) {
    logger.debug("[CRON] Sync already running, skipping");
    return;
  }

  syncStatus.isRunning = true;
  const startTime = Date.now();
  const label = isRetry ? "[CRON-RETRY]" : "[CRON]";

  try {
    const today = new Date().toISOString().split("T")[0];
    let cloudSynced = 0;
    let totalDeviceSynced = 0;
    let totalProcessed = 0;
    const affectedDatesByUser = new Map<number, Set<string>>();

    // 1. Cloud sync for today
    try {
      cloudSynced = await AttendanceSyncService.syncFromCloud(today);
    } catch (cloudErr) {
      const errMsg = (cloudErr as Error).message;
      logger.debug(`${label} Cloud sync failed: ${errMsg}`);

      // Retry once after 60s if not already retrying
      if (!isRetry) {
        logger.info(`${label} Scheduling cloud sync retry in 60s...`);
        setTimeout(() => runSync(true), 60_000);
      }
    }

    // 2. Direct device sync (cloud-only mode — skips direct TCP)
    try {
      const results = await AttendanceSyncService.syncAllDevices();
      totalDeviceSynced = results.reduce((sum, r) => sum + r.synced, 0);
      const errors = results.filter((r) => r.error);
      if (errors.length) {
        logger.warn(`${label} ${errors.length} device sync errors`, { errors });
      }
    } catch {
      // Direct sync not available
    }

    // 2b. Check device status + send offline alerts
    try {
      await DeviceService.checkAllDeviceStatus();
      const devices = await Device.findAll({ where: { isDelete: false } });
      const offlineDevices = devices.filter((d) => d.status === DeviceStatus.OFFLINE);

      if (offlineDevices.length > 0) {
        const now = Date.now();
        const managers = await User.findAll({
          where: { role: UserRole.MANAGER, status: UserStatus.ACTIVE, isDelete: false },
          attributes: ["id"],
        });
        const managerIds = managers.map((m) => m.id);
        const io = getSocketInstance();

        for (const dev of offlineDevices) {
          const lastAlert = deviceAlertSentAt.get(dev.id) || 0;
          if (now - lastAlert < ALERT_COOLDOWN_MS) continue; // rate limit

          deviceAlertSentAt.set(dev.id, now);

          // Create DB notifications for all managers
          for (const userId of managerIds) {
            await NotificationService.create({
              userId,
              type: NotificationType.DEVICE_OFFLINE,
              title: `Thiết bị mất kết nối`,
              message: `Thiết bị "${dev.name}" (${dev.serialNumber}) không phản hồi từ YunAtt Cloud.`,
              metadata: { deviceId: dev.id, deviceName: dev.name, serialNumber: dev.serialNumber },
            });
          }

          // Emit real-time socket event
          if (io) {
            io.to(`role:${UserRole.MANAGER}`).emit("device:offline", {
              deviceId: dev.id,
              deviceName: dev.name,
              serialNumber: dev.serialNumber,
              timestamp: new Date().toISOString(),
            });
          }

          logger.warn(`${label} Offline alert sent for device: ${dev.name} (${dev.serialNumber})`);
        }
      }
    } catch (alertError) {
      logger.error(`${label} Failed to check device status / send alerts`, { error: alertError });
    }

    // 3. Process today's logs
    const todayProcessed = await AttendanceSyncService.processLogsForDate(today);
    totalProcessed += todayProcessed.processedCount;
    todayProcessed.affectedUserIds.forEach((userId) => {
      const dates = affectedDatesByUser.get(userId) || new Set<string>();
      dates.add(today);
      affectedDatesByUser.set(userId, dates);
    });

    // 3b. Fix MISSING_CHECKOUT → WORKING cho các record hôm nay còn trong ca
    const rectified = await AttendanceSyncService.rectifyWorkingStatus(today);
    if (rectified > 0) {
      logger.info(`${label} Rectified ${rectified} records: MISSING_CHECKOUT → WORKING`);
    }

    // 4. Backfill: process last 3 days to catch any missing data
    //    (handles server restart, weekend gaps, late cloud pushes)
    if (!isRetry) {
      const backfillDates = getBackfillDates();
      syncStatus.backfillRange = `${backfillDates[0]} → ${backfillDates[backfillDates.length - 1]}`;

      for (const date of backfillDates) {
        try {
          // Sync cloud data for the date
          await AttendanceSyncService.syncFromCloud(date);
        } catch {
          // Cloud sync for past dates may fail — not critical
        }
        // Process logs for the date
        const processed = await AttendanceSyncService.processLogsForDate(date);
        if (processed.processedCount > 0) {
          logger.info(`${label} Backfill: processed ${processed.processedCount} records for ${date}`);
          totalProcessed += processed.processedCount;
          processed.affectedUserIds.forEach((userId) => {
            const dates = affectedDatesByUser.get(userId) || new Set<string>();
            dates.add(date);
            affectedDatesByUser.set(userId, dates);
          });
        }
      }
    }

    // 5. Update status
    const duration = Date.now() - startTime;
    syncStatus.lastSyncAt = new Date().toISOString();
    syncStatus.lastResult = { cloudSynced, deviceSynced: totalDeviceSynced, processed: totalProcessed };
    syncStatus.consecutiveFailures = 0;
    syncStatus.lastError = null;

    logger.info(
      `${label} Sync done in ${duration}ms — ` +
      `cloud: ${cloudSynced}, device: ${totalDeviceSynced}, processed: ${totalProcessed}`,
    );

    // 6. Emit Socket.IO update
    if (cloudSynced > 0 || totalDeviceSynced > 0 || totalProcessed > 0) {
      const io = getSocketInstance();
      if (io) {
        for (const [employeeId, dates] of affectedDatesByUser.entries()) {
          io.to(`user:${employeeId}`).emit("attendance:updated", {
            employeeId,
            dates: [...dates],
            timestamp: new Date().toISOString(),
          });
        }

        io
          .to(`role:${UserRole.MANAGER}`)
          .emit("attendance:updated", {
            employeeIds: [...affectedDatesByUser.keys()],
            processedRecords: totalProcessed,
            timestamp: new Date().toISOString(),
          });
      }
    }
  } catch (error) {
    syncStatus.consecutiveFailures++;
    syncStatus.lastError = (error as Error).message;
    logger.error(`${label} Attendance sync failed`, { error });
  } finally {
    syncStatus.isRunning = false;
  }
}

// =====================================================
// CRON ENTRY POINT
// =====================================================

export function startSyncAttendanceJob(): void {
  // Schedule every 5 minutes
  cron.schedule("*/5 * * * *", () => runSync());

  // Run once at startup (after 10s delay for DB readiness)
  setTimeout(() => {
    logger.info("[CRON] Running initial sync + backfill on startup...");
    runSync();
  }, 10_000);

  logger.info("[CRON] Attendance sync job scheduled (every 5 minutes + startup backfill)");
}
