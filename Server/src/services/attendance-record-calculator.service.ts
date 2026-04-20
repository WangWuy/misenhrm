import { AttendanceLog } from "../models/attendance-log.model";
import { AttendanceStatus } from "../models/attendance-record.model";
const MIN_GAP_MINUTES = 5;       

export interface CalculatedAttendanceRecord {
  date: string;
  checkIn: Date;
  checkOut: Date | null;
  totalMinutes: number | null;
  lunchDeducted: boolean;
  status: AttendanceStatus;
}

function buildDateTime(date: string, time: string): Date {
  const d = new Date(`${date}T${time}:00+07:00`);
  const hours = parseInt(time.split(":")[0], 10);
  if (hours < 6) {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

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

function calculateStatus(
  checkIn: Date,
  checkOut: Date | null,
  date?: string
): AttendanceStatus {
  if (!checkOut) {
    if (date) {
      // Business today cutoff is 06:00 AM
      // If current time is < 06:00, it still belongs to yesterday.
      const now = new Date(new Date().getTime() + 7 * 3600 * 1000);
      now.setHours(now.getHours() - 6);
      const businessToday = now.toISOString().split('T')[0];
      
      if (date === businessToday) {
        return AttendanceStatus.WORKING;
      }
    }
    return AttendanceStatus.MISSING_CHECKOUT;
  }

  return AttendanceStatus.PRESENT;
}

function calculateFromDates(
  date: string,
  checkIn: Date,
  checkOut: Date | null
): CalculatedAttendanceRecord {
  let totalMinutes: number | null = null;

  if (checkOut) {
    totalMinutes = Math.floor((checkOut.getTime() - checkIn.getTime()) / 60000);
    if (totalMinutes < 0) {
      totalMinutes = 0;
    }
  }

  return {
    date,
    checkIn,
    checkOut,
    totalMinutes,
    lunchDeducted: false, // lunch removed
    status: calculateStatus(checkIn, checkOut, date),
  };
}

export class AttendanceRecordCalculator {
  static calculateFromLogs(date: string, logs: AttendanceLog[]): CalculatedAttendanceRecord {
    const sorted = [...logs].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    const deduped = deduplicateLogs(sorted, MIN_GAP_MINUTES);

    const checkIn = new Date(deduped[0].timestamp);

    let checkOut: Date | null = null;
    if (deduped.length > 1) {
      checkOut = new Date(deduped[deduped.length - 1].timestamp);
    }

    return calculateFromDates(date, checkIn, checkOut);
  }

  static calculateFromTimes(
    date: string,
    checkInTime: string,
    checkOutTime: string | null
  ): CalculatedAttendanceRecord {
    const checkIn = buildDateTime(date, checkInTime);
    const checkOut = checkOutTime ? buildDateTime(date, checkOutTime) : null;
    return calculateFromDates(date, checkIn, checkOut);
  }
}
