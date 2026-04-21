import ExcelJS, { Cell } from "exceljs";
import { AttendanceService } from "./attendance.service";
import { AttendanceStatus } from "../models/attendance-record.model";

const STATUS_COLORS: Record<number, { text: string; bg: string }> = {
  [AttendanceStatus.PRESENT]: { text: 'FF16A34A', bg: 'FFF0FDF4' },
  [AttendanceStatus.LATE]: { text: 'FFD97706', bg: 'FFFFFBEB' },
  [AttendanceStatus.EARLY_LEAVE]: { text: 'FF2563EB', bg: 'FFEFF6FF' },
  [AttendanceStatus.ABSENT]: { text: 'FFDC2626', bg: 'FFFEF2F2' },
  [AttendanceStatus.MISSING_CHECKOUT]: { text: 'FFCA8A04', bg: 'FFFEFCE8' },
  [AttendanceStatus.DAY_OFF]: { text: 'FF475569', bg: 'FFF8FAFC' },
  [AttendanceStatus.WORKING]: { text: 'FF0369A1', bg: 'FFE0F2FE' },
};

const DOW_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function formatTimeOnly(value: Date | string | null | undefined): string {
  if (!value) return '--:--';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--';
  // Convert to Vietnam timezone (UTC+7) to avoid server timezone dependency
  const vnTime = new Date(date.getTime() + 7 * 3600_000);
  return `${String(vnTime.getUTCHours()).padStart(2, '0')}:${String(vnTime.getUTCMinutes()).padStart(2, '0')}`;
}

function formatMinutes(totalMinutes: number | null): string {
  if (totalMinutes === null) return '--';
  const safe = Math.max(0, totalMinutes);
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes} phút`;
  if (minutes === 0) return `${hours} tiếng`;
  return `${hours} tiếng ${minutes} phút`;
}

export class ExportService {

  /**
   * Generate Excel timesheet for a month
   */
  static async generateTimesheetExcel(month: string): Promise<Buffer> {
    const { daysInMonth, timesheet } = await AttendanceService.getTimesheet({ month });
    // Use Vietnam timezone for "today" comparison
    const vnNow = new Date(new Date().getTime() + 7 * 3600_000);
    const todayDate = vnNow.toISOString().split('T')[0];

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "MisenHR";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Bảng công", {
      views: [{ state: "frozen", xSplit: 4, ySplit: 2 }],
    });

    const [yearStr, monthStr] = month.split("-");
    const year = parseInt(yearStr, 10);
    const mo = parseInt(monthStr, 10);

    // ── Header row 1 (title)
    const titleRow = sheet.addRow([`BẢNG CÔNG THÁNG ${month}`]);
    titleRow.font = { size: 14, bold: true };
    sheet.mergeCells(1, 1, 1, 4 + daysInMonth);

    // ── Header row 2 (column labels)
    const headers = ["STT", "Nhân viên", "Ngày", "Thời gian"];
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(year, mo - 1, d).getDay();
      headers.push(`${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}\n${DOW_LABELS[dow]}`);
    }

    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true, size: 10 };
    headerRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    headerRow.height = 30;
    headerRow.eachCell((cell: Cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E2F3" } };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    // ── Data rows
    timesheet.forEach((entry, idx) => {
      const presentDays = entry.summary.presentDays + entry.summary.lateDays;
      const totalMins = entry.summary.totalHours * 60 + entry.summary.totalMinutes;

      const row: any[] = [
        idx + 1,
        entry.employee.fullName,
        presentDays,
        formatMinutes(totalMins),
      ];

      for (const day of entry.days) {
        const hasData = !!day.checkIn || !!day.checkOut || day.totalMinutes !== null;
        const isDayOff = day.status === AttendanceStatus.DAY_OFF;
        const isFuture = day.status !== null && day.date > todayDate;
        const showNoData = day.status !== null && day.date <= todayDate && !hasData && !isDayOff;

        if (hasData) {
          const inTime = day.checkIn ? formatTimeOnly(day.checkIn) : '??';
          const outTime = day.checkOut ? formatTimeOnly(day.checkOut) : '??';
          row.push(`${inTime} - ${outTime}\n${formatMinutes(day.totalMinutes)}`);
        } else if (isFuture) {
          row.push("-");
        } else if (isDayOff) {
          row.push("Ngày nghỉ");
        } else if (showNoData) {
          row.push("Chưa chấm công");
        } else {
          row.push("");
        }
      }

      const dataRow = sheet.addRow(row);
      dataRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      
      // Auto-adjust height logic - typical 2 lined text needs around 35-40 height
      dataRow.height = 36;
      
      dataRow.eachCell((cell: Cell) => {
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        };
      });

      // Align Employee name to left for better reading
      dataRow.getCell(2).alignment = { horizontal: "left", vertical: "middle", wrapText: true };

      // Color-code status cells
      for (let d = 0; d < daysInMonth; d++) {
        const cell = dataRow.getCell(5 + d);
        const dayData = entry.days[d];
        const status = dayData.status;

        const isFuture = status !== null && dayData.date > todayDate;
        
        if (!isFuture && status !== null && STATUS_COLORS[status]) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: STATUS_COLORS[status].bg } };
          cell.font = { color: { argb: STATUS_COLORS[status].text }, size: 9 };
        } else {
          cell.font = { size: 9 };
        }
      }
    });

    // ── Column widths
    sheet.getColumn(1).width = 5;
    sheet.getColumn(2).width = 25;
    sheet.getColumn(3).width = 8;
    sheet.getColumn(4).width = 12;
    for (let d = 1; d <= daysInMonth; d++) {
      sheet.getColumn(4 + d).width = 15;
    }

    const buffer = await workbook.xlsx.writeBuffer();
    return buffer as any as Buffer;
  }
}
