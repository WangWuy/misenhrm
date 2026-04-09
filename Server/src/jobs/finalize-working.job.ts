import cron from "node-cron";
import { Op } from "sequelize";
import { AttendanceRecord, AttendanceStatus } from "../models/attendance-record.model";
import { EmployeeShiftAssignment } from "../models/employee-shift-assignment.model";
import { WorkSchedule } from "../models/work-schedule.model";
import logger from "../utils/logger";

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Chạy mỗi phút — tìm các record WORKING mà ca đã kết thúc (endTime + checkoutGrace đã qua)
 * và chuyển sang MISSING_CHECKOUT.
 */
export function startFinalizeWorkingJob(): void {
  cron.schedule("* * * * *", async () => {
    const now = new Date();
    // Giờ VN = UTC+7
    const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const today = vnNow.toISOString().split("T")[0];
    const currentMinutes = vnNow.getUTCHours() * 60 + vnNow.getUTCMinutes();

    try {
      const workingRecords = await AttendanceRecord.findAll({
        where: {
          date: today,
          status: AttendanceStatus.WORKING,
          checkIn: { [Op.not]: null },
          checkOut: null,
        },
      });

      if (!workingRecords.length) return;

      const defaultSchedule = await WorkSchedule.findOne({ where: { isDefault: true } });
      const userIds = workingRecords.map((r) => r.userId);

      const shiftAssignments = await EmployeeShiftAssignment.findAll({
        where: { userId: { [Op.in]: userIds }, date: today, isDelete: false },
        include: [
          { model: WorkSchedule, as: "workSchedule", attributes: ["id", "endTime", "checkoutGraceMinutes"] },
        ],
      });
      const shiftByUser = new Map<number, EmployeeShiftAssignment>();
      for (const s of shiftAssignments) shiftByUser.set(s.userId, s);

      for (const record of workingRecords) {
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

        const deadline = timeToMinutes(endTime) + graceMinutes;
        if (currentMinutes >= deadline) {
          await record.update({ status: AttendanceStatus.MISSING_CHECKOUT });
          logger.info(`[CRON:finalize] userId=${record.userId} WORKING → MISSING_CHECKOUT (deadline ${endTime}+${graceMinutes}min)`);
        }
      }
    } catch (error) {
      logger.error("[CRON:finalize] Failed to finalize WORKING records", { error });
    }
  });

  logger.info("[CRON] Finalize-working job scheduled (every minute)");
}
