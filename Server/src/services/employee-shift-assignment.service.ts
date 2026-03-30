import { Op } from "sequelize";
import { EmployeeShiftAssignment } from "../models/employee-shift-assignment.model";
import { WorkSchedule } from "../models/work-schedule.model";
import { ScheduleTiming } from "./attendance-record-calculator.service";

export type ScheduleSource = "default" | "assigned" | "override";

export interface ShiftAssignmentPayload {
  date: string;
  workScheduleId: number;
  overrideStartTime?: string | null;
  overrideEndTime?: string | null;
}

export type ShiftBatchPayload =
  | {
      mode: "apply";
      dates: string[];
      workScheduleId: number;
      overrideStartTime?: string | null;
      overrideEndTime?: string | null;
    }
  | {
      mode: "reset";
      dates: string[];
    };

export interface EffectiveShiftSchedule extends ScheduleTiming {
  workScheduleId: number;
  workScheduleName: string;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
  effectiveStartTime: string;
  effectiveEndTime: string;
  source: ScheduleSource;
  isDefaultSchedule: boolean;
}

interface AssignmentWithSchedule extends EmployeeShiftAssignment {
  workSchedule?: WorkSchedule | null;
}

type AssignmentResponse = {
  id: number;
  date: string;
  workScheduleId: number;
  assignedBy: number;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
  effectiveStartTime: string;
  effectiveEndTime: string;
  source: Exclude<ScheduleSource, "default">;
  workSchedule: {
    id: number;
    name: string;
    startTime: string;
    endTime: string;
    lunchStart: string | null;
    lunchEnd: string | null;
    lunchPaid: boolean;
    graceMinutes: number;
    checkoutGraceMinutes: number;
    missingCheckoutReminderEnabled: boolean;
    missingCheckoutReminderTime: string | null;
    isDefault: boolean;
  };
};

export class EmployeeShiftAssignmentService {
  private static scheduleAttributes = [
    "id",
    "name",
    "startTime",
    "endTime",
    "lunchStart",
    "lunchEnd",
    "lunchPaid",
    "graceMinutes",
    "checkoutGraceMinutes",
    "missingCheckoutReminderEnabled",
    "missingCheckoutReminderTime",
    "isDefault",
  ] as const;

  private static buildEffectiveSchedule(
    schedule: WorkSchedule,
    overrideStartTime?: string | null,
    overrideEndTime?: string | null,
    sourceHint?: ScheduleSource
  ): EffectiveShiftSchedule {
    const normalizedOverrideStart = overrideStartTime || null;
    const normalizedOverrideEnd = overrideEndTime || null;
    const hasOverride = Boolean(normalizedOverrideStart || normalizedOverrideEnd);

    return {
      workScheduleId: schedule.id,
      workScheduleName: schedule.name,
      startTime: normalizedOverrideStart || schedule.startTime,
      endTime: normalizedOverrideEnd || schedule.endTime,
      lunchStart: schedule.lunchStart ?? null,
      lunchEnd: schedule.lunchEnd ?? null,
      lunchPaid: schedule.lunchPaid,
      graceMinutes: schedule.graceMinutes,
      checkoutGraceMinutes: schedule.checkoutGraceMinutes,
      overrideStartTime: normalizedOverrideStart,
      overrideEndTime: normalizedOverrideEnd,
      effectiveStartTime: normalizedOverrideStart || schedule.startTime,
      effectiveEndTime: normalizedOverrideEnd || schedule.endTime,
      source: sourceHint || (hasOverride ? "override" : "assigned"),
      isDefaultSchedule: schedule.isDefault,
    };
  }

  private static async findScheduleById(workScheduleId: number): Promise<WorkSchedule> {
    const schedule = await WorkSchedule.findOne({
      where: { id: workScheduleId, isDelete: false },
    });
    if (!schedule) {
      throw new Error("Ca làm việc không tồn tại");
    }
    return schedule;
  }

  private static normalizeOverrideTimes(
    schedule: WorkSchedule,
    overrideStartTime?: string | null,
    overrideEndTime?: string | null
  ) {
    const normalizedStart = overrideStartTime && overrideStartTime !== schedule.startTime
      ? overrideStartTime
      : null;
    const normalizedEnd = overrideEndTime && overrideEndTime !== schedule.endTime
      ? overrideEndTime
      : null;

    return {
      overrideStartTime: normalizedStart,
      overrideEndTime: normalizedEnd,
    };
  }

  private static serializeAssignment(assignment: AssignmentWithSchedule): AssignmentResponse {
    const schedule = assignment.workSchedule;
    if (!schedule) {
      throw new Error("Lịch ca không hợp lệ");
    }

    const effective = this.buildEffectiveSchedule(
      schedule,
      assignment.overrideStartTime,
      assignment.overrideEndTime
    );

    return {
      id: assignment.id,
      date: assignment.date,
      workScheduleId: assignment.workScheduleId,
      assignedBy: assignment.assignedBy,
      overrideStartTime: assignment.overrideStartTime ?? null,
      overrideEndTime: assignment.overrideEndTime ?? null,
      effectiveStartTime: effective.effectiveStartTime,
      effectiveEndTime: effective.effectiveEndTime,
      source: effective.source as Exclude<ScheduleSource, "default">,
      workSchedule: {
        id: schedule.id,
        name: schedule.name,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        lunchStart: schedule.lunchStart ?? null,
        lunchEnd: schedule.lunchEnd ?? null,
        lunchPaid: schedule.lunchPaid,
        graceMinutes: schedule.graceMinutes,
        checkoutGraceMinutes: schedule.checkoutGraceMinutes,
        missingCheckoutReminderEnabled: schedule.missingCheckoutReminderEnabled,
        missingCheckoutReminderTime: schedule.missingCheckoutReminderTime ?? null,
        isDefault: schedule.isDefault,
      },
    };
  }

