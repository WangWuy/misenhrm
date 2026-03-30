import cron from "node-cron";
import { Op } from "sequelize";
import { AttendanceRecord, AttendanceStatus } from "../models/attendance-record.model";
import { User } from "../models/user.model";
import { WorkSchedule } from "../models/work-schedule.model";
import { NotificationService } from "../services/notification.service";
import logger from "../utils/logger";
import { getSocketInstance } from "./socket-registry";

/**
 * Check for employees who haven't checked out after a configurable deadline
 * Runs at a fixed time each day (default: 18:00)
 */
export function startCheckoutReminderJob(): void {
  cron.schedule("* * * * *", async () => {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5);

    try {
      const schedule = await WorkSchedule.findOne({ where: { isDefault: true } });
      if (!schedule?.missingCheckoutReminderEnabled || !schedule.missingCheckoutReminderTime) {
        return;
      }

      if (schedule.missingCheckoutReminderTime !== currentTime) {
        return;
      }

      const today = now.toISOString().split("T")[0];

      // Find records with checkIn but no checkOut
      const missingCheckout = await AttendanceRecord.findAll({
        where: {
          date: today,
          checkIn: { [Op.not]: null },
          checkOut: null,
          status: AttendanceStatus.MISSING_CHECKOUT,
        },
        include: [
          { model: User, as: "user", attributes: ["id", "fullName", "email"] },
        ],
      });

      if (!missingCheckout.length) {
        logger.info("[CRON] No missing checkouts today");
        return;
      }

      const employees = missingCheckout.map((r: any) => ({
        userId: r.userId,
        fullName: r.user?.fullName || "Unknown",
        checkIn: r.checkIn,
        date: today,
        expectedCheckOut: schedule?.endTime || "17:00",
      }));

      // 1. Create persistent notifications for managers
      const notificationResult = await NotificationService.notifyCheckoutMissing(employees);

      // 2. Emit realtime event
      const io = getSocketInstance();
      if (io) {
        notificationResult.recipientUserIds.forEach((recipientUserId) => {
          io.to(`user:${recipientUserId}`).emit("checkout:missing", {
            date: today,
            count: missingCheckout.length,
            employeeIds: employees.map((employee) => employee.userId),
          });
        });
      }

      logger.info(
        `[CRON] ${missingCheckout.length} employees missing checkout — ${notificationResult.createdCount} notifications sent`
      );
    } catch (error) {
      logger.error("[CRON] Checkout reminder failed", { error });
    }
  });

  logger.info("[CRON] Checkout reminder job scheduled (every minute, using configured reminder time)");
}
