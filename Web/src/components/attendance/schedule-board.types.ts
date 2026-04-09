export interface WorkScheduleOption {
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
}

export interface ScheduleBoardDay {
  date: string;
  isEmploymentDay: boolean;
  assignmentType: 'work' | 'off';
  isDayOff: boolean;
  workScheduleId: number | null;
  workScheduleName: string | null;
  effectiveStartTime: string | null;
  effectiveEndTime: string | null;
  effectiveLunchStart: string | null;
  effectiveLunchEnd: string | null;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
  overrideLunchStart: string | null;
  overrideLunchEnd: string | null;
  source: 'default' | 'assigned' | 'override' | 'inactive' | 'off';
}

export interface ScheduleBoardEmployee {
  employee: {
    id: number;
    fullName: string;
    employeeCode: string | null;
    avatarUrl: string | null;
  };
  days: ScheduleBoardDay[];
}

export interface ScheduleBoardData {
  month: string;
  daysInMonth: number;
  timesheet: ScheduleBoardEmployee[];
}

export interface ScheduleBoardSelection {
  employeeId: number;
  employeeName: string;
  day: ScheduleBoardDay;
}
