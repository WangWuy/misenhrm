import { Op } from "sequelize";
import {
  EmployeeShiftAssignment,
  EmployeeShiftAssignmentType,
} from "../models/employee-shift-assignment.model";
import { WorkSchedule } from "../models/work-schedule.model";
import { ScheduleTiming } from "./attendance-record-calculator.service";

export type ScheduleSource = "default" | "assigned" | "override" | "off";

export interface ShiftAssignmentPayload {
  date: string;
  assignmentType?: EmployeeShiftAssignmentType;
  workScheduleId?: number | null;
  overrideStartTime?: string | null;
  overrideEndTime?: string | null;
  overrideLunchStart?: string | null;
  overrideLunchEnd?: string | null;
}

export type ShiftBatchPayload =
  | {
      mode: "apply";
      dates: string[];
      assignmentType?: EmployeeShiftAssignmentType;
      workScheduleId?: number | null;
      overrideStartTime?: string | null;
      overrideEndTime?: string | null;
      overrideLunchStart?: string | null;
      overrideLunchEnd?: string | null;
    }
  | {
      mode: "reset";
      dates: string[];
    };

export interface EffectiveShiftSchedule extends ScheduleTiming {
  assignmentType: "work";
  isDayOff: false;
  workScheduleId: number;
  workScheduleName: string;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
  overrideLunchStart: string | null;
  overrideLunchEnd: string | null;
  effectiveStartTime: string;
  effectiveEndTime: string;
  source: Exclude<ScheduleSource, "off">;
  isDefaultSchedule: boolean;
}

export interface EffectiveDayOffAssignment {
  assignmentType: "off";
  isDayOff: true;
  workScheduleId: null;
  workScheduleName: null;
  startTime: null;
  endTime: null;
  lunchStart: null;
  lunchEnd: null;
  lunchPaid: false;
  graceMinutes: 0;
  checkoutGraceMinutes: 0;
  overrideStartTime: null;
  overrideEndTime: null;
  overrideLunchStart: null;
  overrideLunchEnd: null;
  effectiveStartTime: null;
  effectiveEndTime: null;
  source: "off";
  isDefaultSchedule: false;
}

export type ResolvedDayAssignment = EffectiveShiftSchedule | EffectiveDayOffAssignment;

interface AssignmentWithSchedule extends EmployeeShiftAssignment {
  workSchedule?: WorkSchedule | null;
}

