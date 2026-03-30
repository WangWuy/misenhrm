import { Op } from "sequelize";
import { AttendanceRecord, AttendanceStatus } from "../models/attendance-record.model";
import { AttendanceLog } from "../models/attendance-log.model";
import { EmployeeShiftAssignment } from "../models/employee-shift-assignment.model";
import { User } from "../models/user.model";
import { Device } from "../models/device.model";
import { WorkSchedule } from "../models/work-schedule.model";
import { AttendanceAccessService } from "./attendance-access.service";
import { AttendanceRecordCalculator } from "./attendance-record-calculator.service";
import { EmployeeShiftAssignmentService } from "./employee-shift-assignment.service";
import { AuditLogService } from "./audit-log.service";
import { BadRequestError, ForbiddenError, NotFoundError } from "../errors";
import { RequestAuditInfo } from "../utils/request-audit";

interface TimesheetQuery {
  month: string;
  name?: string;      // filter employee by fullName (case-insensitive)
  status?: number[];  // filter employees who have at least 1 day with these statuses
  role?: number;      // filter employee by role
}

interface DaySummaryEmployee {
  id: number;
  fullName: string;
  employeeCode: string | null;
  checkIn: Date | null;
  checkOut: Date | null;
  status: AttendanceStatus;
}

interface TodayDashboard {
  total: number;
  present: number;
  absent: number;
  missingCheckout: number;
  late: number;
  employees: {
    id: number;
    fullName: string;
    checkIn: Date | null;
    checkOut: Date | null;
    status: AttendanceStatus;
  }[];
}

interface EmployeeTimeline {
  hireDate?: string | Date | null;
  resignDate?: string | Date | null;
}

interface BoardEmployee extends EmployeeTimeline {
  id: number;
  fullName: string;
  employeeCode: string | null;
}

interface ResolvedScheduleDay {
  date: string;
  isEmploymentDay: boolean;
  workScheduleId: number | null;
  workScheduleName: string | null;
  effectiveStartTime: string | null;
  effectiveEndTime: string | null;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
  source: "default" | "assigned" | "override" | "inactive";
}

