export interface TimesheetDay {
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  totalMinutes: number | null;
  status: number | null;
}

export interface TimesheetEmployee {
  employee: { id: number; fullName: string; employeeCode: string | null; avatarUrl: string | null };
  days: TimesheetDay[];
  summary: { presentDays: number; lateDays: number; absentDays: number; dayOffDays: number; totalHours: number; totalMinutes: number };
}

export interface TimesheetData {
  month: string;
  daysInMonth: number;
  timesheet: TimesheetEmployee[];
}

export interface DaySummaryEmployee {
  id: number;
  fullName: string;
  employeeCode: string | null;
  avatarUrl: string | null;
  checkIn: string | null;
  checkOut: string | null;
  status: number;
}

export interface DaySummaryData {
  date: string;
  employees: DaySummaryEmployee[];
  summary: { total: number; present: number; late: number; absent: number; missingCheckout: number; earlyLeave: number; dayOff: number };
}

export interface AttendanceFilters {
  name: string;
  statuses: number[];
  role: number | null;
  week: number | null;
  dateView: string | null;
  todayAnomaly: boolean;
  scheduleWeek: number | null;
  scheduleDate: string | null;
}

export interface PersonalAttendanceRecord {
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  totalMinutes: number | null;
  status: number;
}

export interface PersonalAttendanceData {
  month: string;
  employee: {
    id: number;
    fullName: string;
    employeeCode: string | null;
    hireDate?: string | null;
    resignDate?: string | null;
  } | null;
  records: PersonalAttendanceRecord[];
  summary: {
    totalDays: number;
    totalHours: number;
    totalMinutes: number;
    lateDays: number;
    missingCheckoutDays: number;
    dayOffDays: number;
  };
}

export type ManagerViewMode = 'timesheet' | 'schedule';
export type EmployeeViewMode = 'timesheet' | 'schedule';
