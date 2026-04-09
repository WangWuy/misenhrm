import cron from "node-cron";
import { Op } from "sequelize";
import { AttendanceRecord } from "../models/attendance-record.model";
import { EmployeeShiftAssignment } from "../models/employee-shift-assignment.model";
import { User } from "../models/user.model";
import { WorkSchedule } from "../models/work-schedule.model";
import { NotificationService } from "../services/notification.service";
import logger from "../utils/logger";
import { getSocketInstance } from "./socket-registry";

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(total: number): string {
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * For each employee who checked in but not out, determine their scheduled end time:
 * - Use overrideEndTime from shift assignment if set
 * - Otherwise use their assigned WorkSchedule's endTime
 * - Fall back to the default WorkSchedule's endTime
 * Then trigger notification at (endTime + graceMinutes).
 *
 * Runs every minute.
 */
export function startCheckoutReminderJob(): void {
  cron.schedule("* * * * *", async () => {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5); // "HH:MM"
    const today = now.toISOString().split("T")[0];

    try {
      // Check if reminders are globally enabled
      const defaultSchedule = await WorkSchedule.findOne({ where: { isDefault: true } });
      if (!defaultSchedule?.missingCheckoutReminderEnabled) {
        logger.info(`[CRON:reminder] disabled — skipping`);
        return;
      }

      // Grace period: use checkoutGraceMinutes if > 0, otherwise default to 15 minutes
      const gracePeriod = (defaultSchedule.checkoutGraceMinutes ?? 0) > 0
        ? defaultSchedule.checkoutGraceMinutes
        : 15;

      // Find all records: checked in but not yet checked out (any status — sync may not have run yet)
      const missingCheckout = await AttendanceRecord.findAll({
        where: {
          date: today,
          checkIn: { [Op.not]: null },
          checkOut: null,
        },
        include: [
          { model: User, as: "user", attributes: ["id", "fullName", "email"] },
        ],
      });

      logger.info(`[CRON:reminder] ${currentTime} | no-checkout records today: ${missingCheckout.length}`);
      if (!missingCheckout.length) return;

      // Load all shift assignments for today (for these employees)
      const userIds = missingCheckout.map((r: any) => r.userId);
      const shiftAssignments = await EmployeeShiftAssignment.findAll({
        where: { userId: { [Op.in]: userIds }, date: today, isDelete: false },
        include: [
          { model: WorkSchedule, as: "workSchedule", attributes: ["id", "endTime"] },
        ],
      });
      const shiftByUser = new Map<number, EmployeeShiftAssignment>();
      for (const s of shiftAssignments) shiftByUser.set(s.userId, s);

      // Group employees by their effective reminder time (endTime + grace)
      const byReminderTime = new Map<string, typeof missingCheckout>();

      for (const record of missingCheckout) {
        const shift = shiftByUser.get((record as any).userId);
        let endTime: string = defaultSchedule.endTime;

        if (shift) {
          if (shift.overrideEndTime) {
            endTime = shift.overrideEndTime;
          } else {
            const ws = (shift as any).workSchedule as WorkSchedule | null;
            if (ws?.endTime) endTime = ws.endTime;
          }
        }

        const reminderTime = minutesToTime(timeToMinutes(endTime) + gracePeriod);
        logger.info(`[CRON:reminder] userId=${(record as any).userId} endTime=${endTime} grace=${gracePeriod} → reminderAt=${reminderTime}`);

        if (!byReminderTime.has(reminderTime)) byReminderTime.set(reminderTime, []);
        byReminderTime.get(reminderTime)!.push(record);
      }

      // Only process the bucket matching current time
      const due = byReminderTime.get(currentTime);
      logger.info(`[CRON:reminder] currentTime=${currentTime} | due=${due?.length ?? 0} | buckets=[${[...byReminderTime.keys()].join(', ')}]`);
      if (!due?.length) return;

      const employees = due.map((r: any) => ({
        userId: r.userId,
        fullName: r.user?.fullName || "Unknown",
        checkIn: r.checkIn,
        date: today,
      }));

      // Create persistent notifications for managers
      const notificationResult = await NotificationService.notifyCheckoutMissing(employees);

      // Emit realtime event
      const io = getSocketInstance();
      if (io) {
        notificationResult.recipientUserIds.forEach((recipientUserId) => {
          io.to(`user:${recipientUserId}`).emit("checkout:missing", {
            date: today,
            count: due.length,
            userIds: employees.map((e) => e.userId),
          });
        });
      }

      logger.info(
        `[CRON] ${due.length} employees missing checkout at ${currentTime} — ${notificationResult.createdCount} notifications sent`
      );
    } catch (error) {
      logger.error("[CRON] Checkout reminder failed", { error });
    }
  });

  logger.info("[CRON] Checkout reminder job scheduled (per-employee endTime + grace)");
}