function formatTimeOnly(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export class AttendanceService {
  static normalizeDateOnly(value: string | Date | null | undefined): string | null {
    if (!value) return null;
    if (value instanceof Date) {
      return value.toISOString().split("T")[0];
    }
    return value.split("T")[0];
  }

  static isWithinEmploymentDate(date: string, timeline: EmployeeTimeline): boolean {
    const hireDate = this.normalizeDateOnly(timeline.hireDate);
    const resignDate = this.normalizeDateOnly(timeline.resignDate);

    if (hireDate && date < hireDate) return false;
    if (resignDate && date > resignDate) return false;
    return true;
  }

  private static buildEmploymentOverlapWhere(startDate: string, endDate: string) {
    return {
      [Op.and]: [
        {
          [Op.or]: [
            { hireDate: null },
            { hireDate: { [Op.lte]: endDate } },
          ],
        },
        {
          [Op.or]: [
            { resignDate: null },
            { resignDate: { [Op.gte]: startDate } },
          ],
        },
      ],
    };
  }

  private static buildMonthRange(month: string) {
    const [year, m] = month.split("-").map(Number);
    const startDate = `${year}-${String(m).padStart(2, "0")}-01`;
    const endDate = new Date(year, m, 0).toISOString().split("T")[0];
    const daysInMonth = new Date(year, m, 0).getDate();
    return { year, monthNumber: m, startDate, endDate, daysInMonth };
  }

  private static async findBoardEmployees(startDate: string, endDate: string, name?: string, role?: number) {
    const nameWhere = name?.trim()
      ? { fullName: { [Op.iLike]: `%${name.trim()}%` } }
      : {};
    const roleWhere = role ? { role } : {};

    return User.findAll({
      where: {
        isDelete: false,
        ...nameWhere,
        ...roleWhere,
        ...this.buildEmploymentOverlapWhere(startDate, endDate),
      },
      attributes: ["id", "fullName", "employeeCode", "hireDate", "resignDate"],
      order: [["fullName", "ASC"]],
    }) as Promise<BoardEmployee[]>;
  }

  private static async findLogsByFingerprintAndDate(fingerprintId: number, date: string) {
    const startOfDay = new Date(`${date}T00:00:00`);
    const endOfDay = new Date(`${date}T23:59:59`);

    return AttendanceLog.findAll({
      where: {
        fingerprintId,
        timestamp: { [Op.between]: [startOfDay, endOfDay] },
      },
      order: [["timestamp", "ASC"]],
    });
  }

  static async getAccessibleEmployees(userId: number) {
    const employees = await AttendanceAccessService.getAccessibleEmployees(userId);
    return { employees };
  }

  static async getMyAttendance(userId: number, month: string) {
    const [year, m] = month.split("-").map(Number);
    const startDate = `${year}-${String(m).padStart(2, "0")}-01`;
    const endDate = new Date(year, m, 0).toISOString().split("T")[0];
    const employee = await User.findOne({
      where: { id: userId, isDelete: false },
      attributes: ["id", "fullName", "employeeCode", "hireDate", "resignDate"],
    });

    const records = await AttendanceRecord.findAll({
      where: {
        userId,
        date: { [Op.between]: [startDate, endDate] },
      },
      order: [["date", "ASC"]],
    });

    const totalDays = records.length;
    const totalMinutes = records.reduce((sum, record) => sum + (record.totalMinutes || 0), 0);
    const lateDays = records.filter((record) => record.status === AttendanceStatus.LATE).length;
    const missingDays = records.filter((record) => record.status === AttendanceStatus.MISSING_CHECKOUT).length;

    return {
      month,
      employee,
      records,
      summary: {
        totalDays,
        totalHours: Math.floor(totalMinutes / 60),
        totalMinutes: totalMinutes % 60,
        lateDays,
        missingCheckoutDays: missingDays,
      },
    };
  }

  static async getEmployeeAttendance(employeeId: number, month: string) {
    return this.getMyAttendance(employeeId, month);
  }

  static async getEmployeeLogs(userId: number, date: string) {
    const user = await User.findByPk(userId);
    if (!user?.fingerprintId) return [];

    const startOfDay = new Date(`${date}T00:00:00`);
    const endOfDay = new Date(`${date}T23:59:59`);

    const logs = await AttendanceLog.findAll({
      where: {
        fingerprintId: user.fingerprintId,
        timestamp: { [Op.between]: [startOfDay, endOfDay] },
      },
      include: [{ model: Device, as: "device", attributes: ["id", "name"] }],
      order: [["timestamp", "ASC"]],
    });

    return logs.map((log: AttendanceLog & { device?: Device | null }) => ({
      id: log.id,
      timestamp: log.timestamp,
      deviceId: log.deviceId,
      deviceName: log.device?.name || "Cloud Sync",
      punchType: log.type,
    }));
  }

  private static async recalculateSingleAttendanceRecord(
    employee: User,
    date: string,
    existingRecord: AttendanceRecord | null
  ): Promise<boolean> {
    const schedule = await EmployeeShiftAssignmentService.getEffectiveScheduleForDate(employee.id, date);

    if (existingRecord && !existingRecord.autoGenerated) {
      const checkInTime = formatTimeOnly(existingRecord.checkIn);
      if (!checkInTime) {
        return false;
      }

      const recalculated = AttendanceRecordCalculator.calculateFromTimes(
        date,
        schedule,
        checkInTime,
        formatTimeOnly(existingRecord.checkOut)
      );

      await existingRecord.update({
        checkIn: recalculated.checkIn,
        checkOut: recalculated.checkOut,
        totalMinutes: recalculated.totalMinutes,
        lunchDeducted: recalculated.lunchDeducted,
        status: recalculated.status,
      });
      return true;
    }

    if (!employee.fingerprintId) {
      if (existingRecord?.autoGenerated) {
        await existingRecord.destroy();
        return true;
      }
      return false;
    }

    const logs = await this.findLogsByFingerprintAndDate(employee.fingerprintId, date);
    if (logs.length === 0) {
      if (existingRecord?.autoGenerated) {
        await existingRecord.destroy();
        return true;
      }
      return false;
    }

    const processed = AttendanceRecordCalculator.calculateFromLogs(date, logs, schedule);
    await AttendanceRecord.upsert({
      userId: employee.id,
      date: processed.date,
      checkIn: processed.checkIn,
      checkOut: processed.checkOut,
      totalMinutes: processed.totalMinutes,
      lunchDeducted: processed.lunchDeducted,
      status: processed.status,
      autoGenerated: true,
      note: existingRecord?.autoGenerated ? existingRecord.note : null,
    });
    return true;
  }

  static async recalculateEmployeeAttendanceForDates(employeeId: number, dates: string[]) {
    const uniqueDates = [...new Set(dates)].sort();
    if (uniqueDates.length === 0) {
      return [];
    }

    const employee = await User.findOne({
      where: { id: employeeId, isDelete: false },
      attributes: ["id", "fullName", "fingerprintId", "hireDate", "resignDate"],
    });
    if (!employee) {
      throw new NotFoundError("Nhân viên không tồn tại");
    }

    const existingRecords = await AttendanceRecord.findAll({
      where: {
        userId: employeeId,
        date: { [Op.in]: uniqueDates },
      },
    });
    const recordsByDate = new Map(existingRecords.map((record) => [record.date, record]));

    const changedDates: string[] = [];
    for (const date of uniqueDates) {
      if (!this.isWithinEmploymentDate(date, employee)) {
        continue;
      }

      const changed = await this.recalculateSingleAttendanceRecord(
        employee as User,
        date,
        recordsByDate.get(date) || null
      );
      if (changed) {
        changedDates.push(date);
      }
    }

    return changedDates;
  }

  static async updateEmployeeAttendanceRecord(input: {
    actorUserId: number;
    employeeId: number;
    date: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    note: string;
    auditInfo?: RequestAuditInfo;
  }) {
    const { actorUserId, employeeId, date, note, auditInfo } = input;
    const access = await AttendanceAccessService.getAccessForUser(actorUserId, employeeId);
    if (!access.canEdit) {
      throw new ForbiddenError("Bạn không có quyền sửa công của nhân viên này");
    }

    const employee = await User.findOne({
      where: { id: employeeId, isDelete: false },
      attributes: ["id", "fullName", "hireDate", "resignDate"],
    });
    if (!employee) {
      throw new NotFoundError("Nhân viên không tồn tại");
    }

    if (!this.isWithinEmploymentDate(date, employee)) {
      throw new BadRequestError("Ngày công nằm ngoài thời gian làm việc của nhân viên");
    }

    const schedule = await EmployeeShiftAssignmentService.resolveSchedule(employeeId, date);
    if (!schedule) {
      throw new BadRequestError("Chưa có cấu hình giờ làm việc cho nhân viên này");
    }

    const existingRecord = await AttendanceRecord.findOne({
      where: { userId: employeeId, date },
    });

    const finalCheckInTime = input.checkInTime || formatTimeOnly(existingRecord?.checkIn);
    if (!finalCheckInTime) {
      throw new BadRequestError("Phải có giờ check-in để lưu công");
    }

    const calculated = AttendanceRecordCalculator.calculateFromTimes(
      date,
      schedule,
      finalCheckInTime,
      input.checkOutTime
    );

    const payload = {
      userId: employeeId,
      date,
      checkIn: calculated.checkIn,
      checkOut: calculated.checkOut,
      totalMinutes: calculated.totalMinutes,
      lunchDeducted: calculated.lunchDeducted,
      status: calculated.status,
      note,
      autoGenerated: false,
    };

    const oldValue = existingRecord
      ? {
          checkIn: existingRecord.checkIn,
          checkOut: existingRecord.checkOut,
          totalMinutes: existingRecord.totalMinutes,
          lunchDeducted: existingRecord.lunchDeducted,
          status: existingRecord.status,
          note: existingRecord.note,
          autoGenerated: existingRecord.autoGenerated,
        }
      : {};

    const record = existingRecord
      ? await existingRecord.update(payload)
      : await AttendanceRecord.create(payload);

    await AuditLogService.logUpdate(
      "AttendanceRecord",
      record.id,
      actorUserId,
      oldValue,
      {
        checkIn: record.checkIn,
        checkOut: record.checkOut,
        totalMinutes: record.totalMinutes,
        lunchDeducted: record.lunchDeducted,
        status: record.status,
        note: record.note,
        autoGenerated: record.autoGenerated,
      },
      {
        ipAddress: auditInfo?.ipAddress ?? null,
        userAgent: auditInfo?.userAgent ?? null,
        reason: note,
      }
    );

    return {
      record,
      recipientUserIds: [
        employeeId,
        ...(await AttendanceAccessService.getViewerIdsForEmployee(employeeId)),
      ],
    };
  }

  static async getTimesheet(query: TimesheetQuery) {
    const { month, name, status, role } = query;
    const { year, monthNumber, startDate, endDate, daysInMonth } = this.buildMonthRange(month);
    const employees = await this.findBoardEmployees(startDate, endDate, name, role);

    const records = await AttendanceRecord.findAll({
      where: {
        userId: { [Op.in]: employees.map((employee) => employee.id) },
        date: { [Op.between]: [startDate, endDate] },
      },
      order: [["date", "ASC"]],
    });

    const recordsByUser = new Map<number, typeof records>();
    for (const record of records) {
      const list = recordsByUser.get(record.userId) || [];
      list.push(record);
      recordsByUser.set(record.userId, list);
    }

    const timesheet = employees.map((employee) => {
      const userRecords = recordsByUser.get(employee.id) || [];
      const eligibleRecords = userRecords.filter((record) => this.isWithinEmploymentDate(record.date, employee));
      const recordsByDate = new Map(eligibleRecords.map((record) => [record.date, record]));

      const days = Array.from({ length: daysInMonth }, (_, index) => {
        const dateStr = `${year}-${String(monthNumber).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`;
        if (!this.isWithinEmploymentDate(dateStr, employee)) {
          return {
            date: dateStr,
            checkIn: null,
            checkOut: null,
            totalMinutes: null,
            status: null,
          };
        }

        const record = recordsByDate.get(dateStr);
        return {
          date: dateStr,
          checkIn: record?.checkIn || null,
          checkOut: record?.checkOut || null,
          totalMinutes: record?.totalMinutes || null,
          status: record?.status || AttendanceStatus.ABSENT,
        };
      });

      const totalMinutes = eligibleRecords.reduce((sum, record) => sum + (record.totalMinutes || 0), 0);

      return {
        employee: {
          id: employee.id,
          fullName: employee.fullName,
          employeeCode: employee.employeeCode,
        },
        days,
        summary: {
          presentDays: eligibleRecords.filter((record) =>
            [AttendanceStatus.PRESENT, AttendanceStatus.EARLY_LEAVE].includes(record.status)
          ).length,
          lateDays: eligibleRecords.filter((record) => record.status === AttendanceStatus.LATE).length,
          absentDays: days.filter((day) => day.status === AttendanceStatus.ABSENT).length,
          totalHours: Math.floor(totalMinutes / 60),
          totalMinutes: totalMinutes % 60,
        },
      };
    });

    // Post-process: status filter — keep employees with at least 1 matching day
    const filteredTimesheet = status?.length
      ? timesheet.filter((row) =>
          row.days.some((day) => day.status !== null && status.includes(day.status))
        )
      : timesheet;

    return { month, daysInMonth, timesheet: filteredTimesheet };
  }

  static async getScheduleBoard(query: Omit<TimesheetQuery, "status">) {
    const { month, name, role } = query;
    const { year, monthNumber, startDate, endDate, daysInMonth } = this.buildMonthRange(month);
    const employees = await this.findBoardEmployees(startDate, endDate, name, role);

    const assignments = await EmployeeShiftAssignment.findAll({
      where: {
        userId: { [Op.in]: employees.map((employee) => employee.id) },
        date: { [Op.between]: [startDate, endDate] },
        isDelete: false,
      },
      include: [
        {
          model: WorkSchedule,
          as: "workSchedule",
          attributes: [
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
          ],
        },
      ],
      order: [["date", "ASC"]],
    });

    const defaultSchedule = await WorkSchedule.findOne({
      where: { isDefault: true, isDelete: false },
    });
    if (!defaultSchedule) {
      throw new NotFoundError("Không tìm thấy ca làm việc mặc định");
    }

    const assignmentsByUserAndDate = new Map<string, EmployeeShiftAssignment & { workSchedule?: WorkSchedule | null }>();
    assignments.forEach((assignment) => {
      assignmentsByUserAndDate.set(`${assignment.userId}:${assignment.date}`, assignment as EmployeeShiftAssignment & { workSchedule?: WorkSchedule | null });
    });

    const timesheet = employees.map((employee) => {
      const days: ResolvedScheduleDay[] = Array.from({ length: daysInMonth }, (_, index) => {
        const dateStr = `${year}-${String(monthNumber).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`;
        if (!this.isWithinEmploymentDate(dateStr, employee)) {
          return {
            date: dateStr,
            isEmploymentDay: false,
            workScheduleId: null,
            workScheduleName: null,
            effectiveStartTime: null,
            effectiveEndTime: null,
            overrideStartTime: null,
            overrideEndTime: null,
            source: "inactive",
          };
        }

        const assignment = assignmentsByUserAndDate.get(`${employee.id}:${dateStr}`);
        const schedule = assignment?.workSchedule || defaultSchedule;
        const source = assignment
          ? assignment.overrideStartTime || assignment.overrideEndTime
            ? "override"
            : "assigned"
          : "default";

        return {
          date: dateStr,
          isEmploymentDay: true,
          workScheduleId: schedule.id,
          workScheduleName: schedule.name,
          effectiveStartTime: assignment?.overrideStartTime || schedule.startTime,
          effectiveEndTime: assignment?.overrideEndTime || schedule.endTime,
          overrideStartTime: assignment?.overrideStartTime ?? null,
          overrideEndTime: assignment?.overrideEndTime ?? null,
          source,
        };
      });

      return {
        employee: {
          id: employee.id,
          fullName: employee.fullName,
          employeeCode: employee.employeeCode,
        },
        days,
      };
    });

    return { month, daysInMonth, timesheet };
  }

  /**
   * Trả về trạng thái tất cả nhân viên trong một ngày cụ thể.
   * Dùng cho filter "ngày cụ thể" và "bất thường hôm nay".
   */
  static async getDaySummary(date: string, options?: { role?: number }): Promise<{
    date: string;
    employees: DaySummaryEmployee[];
    summary: { total: number; present: number; late: number; absent: number; missingCheckout: number; earlyLeave: number };
  }> {
    const roleWhere = options?.role ? { role: options.role } : {};
    const activeEmployees = await User.findAll({
      where: {
        isDelete: false,
        ...roleWhere,
        ...this.buildEmploymentOverlapWhere(date, date),
      },
      attributes: ["id", "fullName", "employeeCode"],
    });

    const dayRecords = await AttendanceRecord.findAll({
      where: {
        userId: { [Op.in]: activeEmployees.map((e) => e.id) },
        date,
      },
    });
    const recordMap = new Map(dayRecords.map((r) => [r.userId, r]));

    const employees: DaySummaryEmployee[] = activeEmployees.map((emp) => {
      const record = recordMap.get(emp.id);
      return {
        id: emp.id,
        fullName: emp.fullName,
        employeeCode: emp.employeeCode ?? null,
        checkIn: record?.checkIn ?? null,
        checkOut: record?.checkOut ?? null,
        status: record?.status ?? AttendanceStatus.ABSENT,
      };
    });

    const summary = {
      total: employees.length,
      present: employees.filter((e) => e.status === AttendanceStatus.PRESENT).length,
      late: employees.filter((e) => e.status === AttendanceStatus.LATE).length,
      absent: employees.filter((e) => e.status === AttendanceStatus.ABSENT).length,
      missingCheckout: employees.filter((e) => e.status === AttendanceStatus.MISSING_CHECKOUT).length,
      earlyLeave: employees.filter((e) => e.status === AttendanceStatus.EARLY_LEAVE).length,
    };

    return { date, employees, summary };
  }

  static async getTodayDashboard(): Promise<TodayDashboard> {
    const today = new Date().toISOString().split("T")[0];

    const activeEmployees = await User.findAll({
      where: {
        isDelete: false,
        ...this.buildEmploymentOverlapWhere(today, today),
      },
      attributes: ["id", "fullName"],
    });

    const todayRecords = await AttendanceRecord.findAll({
      where: { date: today },
    });

    const recordMap = new Map(todayRecords.map((record) => [record.userId, record]));

    const employees = activeEmployees.map((employee) => {
      const record = recordMap.get(employee.id);
      return {
        id: employee.id,
        fullName: employee.fullName,
        checkIn: record?.checkIn || null,
        checkOut: record?.checkOut || null,
        status: record?.status || AttendanceStatus.ABSENT,
      };
    });

    return {
      total: activeEmployees.length,
      present: employees.filter((employee) =>
        [AttendanceStatus.PRESENT, AttendanceStatus.LATE].includes(employee.status)
      ).length,
      absent: employees.filter((employee) => employee.status === AttendanceStatus.ABSENT).length,
      missingCheckout: employees.filter((employee) => employee.status === AttendanceStatus.MISSING_CHECKOUT).length,
      late: employees.filter((employee) => employee.status === AttendanceStatus.LATE).length,
      employees,
    };
  }
}