type SerializedWorkSchedule = {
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

type AssignmentResponse = {
  id: number;
  date: string;
  assignmentType: EmployeeShiftAssignmentType;
  isDayOff: boolean;
  workScheduleId: number | null;
  assignedBy: number;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
  overrideLunchStart: string | null;
  overrideLunchEnd: string | null;
  effectiveStartTime: string | null;
  effectiveEndTime: string | null;
  source: Exclude<ScheduleSource, "default">;
  workSchedule: SerializedWorkSchedule | null;
};

type BulkShiftAssignmentPayload = Omit<ShiftAssignmentPayload, "date"> & {
  dates: string[];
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
    overrideLunchStart?: string | null,
    overrideLunchEnd?: string | null,
    sourceHint?: Exclude<ScheduleSource, "off">
  ): EffectiveShiftSchedule {
    const normalizedOverrideStart = overrideStartTime || null;
    const normalizedOverrideEnd = overrideEndTime || null;
    const normalizedOverrideLunchStart = overrideLunchStart || null;
    const normalizedOverrideLunchEnd = overrideLunchEnd || null;
    const hasOverride = Boolean(
      normalizedOverrideStart
      || normalizedOverrideEnd
      || normalizedOverrideLunchStart
      || normalizedOverrideLunchEnd
    );

    return {
      assignmentType: "work",
      isDayOff: false,
      workScheduleId: schedule.id,
      workScheduleName: schedule.name,
      startTime: normalizedOverrideStart || schedule.startTime,
      endTime: normalizedOverrideEnd || schedule.endTime,
      lunchStart: normalizedOverrideLunchStart || schedule.lunchStart || null,
      lunchEnd: normalizedOverrideLunchEnd || schedule.lunchEnd || null,
      lunchPaid: schedule.lunchPaid,
      graceMinutes: schedule.graceMinutes,
      checkoutGraceMinutes: schedule.checkoutGraceMinutes,
      overrideStartTime: normalizedOverrideStart,
      overrideEndTime: normalizedOverrideEnd,
      overrideLunchStart: normalizedOverrideLunchStart,
      overrideLunchEnd: normalizedOverrideLunchEnd,
      effectiveStartTime: normalizedOverrideStart || schedule.startTime,
      effectiveEndTime: normalizedOverrideEnd || schedule.endTime,
      source: sourceHint || (hasOverride ? "override" : "assigned"),
      isDefaultSchedule: schedule.isDefault,
    };
  }

  private static buildDayOffAssignment(): EffectiveDayOffAssignment {
    return {
      assignmentType: "off",
      isDayOff: true,
      workScheduleId: null,
      workScheduleName: null,
      startTime: null,
      endTime: null,
      lunchStart: null,
      lunchEnd: null,
      lunchPaid: false,
      graceMinutes: 0,
      checkoutGraceMinutes: 0,
      overrideStartTime: null,
      overrideEndTime: null,
      overrideLunchStart: null,
      overrideLunchEnd: null,
      effectiveStartTime: null,
      effectiveEndTime: null,
      source: "off",
      isDefaultSchedule: false,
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
    overrideEndTime?: string | null,
    overrideLunchStart?: string | null,
    overrideLunchEnd?: string | null
  ) {
    const normalizedStart = overrideStartTime && overrideStartTime !== schedule.startTime
      ? overrideStartTime
      : null;
    const normalizedEnd = overrideEndTime && overrideEndTime !== schedule.endTime
      ? overrideEndTime
      : null;
    const normalizedLunchStart = overrideLunchStart && overrideLunchStart !== schedule.lunchStart
      ? overrideLunchStart
      : null;
    const normalizedLunchEnd = overrideLunchEnd && overrideLunchEnd !== schedule.lunchEnd
      ? overrideLunchEnd
      : null;

    return {
      overrideStartTime: normalizedStart,
      overrideEndTime: normalizedEnd,
      overrideLunchStart: normalizedLunchStart,
      overrideLunchEnd: normalizedLunchEnd,
    };
  }

  private static serializeWorkSchedule(schedule: WorkSchedule): SerializedWorkSchedule {
    return {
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
    };
  }

  private static serializeAssignment(assignment: AssignmentWithSchedule): AssignmentResponse {
    const assignmentType = assignment.assignmentType ?? "work";
    if (assignmentType === "off") {
      return {
        id: assignment.id,
        date: assignment.date,
        assignmentType: "off",
        isDayOff: true,
        workScheduleId: null,
        assignedBy: assignment.assignedBy,
        overrideStartTime: null,
        overrideEndTime: null,
        overrideLunchStart: null,
        overrideLunchEnd: null,
        effectiveStartTime: null,
        effectiveEndTime: null,
        source: "off",
        workSchedule: null,
      };
    }

    const schedule = assignment.workSchedule;
    if (!schedule) {
      throw new Error("Lịch ca không hợp lệ");
    }

    const effective = this.buildEffectiveSchedule(
      schedule,
      assignment.overrideStartTime,
      assignment.overrideEndTime,
      assignment.overrideLunchStart,
      assignment.overrideLunchEnd
    );

    return {
      id: assignment.id,
      date: assignment.date,
      assignmentType: "work",
      isDayOff: false,
      workScheduleId: assignment.workScheduleId,
      assignedBy: assignment.assignedBy,
      overrideStartTime: assignment.overrideStartTime ?? null,
      overrideEndTime: assignment.overrideEndTime ?? null,
      overrideLunchStart: assignment.overrideLunchStart ?? null,
      overrideLunchEnd: assignment.overrideLunchEnd ?? null,
      effectiveStartTime: effective.effectiveStartTime,
      effectiveEndTime: effective.effectiveEndTime,
      source: effective.source === "default" ? "assigned" : effective.source,
      workSchedule: this.serializeWorkSchedule(schedule),
    };
  }

  static async assign(userId: number, payload: ShiftAssignmentPayload, assignedBy: number) {
    const assignmentType = payload.assignmentType ?? "work";
    const existing = await EmployeeShiftAssignment.findOne({
      where: { userId, date: payload.date },
      paranoid: false,
    });

    let assignmentData: Partial<EmployeeShiftAssignment>;
    if (assignmentType === "off") {
      assignmentData = {
        workScheduleId: null,
        assignmentType: "off",
        assignedBy,
        overrideStartTime: null,
        overrideEndTime: null,
        overrideLunchStart: null,
        overrideLunchEnd: null,
      };
    } else {
      if (!payload.workScheduleId) {
        throw new Error("Ca làm việc không tồn tại");
      }

      const schedule = await this.findScheduleById(payload.workScheduleId);
      const normalized = this.normalizeOverrideTimes(
        schedule,
        payload.overrideStartTime,
        payload.overrideEndTime,
        payload.overrideLunchStart,
        payload.overrideLunchEnd
      );

      assignmentData = {
        workScheduleId: payload.workScheduleId,
        assignmentType: "work",
        assignedBy,
        overrideStartTime: normalized.overrideStartTime,
        overrideEndTime: normalized.overrideEndTime,
        overrideLunchStart: normalized.overrideLunchStart,
        overrideLunchEnd: normalized.overrideLunchEnd,
      };
    }

    let assignment: EmployeeShiftAssignment;
    if (existing) {
      if (existing.deletedAt) {
        await existing.restore();
      }
      assignment = await existing.update(assignmentData);
    } else {
      assignment = await EmployeeShiftAssignment.create({
        userId,
        date: payload.date,
        assignedBy,
        assignmentType,
        workScheduleId: assignmentData.workScheduleId ?? null,
        overrideStartTime: assignmentData.overrideStartTime ?? null,
        overrideEndTime: assignmentData.overrideEndTime ?? null,
        overrideLunchStart: assignmentData.overrideLunchStart ?? null,
        overrideLunchEnd: assignmentData.overrideLunchEnd ?? null,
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

  static async bulkAssign(userId: number, payload: BulkShiftAssignmentPayload, assignedBy: number) {
    const results = await Promise.all(
      payload.dates.map((date) =>
        this.assign(
          userId,
          {
            date,
            assignmentType: payload.assignmentType,
            workScheduleId: payload.workScheduleId,
            overrideStartTime: payload.overrideStartTime,
            overrideEndTime: payload.overrideEndTime,
            overrideLunchStart: payload.overrideLunchStart,
            overrideLunchEnd: payload.overrideLunchEnd,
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
            assignmentType: payload.assignmentType,
            workScheduleId: payload.workScheduleId,
            overrideStartTime: payload.overrideStartTime,
            overrideEndTime: payload.overrideEndTime,
            overrideLunchStart: payload.overrideLunchStart,
            overrideLunchEnd: payload.overrideLunchEnd,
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

  static async getEffectiveScheduleForDate(userId: number, date: string): Promise<ResolvedDayAssignment> {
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
      const assignmentType = assignment.assignmentType ?? "work";
      if (assignmentType === "off") {
        return this.buildDayOffAssignment();
      }

      const schedule = (assignment as AssignmentWithSchedule).workSchedule;
      if (schedule) {
        return this.buildEffectiveSchedule(
          schedule,
          assignment.overrideStartTime,
          assignment.overrideEndTime,
          assignment.overrideLunchStart,
          assignment.overrideLunchEnd
        );
      }
    }

    const defaultSchedule = await WorkSchedule.findOne({
      where: { isDefault: true, isDelete: false },
    });
    if (!defaultSchedule) {
      throw new Error("Không tìm thấy ca làm việc mặc định");
    }

    return this.buildEffectiveSchedule(defaultSchedule, null, null, null, null, "default");
  }

  static async resolveSchedule(userId: number, date: string): Promise<ResolvedDayAssignment> {
    return this.getEffectiveScheduleForDate(userId, date);
  }
}
