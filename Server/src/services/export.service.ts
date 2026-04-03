import ExcelJS, { Cell } from "exceljs";
import { AttendanceService } from "./attendance.service";
import { AttendanceStatus } from "../models/attendance-record.model";

const STATUS_LABELS: Record<number, string> = {
  [AttendanceStatus.PRESENT]: "Có mặt",
  [AttendanceStatus.LATE]: "Đi trễ",
  [AttendanceStatus.EARLY_LEAVE]: "Về sớm",
  [AttendanceStatus.ABSENT]: "Vắng",
  [AttendanceStatus.MISSING_CHECKOUT]: "Thiếu checkout",
  [AttendanceStatus.DAY_OFF]: "Ngày nghỉ",
};

export class ExportService {

  /**
   * Generate Excel timesheet for a month
   */
  static async generateTimesheetExcel(month: string): Promise<Buffer> {
    const { daysInMonth, timesheet } = await AttendanceService.getTimesheet({ month });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "MisenHR";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Bảng công", {
      views: [{ state: "frozen", xSplit: 3, ySplit: 2 }],
    });

    // ── Header row 1 (title)
    const titleRow = sheet.addRow([`BẢNG CÔNG THÁNG ${month}`]);
    titleRow.font = { size: 14, bold: true };
    sheet.mergeCells(1, 1, 1, 3 + daysInMonth + 3);

    // ── Header row 2 (column labels)
    const headers = ["STT", "Họ tên"];
    for (let d = 1; d <= daysInMonth; d++) {
      headers.push(String(d));
    }
    headers.push("Số ngày", "Tổng giờ", "Ghi chú");

    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true, size: 10 };
    headerRow.alignment = { horizontal: "center", vertical: "middle" };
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
      const row: any[] = [
        idx + 1,
        entry.employee.fullName,
      ];

      for (const day of entry.days) {
        if (day.totalMinutes !== null) {
          const h = Math.floor(day.totalMinutes / 60);
          const m = day.totalMinutes % 60;
          row.push(m > 0 ? `${h}:${String(m).padStart(2, "0")}` : `${h}`);
        } else if (day.status === AttendanceStatus.ABSENT || day.status === null) {
          row.push("");
        } else {
          row.push(STATUS_LABELS[day.status] || "");
        }
      }

      row.push(entry.summary.presentDays + entry.summary.lateDays);
      row.push(`${entry.summary.totalHours}h${String(entry.summary.totalMinutes).padStart(2, "0")}`);
      row.push(entry.summary.lateDays > 0 ? `${entry.summary.lateDays} ngày trễ` : "");

      const dataRow = sheet.addRow(row);
      dataRow.alignment = { horizontal: "center", vertical: "middle" };
      dataRow.eachCell((cell: Cell) => {
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        };
      });

      // Color-code status cells
      for (let d = 0; d < daysInMonth; d++) {
        const cell = dataRow.getCell(4 + d);
        const dayData = entry.days[d];
        if (dayData.status === AttendanceStatus.LATE) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } };
        } else if (dayData.status === AttendanceStatus.ABSENT) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4EC" } };
        } else if (dayData.status === AttendanceStatus.MISSING_CHECKOUT) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF9C4" } };
        } else if (dayData.status === AttendanceStatus.DAY_OFF) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
        }
      }
    });

    // ── Column widths
    sheet.getColumn(1).width = 5;
    sheet.getColumn(2).width = 22;
    sheet.getColumn(3).width = 15;
    for (let d = 1; d <= daysInMonth; d++) {
      sheet.getColumn(3 + d).width = 6;
    }
    sheet.getColumn(3 + daysInMonth + 1).width = 10;
    sheet.getColumn(3 + daysInMonth + 2).width = 10;
    sheet.getColumn(3 + daysInMonth + 3).width = 15;

    const buffer = await workbook.xlsx.writeBuffer();
    return buffer as any as Buffer;
  }
}
