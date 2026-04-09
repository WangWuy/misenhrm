import { API_BASE_URL } from '@/config';
import type {
  AttendanceFilters,
  PersonalAttendanceData,
  PersonalAttendanceRecord,
  TimesheetData,
  TimesheetDay,
} from './attendance.types';

export const STATUS_COLORS: Record<number, { text: string; bg: string }> = {
  1: { text: '#16a34a', bg: '#f0fdf4' },
  2: { text: '#d97706', bg: '#fffbeb' },
  3: { text: '#2563eb', bg: '#eff6ff' },
  4: { text: '#dc2626', bg: '#fef2f2' },
  5: { text: '#ca8a04', bg: '#fefce8' },
  6: { text: '#475569', bg: '#f8fafc' },
  7: { text: '#0369a1', bg: '#e0f2fe' },
};

export const STATUS_CONFIG: Array<{ status: number; label: string; text: string; bg: string }> = [
  { status: 1, label: 'Có mặt',        text: '#16a34a', bg: '#f0fdf4' },
  { status: 2, label: 'Đi trễ',         text: '#d97706', bg: '#fffbeb' },
  { status: 3, label: 'Về sớm',         text: '#2563eb', bg: '#eff6ff' },
  { status: 4, label: 'Vắng',           text: '#dc2626', bg: '#fef2f2' },
  { status: 5, label: 'Thiếu checkout', text: '#ca8a04', bg: '#fefce8' },
  { status: 6, label: 'Ngày nghỉ',     text: '#475569', bg: '#f8fafc' },
  { status: 7, label: 'Đang làm việc', text: '#0369a1', bg: '#e0f2fe' },
];

export const defaultFilters: AttendanceFilters = {
  name: '',
  statuses: [],
  role: null,
  week: null,
  dateView: null,
  todayAnomaly: false,
  scheduleWeek: null,
  scheduleDate: null,
};

export const DOW_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function getAvatarSrc(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('http')) return avatarUrl;
  return `${API_BASE_URL}${avatarUrl}`;
}

export function getCurrentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

export function getDateOnly(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function formatError(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra';
}

export function formatMinutes(totalMinutes: number | null): string {
  if (totalMinutes === null) return '--';
  const safe = Math.max(0, totalMinutes);
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes} phút`;
  if (minutes === 0) return `${hours} tiếng`;
  return `${hours} tiếng ${minutes} phút`;
}

export function formatTime(iso: string | null): string {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function formatMonthLabel(month: string): string {
  const [year, monthPart] = month.split('-');
  if (!year || !monthPart) return month;
  return `${monthPart}/${year}`;
}

export function normalizeDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.split('T')[0];
}

export function isWithinEmployment(date: string, hireDate?: string | null, resignDate?: string | null): boolean {
  const start = normalizeDateOnly(hireDate);
  const end = normalizeDateOnly(resignDate);
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

export function countActiveFilters(f: AttendanceFilters): number {
  return (
    (f.name ? 1 : 0) +
    (f.statuses.length > 0 ? 1 : 0) +
    (f.role !== null ? 1 : 0) +
    (f.week !== null ? 1 : 0) +
    (f.dateView ? 1 : 0) +
    (f.todayAnomaly ? 1 : 0)
  );
}

export function getWeekRanges(daysInMonth: number): Array<{ label: string; start: number; end: number }> {
  const weeks = [];
  for (let start = 1; start <= daysInMonth; start += 7) {
    const end = Math.min(start + 6, daysInMonth);
    const weekNum = Math.ceil(start / 7);
    weeks.push({ label: `Tuần ${weekNum} (${start}–${end})`, start, end });
  }
  return weeks;
}

export function buildPersonalTimesheetData(month: string, data: PersonalAttendanceData): TimesheetData {
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const recordMap = new Map(data.records.map((r) => [r.date, r]));

  const days: TimesheetDay[] = Array.from({ length: daysInMonth }, (_, i) => {
    const dayNum = String(i + 1).padStart(2, '0');
    const date = `${year}-${String(monthNumber).padStart(2, '0')}-${dayNum}`;
    if (!isWithinEmployment(date, data.employee?.hireDate, data.employee?.resignDate)) {
      return { date, checkIn: null, checkOut: null, totalMinutes: null, status: null };
    }
    const rec = recordMap.get(date);
    return {
      date,
      checkIn: rec?.checkIn ?? null,
      checkOut: rec?.checkOut ?? null,
      totalMinutes: rec?.totalMinutes ?? null,
      status: rec?.status ?? 4,
    };
  });

  return {
    month,
    daysInMonth,
    timesheet: [{
      employee: {
        id: data.employee?.id ?? 0,
        fullName: data.employee?.fullName ?? '',
        employeeCode: data.employee?.employeeCode ?? null,
        avatarUrl: null,
      },
      days,
      summary: {
        presentDays: data.summary.totalDays,
        lateDays: data.summary.lateDays,
        absentDays: 0,
        dayOffDays: data.summary.dayOffDays,
        totalHours: data.summary.totalHours,
        totalMinutes: data.summary.totalMinutes,
      },
    }],
  };
}

export function buildPersonalDays(
  month: string,
  records: PersonalAttendanceRecord[],
  hireDate?: string | null,
  resignDate?: string | null
): Array<TimesheetDay & { isEmploymentDay: boolean }> {
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const recordMap = new Map(records.map((record) => [record.date, record]));

  return Array.from({ length: daysInMonth }, (_, index) => {
    const dayNumber = String(index + 1).padStart(2, '0');
    const date = `${year}-${String(monthNumber).padStart(2, '0')}-${dayNumber}`;
    const record = recordMap.get(date);
    const active = isWithinEmployment(date, hireDate, resignDate);

    if (!active) {
      return { date, checkIn: null, checkOut: null, totalMinutes: null, status: null, isEmploymentDay: false };
    }
    return {
      date,
      checkIn: record?.checkIn ?? null,
      checkOut: record?.checkOut ?? null,
      totalMinutes: record?.totalMinutes ?? null,
      status: record?.status ?? 4,
      isEmploymentDay: true,
    };
  });
}
