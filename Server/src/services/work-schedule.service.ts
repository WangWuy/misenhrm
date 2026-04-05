import { WorkSchedule } from "../models/work-schedule.model";
import { EmployeeShiftAssignment } from "../models/employee-shift-assignment.model";

export type WorkSchedulePayload = {
  name: string;
  startTime: string;
  endTime: string;
  lunchStart?: string | null;
  lunchEnd?: string | null;
  lunchPaid?: boolean;
  graceMinutes?: number;
  checkoutGraceMinutes?: number;
  missingCheckoutReminderEnabled?: boolean;
  missingCheckoutReminderTime?: string | null;
};

export class WorkScheduleService {

  static async findDefault() {
    return WorkSchedule.findOne({ where: { isDefault: true } });
  }

  static async findAll() {
    return WorkSchedule.findAll({ where: { isDelete: false }, order: [["isDefault", "DESC"]] });
  }

  static async create(data: WorkSchedulePayload) {
    return WorkSchedule.create({
      ...data,
      isDefault: false,
    });
  }

  static async update(id: number, data: Partial<WorkSchedulePayload>) {
    const schedule = await WorkSchedule.findByPk(id);
    if (!schedule) throw new Error("Cấu hình giờ làm việc không tồn tại");
    return schedule.update(data);
  }

  static async delete(id: number) {
    const schedule = await WorkSchedule.findByPk(id);
    if (!schedule) throw new Error("Cấu hình giờ làm việc không tồn tại");
    if (schedule.isDefault) throw new Error("Không thể xoá ca làm việc mặc định");

    const assignmentCount = await EmployeeShiftAssignment.count({
      where: { workScheduleId: id, isDelete: false },
    });
    if (assignmentCount > 0) {
      throw new Error(`Không thể xoá ca đang được gán cho ${assignmentCount} lịch làm việc. Vui lòng gỡ gán trước khi xoá.`);
    }

    await schedule.destroy();
  }
}
