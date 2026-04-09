import { AttendanceLog } from "../models/attendance-log.model";
import { AttendanceStatus } from "../models/attendance-record.model";
const MIN_GAP_MINUTES = 5;       // Khoảng cách tối thiểu giữa 2 scan hợp lệ
const MIN_CHECKOUT_HOURS = 4;    // Checkout chỉ tính khi cách check-in ít nhất 4 giờ

export interface ScheduleTiming {
  startTime: string;
  endTime: string;
  lunchStart?: string | null;
  lunchEnd?: string | null;
  lunchPaid: boolean;
  graceMinutes: number;
  checkoutGraceMinutes: number;
}

export interface CalculatedAttendanceRecord {
  date: string;
  checkIn: Date;
  checkOut: Date | null;
  totalMinutes: number | null;
  lunchDeducted: boolean;
  status: AttendanceStatus;
}

function buildDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00`);
}

/**
 * Lọc bỏ các scan trùng/bấm nhầm.
 * Nếu khoảng cách giữa 2 log liên tiếp < minGapMinutes → giữ log đầu, bỏ log sau.
 */
function deduplicateLogs(sortedLogs: AttendanceLog[], minGapMinutes: number): AttendanceLog[] {
  if (sortedLogs.length <= 1) return sortedLogs;

  const result: AttendanceLog[] = [sortedLogs[0]];
  for (let i = 1; i < sortedLogs.length; i++) {
    const prev = result[result.length - 1];
    const curr = sortedLogs[i];
    const gapMs = new Date(curr.timestamp).getTime() - new Date(prev.timestamp).getTime();
    const gapMinutes = gapMs / 60000;
    if (gapMinutes >= minGapMinutes) {
      result.push(curr);
    }
  }
  return result;
}

function calculateLunchDeduction(
  date: string,
  schedule: ScheduleTiming,
  checkIn: Date,
  checkOut: Date
) {
  if (schedule.lunchPaid || !schedule.lunchStart || !schedule.lunchEnd) {
    return { lunchDeducted: false, deductedMinutes: 0 };
  }

  const lunchStart = buildDateTime(date, schedule.lunchStart);
  const lunchEnd = buildDateTime(date, schedule.lunchEnd);
  const overlap = Math.max(
    0,
    Math.min(checkOut.getTime(), lunchEnd.getTime()) - Math.max(checkIn.getTime(), lunchStart.getTime())
  );

  if (overlap <= 0) {
    return { lunchDeducted: false, deductedMinutes: 0 };
  }

  return {
    lunchDeducted: true,
    deductedMinutes: Math.floor(overlap / 60000),
  };
}

function calculateStatus(
  schedule: ScheduleTiming,
  checkIn: Date,
  checkOut: Date | null,
  date?: string
): AttendanceStatus {
  if (!checkOut) {
    // Nếu đang trong ca (chưa qua endTime + grace) → WORKING, chưa thể kết luận MISSING
    if (date) {
      const shiftEnd = new Date(`${date}T${schedule.endTime}:00+07:00`);
      shiftEnd.setMinutes(shiftEnd.getMinutes() + schedule.checkoutGraceMinutes);
      if (new Date() < shiftEnd) {
        return AttendanceStatus.WORKING;
      }
    }
    return AttendanceStatus.MISSING_CHECKOUT;
  }

  let status = AttendanceStatus.PRESENT;

  const [startH, startM] = schedule.startTime.split(":").map(Number);
  const graceTime = new Date(checkIn);
  graceTime.setHours(startH, startM + schedule.graceMinutes, 0, 0);
  if (checkIn > graceTime) {
    status = AttendanceStatus.LATE;
  }

  const [endH, endM] = schedule.endTime.split(":").map(Number);
  const expectedEnd = new Date(checkOut);
  expectedEnd.setHours(endH, endM - schedule.checkoutGraceMinutes, 0, 0);
  if (checkOut < expectedEnd && status !== AttendanceStatus.LATE) {
    status = AttendanceStatus.EARLY_LEAVE;
  }

  return status;
}

function calculateFromDates(
  date: string,
  schedule: ScheduleTiming,
  checkIn: Date,
  checkOut: Date | null
): CalculatedAttendanceRecord {
  let totalMinutes: number | null = null;
  let lunchDeducted = false;

  if (checkOut) {
    totalMinutes = Math.floor((checkOut.getTime() - checkIn.getTime()) / 60000);
    const lunchInfo = calculateLunchDeduction(date, schedule, checkIn, checkOut);
    totalMinutes -= lunchInfo.deductedMinutes;
    lunchDeducted = lunchInfo.lunchDeducted;
    if (totalMinutes < 0) {
      totalMinutes = 0;
    }
  }

  return {
    date,
    checkIn,
    checkOut,
    totalMinutes,
    lunchDeducted,
    status: calculateStatus(schedule, checkIn, checkOut, date),
  };
}

export class AttendanceRecordCalculator {
  /**
   * Tính toán bản ghi chấm công từ raw logs thiết bị.
   *
   * Logic chống bấm nhầm:
   * 1. Deduplicate: bỏ scan cách scan trước < MIN_GAP_MINUTES (5 phút)
   * 2. Checkout threshold: chỉ tính checkout nếu cách check-in ≥ MIN_CHECKOUT_HOURS (4 giờ)
   */
  static calculateFromLogs(date: string, logs: AttendanceLog[], schedule: ScheduleTiming): CalculatedAttendanceRecord {
    const sorted = [...logs].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    // Bước 1: Loại bỏ các scan bấm nhầm liên tiếp (< 5 phút)
    const deduped = deduplicateLogs(sorted, MIN_GAP_MINUTES);

    const checkIn = new Date(deduped[0].timestamp);

    // Bước 2: Xác định checkout — chỉ hợp lệ khi scan cuối cách checkIn ≥ 4 giờ
    let checkOut: Date | null = null;
    if (deduped.length > 1) {
      const candidateCheckout = new Date(deduped[deduped.length - 1].timestamp);
      const gapMinutes = (candidateCheckout.getTime() - checkIn.getTime()) / 60000;
      if (gapMinutes >= MIN_CHECKOUT_HOURS * 60) {
        checkOut = candidateCheckout;
      }
    }

    return calculateFromDates(date, schedule, checkIn, checkOut);
  }

  /**
   * Tính toán từ giờ nhập tay (manual edit) — không áp dụng dedup/threshold.
   */
  static calculateFromTimes(
    date: string,
    schedule: ScheduleTiming,
    checkInTime: string,
    checkOutTime: string | null
  ): CalculatedAttendanceRecord {
    const checkIn = buildDateTime(date, checkInTime);
    const checkOut = checkOutTime ? buildDateTime(date, checkOutTime) : null;
    return calculateFromDates(date, schedule, checkIn, checkOut);
  }
}