  static async assign(userId: number, payload: ShiftAssignmentPayload, assignedBy: number) {
    const schedule = await this.findScheduleById(payload.workScheduleId);
    const normalized = this.normalizeOverrideTimes(
      schedule,
      payload.overrideStartTime,
      payload.overrideEndTime
    );

    const existing = await EmployeeShiftAssignment.findOne({
      where: { userId, date: payload.date },
      paranoid: false,
    });

    let assignment: EmployeeShiftAssignment;
    if (existing) {
      if (existing.deletedAt) {
        await existing.restore();
      }
      assignment = await existing.update({
        workScheduleId: payload.workScheduleId,
        assignedBy,
        overrideStartTime: normalized.overrideStartTime,
        overrideEndTime: normalized.overrideEndTime,
      });
    } else {
      assignment = await EmployeeShiftAssignment.create({
        userId,
        workScheduleId: payload.workScheduleId,
        date: payload.date,
        assignedBy,
        overrideStartTime: normalized.overrideStartTime,
        overrideEndTime: normalized.overrideEndTime,
      });
    }

    const assignmentWithSchedule = await EmployeeShiftAssignment.findByPk(assignment.id, {
      include: [
        {
          model: WorkSchedule,
          as: "workSchedule",
          attributes: [...this.scheduleAttributes],
        },
      ],
    });

    if (!assignmentWithSchedule) {
      throw new Error("Không thể tải lại lịch ca vừa lưu");
    }

    return this.serializeAssignment(assignmentWithSchedule as AssignmentWithSchedule);
  }

  static async bulkAssign(
    userId: number,
    workScheduleId: number,
    dates: string[],
    assignedBy: number,
    overrides?: { overrideStartTime?: string | null; overrideEndTime?: string | null }
  ) {
    const results = await Promise.all(
      dates.map((date) =>
        this.assign(
          userId,
          {
            date,
            workScheduleId,
            overrideStartTime: overrides?.overrideStartTime,
            overrideEndTime: overrides?.overrideEndTime,
          },
          assignedBy
        )
      )
    );
    return results;
  }

  static async applyBatch(userId: number, assignedBy: number, payload: ShiftBatchPayload) {
    const uniqueDates = [...new Set(payload.dates)].sort();
    if (uniqueDates.length === 0) {
      return { dates: [], assignments: [] as AssignmentResponse[] };
    }

    if (payload.mode === "reset") {
      const assignments = await EmployeeShiftAssignment.findAll({
        where: {
          userId,
          date: { [Op.in]: uniqueDates },
          isDelete: false,
        },
      });
      await Promise.all(assignments.map((assignment) => assignment.destroy()));
      return { dates: uniqueDates, assignments: [] as AssignmentResponse[] };
    }

    const results = await Promise.all(
      uniqueDates.map((date) =>
        this.assign(
          userId,
          {
            date,
            workScheduleId: payload.workScheduleId,
            overrideStartTime: payload.overrideStartTime,
            overrideEndTime: payload.overrideEndTime,
          },
          assignedBy
        )
      )
    );

    return { dates: uniqueDates, assignments: results };
  }

  static async getAssignments(userId: number, startDate: string, endDate: string) {
    const assignments = await EmployeeShiftAssignment.findAll({
      where: {
        userId,
        date: { [Op.between]: [startDate, endDate] },
        isDelete: false,
      },
      include: [
        {
          model: WorkSchedule,
          as: "workSchedule",
          attributes: [...this.scheduleAttributes],
        },
      ],
      order: [["date", "ASC"]],
    });

    return assignments.map((assignment) => this.serializeAssignment(assignment as AssignmentWithSchedule));
  }

  static async removeAssignment(userId: number, date: string) {
    const assignment = await EmployeeShiftAssignment.findOne({
      where: { userId, date, isDelete: false },
    });
    if (!assignment) {
      throw new Error("Không tìm thấy lịch ca cho ngày này");
    }
    await assignment.destroy();
  }

  static async getEffectiveScheduleForDate(userId: number, date: string): Promise<EffectiveShiftSchedule> {
    const assignment = await EmployeeShiftAssignment.findOne({
      where: { userId, date, isDelete: false },
      include: [
        {
          model: WorkSchedule,
          as: "workSchedule",
          attributes: [...this.scheduleAttributes],
        },
      ],
    });

    if (assignment) {
      const schedule = (assignment as AssignmentWithSchedule).workSchedule;
      if (schedule) {
        return this.buildEffectiveSchedule(
          schedule,
          assignment.overrideStartTime,
          assignment.overrideEndTime
        );
      }
    }

    const defaultSchedule = await WorkSchedule.findOne({
      where: { isDefault: true, isDelete: false },
    });
    if (!defaultSchedule) {
      throw new Error("Không tìm thấy ca làm việc mặc định");
    }

    return this.buildEffectiveSchedule(defaultSchedule, null, null, "default");
  }

  static async resolveSchedule(userId: number, date: string): Promise<EffectiveShiftSchedule> {
    return this.getEffectiveScheduleForDate(userId, date);
  }
}
