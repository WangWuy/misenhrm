import { AttendanceStatus } from "../models/attendance-record.model";
import { AttendanceRecordCalculator, ScheduleTiming } from "./attendance-record-calculator.service";

const baseSchedule: ScheduleTiming = {
  startTime: "08:00",
  endTime: "17:00",
  lunchStart: "12:00",
  lunchEnd: "13:00",
  lunchPaid: false,
  graceMinutes: 15,
  checkoutGraceMinutes: 0,
};

function buildLogs(times: string[]) {
  return times.map((time, index) => ({
    id: index + 1,
    timestamp: new Date(`2026-03-29T${time}:00`),
  })) as any[];
}

describe("AttendanceRecordCalculator", () => {
  it("deduplicates accidental scans within 5 minutes and marks missing checkout", () => {
    const result = AttendanceRecordCalculator.calculateFromLogs(
      "2026-03-29",
      buildLogs(["08:00", "08:02", "08:04"]),
      baseSchedule
    );

    expect(result.status).toBe(AttendanceStatus.MISSING_CHECKOUT);
    expect(result.checkIn.getHours()).toBe(8);
    expect(result.checkIn.getMinutes()).toBe(0);
    expect(result.checkOut).toBeNull();
    expect(result.totalMinutes).toBeNull();
  });

  it("uses the last valid scan as checkout when it is at least 4 hours after check-in", () => {
    const result = AttendanceRecordCalculator.calculateFromLogs(
      "2026-03-29",
      buildLogs(["08:00", "08:03", "17:30"]),
      baseSchedule
    );

    expect(result.status).toBe(AttendanceStatus.PRESENT);
    expect(result.checkOut?.getHours()).toBe(17);
    expect(result.checkOut?.getMinutes()).toBe(30);
    expect(result.totalMinutes).toBe(510);
    expect(result.lunchDeducted).toBe(true);
  });

  it("treats a short gap as missing checkout even if there are two scans", () => {
    const result = AttendanceRecordCalculator.calculateFromLogs(
      "2026-03-29",
      buildLogs(["08:00", "10:00"]),
      baseSchedule
    );

    expect(result.status).toBe(AttendanceStatus.MISSING_CHECKOUT);
    expect(result.checkOut).toBeNull();
    expect(result.totalMinutes).toBeNull();
  });

  it("accepts any object matching the schedule timing contract for manual calculations", () => {
    const result = AttendanceRecordCalculator.calculateFromTimes(
      "2026-03-29",
      {
        ...baseSchedule,
        startTime: "09:00",
        endTime: "18:00",
        graceMinutes: 10,
      },
      "09:20",
      "18:00"
    );

    expect(result.status).toBe(AttendanceStatus.LATE);
    expect(result.totalMinutes).toBe(460);
  });
});
