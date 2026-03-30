'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import TopBar from '@/components/layout/TopBar';
import { DayDetailModal } from '@/components/attendance/DayDetailModal';
import { ScheduleBoard } from '@/components/attendance/ScheduleBoard';
import { ScheduleDayDraft, ScheduleDayDrawer } from '@/components/attendance/ScheduleDayDrawer';
import {
  ScheduleBoardData,
  ScheduleBoardSelection,
  WorkScheduleOption,
} from '@/components/attendance/schedule-board.types';
import { useAuth } from '@/providers/AuthProvider';
import { attendanceApi, exportApi, shiftAssignmentApi, workScheduleApi } from '@/services/attendance.service';

import { useAttendanceRefresh } from '@/hooks/useSocket';
import { PERMISSIONS, ROLE_LABELS, UserRole } from '@/constants/permissions';
import { EmployeeShiftCalendar } from '@/components/employees/EmployeeShiftCalendar';
import styles from './page.module.scss';

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function useMouseDragScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollLeft = useRef(0);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (!ref.current) return;
    isDragging.current = true;
    ref.current.classList.add(styles.isDragging);
    startX.current = e.pageX - ref.current.offsetLeft;
    scrollLeft.current = ref.current.scrollLeft;
  }, []);

  const onMouseLeave = useCallback(() => {
    isDragging.current = false;
    if (ref.current) ref.current.classList.remove(styles.isDragging);
  }, []);

  const onMouseUp = useCallback(() => {
    isDragging.current = false;
    if (ref.current) ref.current.classList.remove(styles.isDragging);
  }, []);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging.current || !ref.current) return;
    e.preventDefault();
    const x = e.pageX - ref.current.offsetLeft;
    const walk = (x - startX.current) * 1.5;
    ref.current.scrollLeft = scrollLeft.current - walk;
  }, []);

  return { ref, onMouseDown, onMouseLeave, onMouseUp, onMouseMove };
}

interface AccessibleEmployee {
  id: number;
  fullName: string;
  employeeCode: string | null;
  accessType: 'self' | 'assigned';
  canEdit: boolean;
}

interface TimesheetDay {
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  totalMinutes: number | null;
  status: number | null;
}

interface TimesheetEmployee {
  employee: { id: number; fullName: string; employeeCode: string | null };
  days: TimesheetDay[];
  summary: { presentDays: number; lateDays: number; absentDays: number; totalHours: number; totalMinutes: number };
}

interface TimesheetData {
  month: string;
  daysInMonth: number;
  timesheet: TimesheetEmployee[];
}

interface DaySummaryEmployee {
  id: number;
  fullName: string;
  employeeCode: string | null;
  checkIn: string | null;
  checkOut: string | null;
  status: number;
}

interface DaySummaryData {
  date: string;
  employees: DaySummaryEmployee[];
  summary: { total: number; present: number; late: number; absent: number; missingCheckout: number; earlyLeave: number };
}

interface AttendanceFilters {
  name: string;
  statuses: number[];
  role: number | null;
  week: number | null;       // null = all weeks, 1-5 = specific week
  dateView: string | null;   // specific date for day-summary view
  todayAnomaly: boolean;     // quick: show only anomalous employees today
}

interface PersonalAttendanceRecord {
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  totalMinutes: number | null;
  status: number;
}

interface PersonalAttendanceData {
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
  };
}

interface RecentHistoryItem {
  key: 'today' | 'yesterday';
  label: string;
  date: string;
  logs: Array<{ id: number; timestamp: string; deviceName?: string; punchType?: number }>;
  dayData: TimesheetDay;
}

interface PersonalAttendanceDay extends TimesheetDay {
  isEmploymentDay: boolean;
}

type ManagerViewMode = 'timesheet' | 'schedule';

const STATUS_COLORS: Record<number, { text: string; bg: string }> = {
  1: { text: '#16a34a', bg: '#f0fdf4' }, // Có mặt — emerald
  2: { text: '#d97706', bg: '#fffbeb' }, // Đi trễ — amber
  3: { text: '#2563eb', bg: '#eff6ff' }, // Về sớm — blue
  4: { text: '#dc2626', bg: '#fef2f2' }, // Vắng — red
  5: { text: '#ca8a04', bg: '#fefce8' }, // Thiếu checkout — yellow
};

const STATUS_LABELS: Record<number, string> = {
  1: 'Có mặt',
  2: 'Đi trễ',
  3: 'Về sớm',
  4: 'Vắng',
  5: 'Thiếu checkout',
  6: 'Nghỉ phép',
};

const STATUS_CONFIG: Array<{ status: number; label: string; text: string; bg: string }> = [
  { status: 1, label: 'Có mặt',         text: '#16a34a', bg: '#f0fdf4' },
  { status: 2, label: 'Đi trễ',          text: '#d97706', bg: '#fffbeb' },
  { status: 3, label: 'Về sớm',          text: '#2563eb', bg: '#eff6ff' },
  { status: 4, label: 'Vắng',            text: '#dc2626', bg: '#fef2f2' },
  { status: 5, label: 'Thiếu checkout', text: '#ca8a04', bg: '#fefce8' },
];
const ROLE_OPTIONS: UserRole[] = [UserRole.MANAGER, UserRole.EMPLOYEE];

function getWeekRanges(daysInMonth: number): Array<{ label: string; start: number; end: number }> {
  const weeks = [];
  for (let start = 1; start <= daysInMonth; start += 7) {
    const end = Math.min(start + 6, daysInMonth);
    const weekNum = Math.ceil(start / 7);
    weeks.push({ label: `Tuần ${weekNum} (${start}–4{end})`.replace('4{end}', String(end)), start, end });
  }
  return weeks;
}

const defaultFilters: AttendanceFilters = {
  name: '',
  statuses: [],
  role: null,
  week: null,
  dateView: null,
  todayAnomaly: false,
};

function countActiveFilters(f: AttendanceFilters): number {
  return (f.name ? 1 : 0) + (f.statuses.length > 0 ? 1 : 0) + (f.role !== null ? 1 : 0) + (f.week !== null ? 1 : 0) +
         (f.dateView ? 1 : 0) + (f.todayAnomaly ? 1 : 0);
}
/**
 * Trả về nhãn trạng thái thông minh:
 * - Status 5 + hôm nay → "Chưa checkout" (bình thường)
 * - Status 5 + ngày trước → "Thiếu checkout" (cần chú ý)
 */
function getStatusLabel(status: number | null, date: string): string {
  if (!status) return STATUS_LABELS[4] ?? 'Vắng';
  if (status === 5) {
    const isToday = date === getDateOnly(new Date());
    return isToday ? 'Chưa checkout' : 'Thiếu checkout';
  }
  return STATUS_LABELS[status] ?? 'Không rõ';
}

function getCurrentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function getDateOnly(date: Date): string {
  return date.toISOString().split('T')[0];
}

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra';
}

function formatMinutes(totalMinutes: number | null): string {
  if (totalMinutes === null) return '--';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h${String(minutes).padStart(2, '0')}`;
}

function formatTime(iso: string | null): string {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function normalizeDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.split('T')[0];
}

function isEmploymentDay(date: string, hireDate?: string | null, resignDate?: string | null): boolean {
  const start = normalizeDateOnly(hireDate);
  const end = normalizeDateOnly(resignDate);
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

function buildPersonalDays(
  month: string,
  records: PersonalAttendanceRecord[],
  hireDate?: string | null,
  resignDate?: string | null
): PersonalAttendanceDay[] {
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const recordMap = new Map(records.map((record) => [record.date, record]));

  return Array.from({ length: daysInMonth }, (_, index) => {
    const dayNumber = String(index + 1).padStart(2, '0');
    const date = `${year}-${String(monthNumber).padStart(2, '0')}-${dayNumber}`;
    const record = recordMap.get(date);
    const active = isEmploymentDay(date, hireDate, resignDate);

    if (!active) {
      return {
        date,
        checkIn: null,
        checkOut: null,
        totalMinutes: null,
        status: null,
        isEmploymentDay: false,
      };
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

function buildFallbackDayData(
  logs: Array<{ timestamp: string }>,
  existingRecord?: PersonalAttendanceRecord
): TimesheetDay {
  if (existingRecord) {
    return {
      date: existingRecord.date,
      checkIn: existingRecord.checkIn,
      checkOut: existingRecord.checkOut,
      totalMinutes: existingRecord.totalMinutes,
      status: existingRecord.status,
    };
  }

  if (logs.length === 0) {
    return {
      date: '',
      checkIn: null,
      checkOut: null,
      totalMinutes: null,
      status: 4,
    };
  }

  return {
    date: '',
    checkIn: logs[0].timestamp,
    checkOut: logs.length > 1 ? logs[logs.length - 1].timestamp : null,
    totalMinutes: null,
    status: logs.length > 1 ? 1 : 5,
  };
}

function EmployeeAttendanceView({
  month,
  data,
  recentHistory,
  onSelectDay,
}: {
  month: string;
  data: PersonalAttendanceData;
  recentHistory: RecentHistoryItem[];
  onSelectDay: (day: TimesheetDay) => void;
}) {
  const days = useMemo(
    () => buildPersonalDays(month, data.records, data.employee?.hireDate, data.employee?.resignDate),
    [data.employee?.hireDate, data.employee?.resignDate, data.records, month]
  );

  const absents = days.filter((day) => day.status === 4).length;
  const dragScroll = useMouseDragScroll();

  return (
    <>
      <div className={styles.summaryCards}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{data.summary.totalDays}</span>
          <span className={styles.summaryLabel}>Ngày có công</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>
            {data.summary.totalHours}h{String(data.summary.totalMinutes).padStart(2, '0')}
          </span>
          <span className={styles.summaryLabel}>Tổng giờ</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{data.summary.lateDays}</span>
          <span className={styles.summaryLabel}>Ngày đi trễ</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{absents}</span>
          <span className={styles.summaryLabel}>Ngày vắng</span>
        </div>
      </div>

      <div className={styles.sectionBlock}>
        <div className={styles.sectionHeading}>
          <div>
            <h3 className={styles.sectionTitle}>Hôm nay / Hôm qua</h3>
            <p className={styles.sectionSubtitle}>Xem nhanh lịch sử quẹt thẻ gần nhất</p>
          </div>
        </div>
        <div className={styles.recentHistory}>
          {recentHistory.map((item) => (
            <button
              key={item.key}
              type="button"
              className={styles.recentCard}
              onClick={() => onSelectDay(item.dayData)}
            >
              <div className={styles.recentHeader}>
                <span className={styles.recentLabel}>{item.label}</span>
                <span className={styles.recentDay}>
                  {new Date(`${item.date}T00:00:00`).toLocaleDateString('vi-VN')}
                </span>
              </div>
              <div className={styles.recentSummary}>
                <span>Vào: {formatTime(item.dayData.checkIn)}</span>
                <span>Ra: {formatTime(item.dayData.checkOut)}</span>
              </div>
              <div className={styles.recentLogList}>
                {item.logs.length === 0 && <span className={styles.recentEmpty}>Chưa có lượt quét</span>}
                {item.logs.map((log) => (
                  <span key={log.id} className={styles.recentLogItem}>
                    {new Date(log.timestamp).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.gridWrapper}>
        <div className={styles.gridScroll} {...dragScroll}>
          <table className={styles.personalTable}>
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Tổng giờ</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr
                  key={day.date}
                  className={day.isEmploymentDay ? styles.personalRowClickable : styles.personalRowMuted}
                  onClick={() => day.isEmploymentDay && onSelectDay(day)}
                >
                  <td>{new Date(`${day.date}T00:00:00`).toLocaleDateString('vi-VN')}</td>
                  <td>{formatTime(day.checkIn)}</td>
                  <td>{formatTime(day.checkOut)}</td>
                  <td>{formatMinutes(day.totalMinutes)}</td>
                  <td>
                    <span
                      className={`${styles.personalStatus} ${!day.isEmploymentDay ? styles.personalStatusMuted : ''}`}
                    >
                      {day.isEmploymentDay
                        ? getStatusLabel(day.status, day.date)
                        : 'Ngoài thời gian làm việc'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function AttendancePage() {
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();
  const canViewAll = hasPermission(PERMISSIONS.ATTENDANCE.VIEW_ALL);
  const [month, setMonth] = useState(getCurrentMonth());
  const [managerData, setManagerData] = useState<TimesheetData | null>(null);
  const [personalData, setPersonalData] = useState<PersonalAttendanceData | null>(null);
  const [accessibleEmployees, setAccessibleEmployees] = useState<AccessibleEmployee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);
  const [recentHistory, setRecentHistory] = useState<RecentHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{
    employeeId: number;
    employeeName: string;
    date: string;
    dayData: TimesheetDay;
  } | null>(null);
  const openedQueryRef = useRef<string | null>(null);
  const [viewMode, setViewMode] = useState<ManagerViewMode>('timesheet');
  const [shiftEmployeeId, setShiftEmployeeId] = useState<number | null>(null);
  const [shiftEmployeeName, setShiftEmployeeName] = useState('');
  const [filters, setFilters] = useState<AttendanceFilters>(defaultFilters);
  const [daySummaryData, setDaySummaryData] = useState<DaySummaryData | null>(null);
  const [loadingDaySummary, setLoadingDaySummary] = useState(false);
  const [scheduleBoardData, setScheduleBoardData] = useState<ScheduleBoardData | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleOptions, setScheduleOptions] = useState<WorkScheduleOption[]>([]);
  const [scheduleSource, setScheduleSource] = useState<ScheduleBoardSelection | null>(null);
  const [scheduleTargetDates, setScheduleTargetDates] = useState<Set<string>>(new Set());
  const [scheduleCopyMode, setScheduleCopyMode] = useState(false);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleFocusEmployeeId, setScheduleFocusEmployeeId] = useState<number | null>(null);
  const debouncedName = useDebounce(filters.name, 300);

  const selectedEmployee = useMemo(
    () => accessibleEmployees.find((employee) => employee.id === selectedEmployeeId) || null,
    [accessibleEmployees, selectedEmployeeId]
  );
  
  const managerDragScroll = useMouseDragScroll();
  const requestedEmployeeId = Number(searchParams.get('employeeId') || '');
  const requestedDate = searchParams.get('date');
  const selectedEmployeeName = personalData?.employee?.fullName || selectedEmployee?.fullName || 'Nhân viên';
  const isManagerScheduleView = canViewAll && viewMode === 'schedule';
  const activeLoading = isManagerScheduleView ? scheduleLoading : loading;
  const activeFilterCount = isManagerScheduleView
    ? (filters.name ? 1 : 0) + (filters.role !== null ? 1 : 0)
    : countActiveFilters(filters);

  const openDayModal = useCallback((day: TimesheetDay) => {
    if (!selectedEmployeeId) return;
    setSelectedCell({
      employeeId: selectedEmployeeId,
      employeeName: selectedEmployeeName,
      date: day.date,
      dayData: day,
    });
  }, [selectedEmployeeId, selectedEmployeeName]);

  const fetchAccessibleEmployees = useCallback(async () => {
    if (canViewAll) return;

    const response = await attendanceApi.getAccessibleEmployees();
    const employees = response.data.data?.employees || [];
    setAccessibleEmployees(employees);

    setSelectedEmployeeId((current) => {
      if (requestedEmployeeId && employees.some((employee: AccessibleEmployee) => employee.id === requestedEmployeeId)) {
        return requestedEmployeeId;
      }
      if (current && employees.some((employee: AccessibleEmployee) => employee.id === current)) {
        return current;
      }
      return employees[0]?.id ?? null;
    });
  }, [canViewAll, requestedEmployeeId]);

  const fetchAttendance = useCallback(async () => {
    if (canViewAll && viewMode === 'schedule') return;
    if (filters.dateView || filters.todayAnomaly) return; // day-summary mode
    setLoading(true);
    setError(null);

    try {
      if (canViewAll) {
        const response = await attendanceApi.getTimesheet(month, {
          name: debouncedName || undefined,
          status: filters.statuses.length ? filters.statuses : undefined,
          role: filters.role ?? undefined,
        });
        setManagerData(response.data.data);
        setPersonalData(null);
        return;
      }

      if (!selectedEmployeeId) {
        setPersonalData(null);
        return;
      }

      const response = await attendanceApi.getEmployeeAttendance(selectedEmployeeId, month);
      setPersonalData(response.data.data);
      setManagerData(null);
    } catch (fetchError: unknown) {
      setError(formatError(fetchError));
    } finally {
      setLoading(false);
    }
  }, [canViewAll, month, selectedEmployeeId, debouncedName, filters.statuses, filters.role, filters.dateView, filters.todayAnomaly, viewMode]);

  const syncScheduleSelection = useCallback((
    boardData: ScheduleBoardData | null,
    employeeId: number,
    date: string
  ) => {
    if (!boardData) {
      setScheduleSource(null);
      return;
    }

    const employeeRow = boardData.timesheet.find((row) => row.employee.id === employeeId);
    const day = employeeRow?.days.find((item) => item.date === date);
    if (!employeeRow || !day) {
      setScheduleSource(null);
      return;
    }

    setScheduleSource({
      employeeId,
      employeeName: employeeRow.employee.fullName,
      day,
    });
  }, []);

  const fetchScheduleBoard = useCallback(async () => {
    if (!canViewAll) return null;
    setScheduleLoading(true);
    setError(null);

    try {
      const response = await attendanceApi.getScheduleBoard(month, {
        name: debouncedName || undefined,
        role: filters.role ?? undefined,
      });
      const data = response.data.data as ScheduleBoardData;
      setScheduleBoardData(data);
      return data;
    } catch (fetchError: unknown) {
      setError(formatError(fetchError));
      setScheduleBoardData(null);
      return null;
    } finally {
      setScheduleLoading(false);
    }
  }, [canViewAll, debouncedName, filters.role, month]);

  const fetchScheduleOptions = useCallback(async () => {
    if (!canViewAll) return;

    try {
      const response = await workScheduleApi.getAll();
      setScheduleOptions(response.data.data || []);
    } catch {
      setScheduleOptions([]);
    }
  }, [canViewAll]);

  const fetchDaySummary = useCallback(async (date: string) => {
    setLoadingDaySummary(true);
    setDaySummaryData(null);
    try {
      const response = await attendanceApi.getDaySummary(date, { role: filters.role ?? undefined });
      setDaySummaryData(response.data.data);
    } catch {
      setDaySummaryData(null);
    } finally {
      setLoadingDaySummary(false);
    }
  }, [filters.role]);

  const fetchRecentHistory = useCallback(async () => {
    if (canViewAll || !selectedEmployeeId) {
      setRecentHistory([]);
      return;
    }

    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    try {
      const results = await Promise.all([
        { key: 'today' as const, label: 'Hôm nay', date: getDateOnly(today) },
        { key: 'yesterday' as const, label: 'Hôm qua', date: getDateOnly(yesterday) },
      ].map(async (item) => {
        const response = await attendanceApi.getEmployeeLogs(selectedEmployeeId, item.date);
        const logs = response.data.data || [];
        const existingRecord = personalData?.records.find((record) => record.date === item.date);
        const dayData = buildFallbackDayData(logs, existingRecord);
        return {
          ...item,
          logs,
          dayData: { ...dayData, date: item.date },
        };
      }));

      setRecentHistory(results);
    } catch {
      setRecentHistory([]);
    }
  }, [canViewAll, personalData?.records, selectedEmployeeId]);

  useEffect(() => {
    if (requestedDate) {
      const requestedMonth = requestedDate.slice(0, 7);
      if (requestedMonth && requestedMonth !== month) {
        setMonth(requestedMonth);
      }
    }
  }, [month, requestedDate]);

  useEffect(() => {
    if (!canViewAll) {
      void fetchAccessibleEmployees();
    }
  }, [canViewAll, fetchAccessibleEmployees]);

  useEffect(() => {
    if (canViewAll) {
      void fetchScheduleOptions();
    }
  }, [canViewAll, fetchScheduleOptions]);

  useEffect(() => {
    if (canViewAll || !accessibleEmployees.length) return;
    if (
      requestedEmployeeId &&
      accessibleEmployees.some((employee) => employee.id === requestedEmployeeId) &&
      selectedEmployeeId !== requestedEmployeeId
    ) {
      setSelectedEmployeeId(requestedEmployeeId);
    }
  }, [accessibleEmployees, canViewAll, requestedEmployeeId, selectedEmployeeId]);

  useEffect(() => {
    if ((canViewAll && viewMode === 'timesheet') || (!canViewAll && selectedEmployeeId)) {
      void fetchAttendance();
    }
  }, [canViewAll, fetchAttendance, selectedEmployeeId, viewMode]);

  useEffect(() => {
    if (!canViewAll || viewMode !== 'timesheet') return;
    if (filters.dateView) {
      void fetchDaySummary(filters.dateView);
      return;
    }
    if (filters.todayAnomaly) {
      void fetchDaySummary(getDateOnly(new Date()));
    }
  }, [canViewAll, fetchDaySummary, filters.dateView, filters.todayAnomaly, viewMode]);

  useEffect(() => {
    if (!canViewAll || viewMode !== 'schedule') return;
    void fetchScheduleBoard();
  }, [canViewAll, fetchScheduleBoard, viewMode]);

  useEffect(() => {
    void fetchRecentHistory();
  }, [fetchRecentHistory]);

  useEffect(() => {
    if (!requestedDate || !personalData || !selectedEmployeeId) return;

    const openKey = `${selectedEmployeeId}:${requestedDate}`;
    if (openedQueryRef.current === openKey) return;

    const day = buildPersonalDays(
      month,
      personalData.records,
      personalData.employee?.hireDate,
      personalData.employee?.resignDate
    ).find((item) => item.date === requestedDate);

    if (day) {
      openDayModal(day);
      openedQueryRef.current = openKey;
    }
  }, [month, openDayModal, personalData, requestedDate, selectedEmployeeId]);

  useEffect(() => {
    if (!scheduleSource || !scheduleBoardData) return;
    const employeeRow = scheduleBoardData.timesheet.find((row) => row.employee.id === scheduleSource.employeeId);
    const day = employeeRow?.days.find((item) => item.date === scheduleSource.day.date);
    if (!employeeRow || !day) {
      setScheduleSource(null);
      setScheduleTargetDates(new Set());
      setScheduleCopyMode(false);
    }
  }, [scheduleBoardData, scheduleSource]);

  useAttendanceRefresh(() => {
    if (canViewAll) {
      void fetchAttendance();
      void fetchScheduleBoard();
      return;
    }
    void fetchAttendance();
  }, canViewAll || !!selectedEmployeeId);

  const handleSync = async () => {
    if (!canViewAll) return;
    setSyncing(true);
    try {
      await attendanceApi.syncAll();
      await fetchAttendance();
    } catch (syncError: unknown) {
      setError(formatError(syncError));
    } finally {
      setSyncing(false);
    }
  };

  const handleExport = async () => {
    if (!canViewAll) return;

    try {
      const response = await exportApi.downloadTimesheet(month);
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bang-cong-${month}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (exportError: unknown) {
      setError(formatError(exportError));
    }
  };

  const openScheduleSource = useCallback((selection: ScheduleBoardSelection) => {
    setScheduleSource(selection);
    setScheduleTargetDates(new Set());
    setScheduleCopyMode(false);
    setScheduleFocusEmployeeId(selection.employeeId);
  }, []);

  const handleToggleScheduleTarget = useCallback((selection: ScheduleBoardSelection) => {
    if (!scheduleSource || scheduleSource.employeeId !== selection.employeeId) {
      openScheduleSource(selection);
      return;
    }

    setScheduleTargetDates((current) => {
      const next = new Set(current);
      if (next.has(selection.day.date)) {
        next.delete(selection.day.date);
      } else {
        next.add(selection.day.date);
      }
      return next;
    });
  }, [openScheduleSource, scheduleSource]);

  const handleScheduleSave = useCallback(async (draft: ScheduleDayDraft, dates: string[]) => {
    if (!scheduleSource) return;

    setScheduleSaving(true);
    setError(null);
    try {
      await shiftAssignmentApi.batch(scheduleSource.employeeId, {
        mode: 'apply',
        dates,
        workScheduleId: draft.workScheduleId,
        overrideStartTime: draft.overrideStartTime,
        overrideEndTime: draft.overrideEndTime,
      });

      const [nextBoard] = await Promise.all([
        fetchScheduleBoard(),
        fetchAttendance(),
      ]);
      syncScheduleSelection(nextBoard, scheduleSource.employeeId, scheduleSource.day.date);
      setScheduleTargetDates(new Set());
      setScheduleCopyMode(false);
    } catch (saveError: unknown) {
      setError(formatError(saveError));
    } finally {
      setScheduleSaving(false);
    }
  }, [fetchAttendance, fetchScheduleBoard, scheduleSource, syncScheduleSelection]);

  const handleScheduleReset = useCallback(async () => {
    if (!scheduleSource) return;

    const dates = [scheduleSource.day.date, ...Array.from(scheduleTargetDates)];
    setScheduleSaving(true);
    setError(null);
    try {
      await shiftAssignmentApi.batch(scheduleSource.employeeId, {
        mode: 'reset',
        dates,
      });

      const [nextBoard] = await Promise.all([
        fetchScheduleBoard(),
        fetchAttendance(),
      ]);
      syncScheduleSelection(nextBoard, scheduleSource.employeeId, scheduleSource.day.date);
      setScheduleTargetDates(new Set());
      setScheduleCopyMode(false);
    } catch (saveError: unknown) {
      setError(formatError(saveError));
    } finally {
      setScheduleSaving(false);
    }
  }, [fetchAttendance, fetchScheduleBoard, scheduleSource, scheduleTargetDates, syncScheduleSelection]);

  return (
    <>
      <TopBar
        title={canViewAll ? 'Chấm công' : 'Chấm công được phân quyền'}
        subtitle={canViewAll ? `${viewMode === 'schedule' ? 'Lịch làm' : 'Bảng công'} · ${month}` : selectedEmployeeName}
        actions={
          canViewAll ? (
            <div className={styles.actions}>
              <button className={styles.btnSync} onClick={handleSync} disabled={syncing}>
                {syncing ? '⏳ Đang đồng bộ...' : '🔄 Đồng bộ'}
              </button>
              {viewMode === 'timesheet' && (
                <button className={styles.btnExport} onClick={handleExport}>
                  📥 Xuất Excel
                </button>
              )}
            </div>
          ) : undefined
        }
      />
      <div className={styles.page}>
        {canViewAll && (
          <div className={styles.viewModeTabs}>
            <button
              type="button"
              className={`${styles.viewModeTab} ${viewMode === 'timesheet' ? styles.viewModeTabActive : ''}`}
              onClick={() => setViewMode('timesheet')}
            >
              Bảng công
            </button>
            <button
              type="button"
              className={`${styles.viewModeTab} ${viewMode === 'schedule' ? styles.viewModeTabActive : ''}`}
              onClick={() => setViewMode('schedule')}
            >
              Lịch làm
            </button>
          </div>
        )}

        <div className={styles.filters}>
          <input
            type="month"
            value={month}
            onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()}
            onChange={(event) => {
              setMonth(event.target.value);
              setFilters(defaultFilters);
              setDaySummaryData(null);
              setScheduleSource(null);
              setScheduleTargetDates(new Set());
              setScheduleCopyMode(false);
            }}
            className={styles.monthPicker}
          />

          {/* Name search */}
          <input
            type="search"
            placeholder="🔍 Tìm tên nhân viên..."
            value={filters.name}
            onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
            className={styles.filterSearch}
          />

          {canViewAll && (
            <select
              className={styles.filterRole}
              value={filters.role ?? ''}
              onChange={(e) => {
                const nextRole = e.target.value ? Number(e.target.value) : null;
                setFilters((f) => ({ ...f, role: nextRole }));
              }}
            >
              <option value="">Tất cả vai trò</option>
              {ROLE_OPTIONS.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          )}

          {/* Status chips */}
          {canViewAll && viewMode === 'timesheet' && (
            <div className={styles.filterChips}>
              {STATUS_CONFIG.map((cfg) => {
                const active = filters.statuses.includes(cfg.status);
                return (
                  <button
                    key={cfg.status}
                    type="button"
                    className={`${styles.filterChip} ${active ? styles.filterChipActive : ''}`}
                    style={active ? { background: cfg.bg, color: cfg.text, borderColor: cfg.text } : {}}
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        statuses: active
                          ? f.statuses.filter((s) => s !== cfg.status)
                          : [...f.statuses, cfg.status],
                      }))
                    }
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Week dropdown */}
          {canViewAll && viewMode === 'timesheet' && managerData && (
            <select
              className={styles.filterWeek}
              value={filters.week ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, week: e.target.value ? Number(e.target.value) : null }))}
            >
              <option value="">Tất cả tuần</option>
              {getWeekRanges(managerData.daysInMonth).map((w, i) => (
                <option key={i} value={i + 1}>{w.label}</option>
              ))}
            </select>
          )}

          {/* Day picker */}
          {canViewAll && viewMode === 'timesheet' && (
            <input
              type="date"
              className={styles.filterDatePicker}
              value={filters.dateView ?? ''}
              onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()}
              min={`${month}-01`}
              max={`${month}-31`}
              onChange={(e) => {
                const d = e.target.value;
                setFilters((f) => ({ ...f, dateView: d || null, todayAnomaly: false }));
                if (!d) setDaySummaryData(null);
              }}
            />
          )}

          {/* Today anomaly quick toggle */}
          {canViewAll && viewMode === 'timesheet' && (
            <button
              type="button"
              className={`${styles.filterQuickBtn} ${filters.todayAnomaly ? styles.filterQuickBtnActive : ''}`}
              onClick={() => {
                const next = !filters.todayAnomaly;
                setFilters((f) => ({ ...f, todayAnomaly: next, dateView: null }));
                if (!next) setDaySummaryData(null);
              }}
            >
              ⚠️ Bất thường hôm nay
            </button>
          )}

          {/* Active filter badge + reset */}
          {activeFilterCount > 0 && (
            <button
              type="button"
              className={styles.filterReset}
              onClick={() => {
                setFilters(defaultFilters);
                setDaySummaryData(null);
              }}
            >
              ✕ Xóa {activeFilterCount} bộ lọc
            </button>
          )}
        </div>

        {!canViewAll && (
          <div className={styles.sectionBlock}>
            <div className={styles.sectionHeading}>
              <div>
                <h3 className={styles.sectionTitle}>Danh sách được cấp</h3>
                <p className={styles.sectionSubtitle}>Chọn nhân viên để xem lịch sử ra/vào và bảng công</p>
              </div>
              <button
                type="button"
                className={styles.btnViewShift}
                onClick={() => {
                  if (!selectedEmployeeId) return;
                  setShiftEmployeeId(selectedEmployeeId);
                  setShiftEmployeeName(selectedEmployeeName);
                }}
                disabled={!selectedEmployeeId}
              >
                📅 Xem lịch làm
              </button>
            </div>
            <div className={styles.employeeTabs}>
              {accessibleEmployees
                .filter((emp) => !filters.name || emp.fullName.toLowerCase().includes(filters.name.toLowerCase()))
                .map((employee) => (
                  <button
                    key={employee.id}
                    type="button"
                    className={`${styles.employeeTab} ${selectedEmployeeId === employee.id ? styles.employeeTabActive : ''}`}
                    onClick={() => setSelectedEmployeeId(employee.id)}
                  >
                    <span>{employee.fullName}</span>
                    <span className={styles.employeeTabMeta}>
                      {employee.accessType === 'self' ? 'Của tôi' : 'Được cấp'}
                      {employee.employeeCode ? ` · ${employee.employeeCode}` : ''}
                    </span>
                  </button>
                ))}
              {accessibleEmployees.length === 0 && (
                <div className={styles.selectorEmpty}>Chưa có employee nào được phân quyền attendance.</div>
              )}
            </div>
          </div>
        )}

        {activeLoading && (
          <div className={styles.loading}>
            <div className={styles.spinner} />
            <span>Đang tải...</span>
          </div>
        )}

        {error && <div className={styles.error}>⚠️ {error}</div>}

        {/* Day-summary view: shown when dateView or todayAnomaly is active */}
        {canViewAll && viewMode === 'timesheet' && (filters.dateView || filters.todayAnomaly) && (
          <div className={styles.sectionBlock}>
            <div className={styles.sectionHeading}>
              <div>
                <h3 className={styles.sectionTitle}>
                  {filters.todayAnomaly ? '⚠️ Nhân viên bất thường hôm nay' : `📅 Ngày ${filters.dateView}`}
                </h3>
                {daySummaryData && (
                  <p className={styles.sectionSubtitle}>
                    {daySummaryData.summary.total} NV — ✅ {daySummaryData.summary.present} có mặt · ⏰ {daySummaryData.summary.late} trễ · ❌ {daySummaryData.summary.absent} vắng · ⚠️ {daySummaryData.summary.missingCheckout} thiếu checkout
                  </p>
                )}
              </div>
            </div>
            {loadingDaySummary && <div className={styles.loading}><div className={styles.spinner} /><span>Đang tải...</span></div>}
            {daySummaryData && (
              <div className={styles.dayViewGrid}>
                {daySummaryData.employees
                  .filter((emp) => {
                    if (filters.todayAnomaly && emp.status === 1) return false; // hide PRESENT
                    if (filters.name && !emp.fullName.toLowerCase().includes(filters.name.toLowerCase())) return false;
                    return true;
                  })
                  .map((emp) => {
                    const cfg = STATUS_CONFIG.find((c) => c.status === emp.status);
                    return (
                      <div key={emp.id} className={styles.dayViewRow} style={{ borderLeftColor: cfg?.text ?? '#ccc' }}>
                        <div className={styles.dayViewName}>
                          <span className={styles.empName}>{emp.fullName}</span>
                          {emp.employeeCode && <span className={styles.empCode}>{emp.employeeCode}</span>}
                        </div>
                        <div className={styles.dayViewTimes}>
                          <span>{formatTime(emp.checkIn)} – {formatTime(emp.checkOut)}</span>
                        </div>
                        <span className={styles.dayViewStatus} style={{ color: cfg?.text, background: cfg?.bg }}>
                          {cfg?.label ?? 'Không rõ'}
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {!activeLoading && canViewAll && viewMode === 'timesheet' && managerData && !filters.dateView && !filters.todayAnomaly && (
          <div className={styles.gridWrapper}>
            <div className={styles.gridScroll} {...managerDragScroll}>
              <table className={styles.grid}>
                <thead>
                  <tr>
                    <th className={styles.stickyCol}>Nhân viên</th>
                    {Array.from({ length: managerData.daysInMonth }, (_, index) => {
                      const dayNum = index + 1;
                      const weekRanges = getWeekRanges(managerData.daysInMonth);
                      const weekRange = filters.week ? weekRanges[filters.week - 1] : null;
                      if (weekRange && (dayNum < weekRange.start || dayNum > weekRange.end)) return null;
                      return <th key={index} className={styles.dayCol}>{dayNum}</th>;
                    })}
                    <th className={styles.summaryCol}>Ngày</th>
                    <th className={styles.summaryCol}>Giờ</th>
                  </tr>
                </thead>
                <tbody>
                  {managerData.timesheet.map((row) => (
                    <tr key={row.employee.id}>
                      <td className={styles.stickyCol}>
                        <div className={styles.empCell}>
                          <span className={styles.empName}>{row.employee.fullName}</span>
                          {row.employee.employeeCode && (
                            <span className={styles.empCode}>{row.employee.employeeCode}</span>
                          )}
                          <button
                            id={`btn-shifts-${row.employee.id}`}
                            className={styles.btnShiftLink}
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewMode('schedule');
                              setScheduleFocusEmployeeId(row.employee.id);
                              setScheduleSource(null);
                              setScheduleTargetDates(new Set());
                              setScheduleCopyMode(false);
                            }}
                            title="Xem / xếp ca"
                          >
                            📅
                          </button>
                        </div>
                      </td>
                      {row.days.map((day) => {
                        const dayNum = Number(day.date.split('-')[2]);
                        const weekRanges = getWeekRanges(managerData.daysInMonth);
                        const weekRange = filters.week ? weekRanges[filters.week - 1] : null;
                        if (weekRange && (dayNum < weekRange.start || dayNum > weekRange.end)) return null;
                        const colors = day.status ? STATUS_COLORS[day.status] : null;
                        return (
                          <td
                            key={day.date}
                            className={`${styles.dayCell} ${day.checkIn || day.status ? styles.dayCellClickable : ''}`}
                            style={{
                              background: colors?.bg ?? '',
                              color: colors?.text ?? '',
                            }}
                            onClick={() => {
                              if (!day.checkIn && !day.status) return;
                              setSelectedCell({
                                employeeId: row.employee.id,
                                employeeName: row.employee.fullName,
                                date: day.date,
                                dayData: day,
                              });
                            }}
                          >
                            {day.checkIn ? (
                              <div className={styles.dayCellContent}>
                                <span className={styles.dayCellTime}>
                                  {formatTime(day.checkIn)}–{day.checkOut ? formatTime(day.checkOut) : '??'}
                                </span>
                                <span className={styles.dayCellHours}>
                                  {day.totalMinutes !== null
                                    ? `${Math.floor(day.totalMinutes / 60)}h${String(day.totalMinutes % 60).padStart(2, '0')}`
                                    : '--'}
                                </span>
                              </div>
                            ) : null}
                          </td>
                        );
                      })}
                      <td className={styles.summaryCell}>{row.summary.presentDays + row.summary.lateDays}</td>
                      <td className={styles.summaryCell}>
                        {row.summary.totalHours}h{String(row.summary.totalMinutes).padStart(2, '0')}
                      </td>
                    </tr>
                  ))}
                  {managerData.timesheet.length === 0 && (
                    <tr>
                      <td colSpan={managerData.daysInMonth + 3} className={styles.empty}>
                        Chưa có dữ liệu chấm công tháng này
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!activeLoading && canViewAll && viewMode === 'schedule' && scheduleBoardData && (
          <>
            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeading}>
                <div>
                  <h3 className={styles.sectionTitle}>Lịch làm theo tháng</h3>
                  <p className={styles.sectionSubtitle}>
                    Click một ô để chỉnh giờ trong ngày. Bật chọn ngày đích trong drawer để copy nhanh sang các ngày khác cùng nhân viên.
                  </p>
                </div>
              </div>
              <ScheduleBoard
                copyMode={scheduleCopyMode}
                data={scheduleBoardData}
                focusEmployeeId={scheduleFocusEmployeeId}
                onSelectSource={openScheduleSource}
                onToggleTarget={handleToggleScheduleTarget}
                scrollHandlers={managerDragScroll}
                selectedSource={scheduleSource}
                targetDates={scheduleTargetDates}
              />
            </div>

            <ScheduleDayDrawer
              key={scheduleSource ? `${scheduleSource.employeeId}-${scheduleSource.day.date}` : 'schedule-day-drawer'}
              copyMode={scheduleCopyMode}
              onApplyToTargets={(draft) => {
                if (!scheduleSource) return;
                void handleScheduleSave(draft, [scheduleSource.day.date, ...Array.from(scheduleTargetDates)]);
              }}
              onClose={() => {
                setScheduleSource(null);
                setScheduleTargetDates(new Set());
                setScheduleCopyMode(false);
              }}
              onResetToDefault={() => {
                void handleScheduleReset();
              }}
              onSaveDay={(draft) => {
                if (!scheduleSource) return;
                void handleScheduleSave(draft, [scheduleSource.day.date]);
              }}
              onToggleCopyMode={() => {
                setScheduleCopyMode((current) => !current);
                setScheduleTargetDates(new Set());
              }}
              open={!!scheduleSource}
              saving={scheduleSaving}
              schedules={scheduleOptions}
              selection={scheduleSource}
              targetCount={scheduleTargetDates.size}
            />
          </>
        )}

        {!activeLoading && !canViewAll && personalData && (
          <EmployeeAttendanceView
            month={month}
            data={personalData}
            recentHistory={recentHistory}
            onSelectDay={openDayModal}
          />
        )}
      </div>

      <DayDetailModal
        key={selectedCell ? `${selectedCell.employeeId}-${selectedCell.date}` : 'attendance-day-detail'}
        isOpen={!!selectedCell}
        employeeId={selectedCell?.employeeId ?? null}
        employeeName={selectedCell?.employeeName ?? ''}
        date={selectedCell?.date ?? ''}
        dayData={selectedCell?.dayData ?? null}
        canEdit={canViewAll || !!selectedEmployee?.canEdit}
        onSaved={fetchAttendance}
        onClose={() => setSelectedCell(null)}
      />

      {/* Shift calendar quick-view modal */}
      {!canViewAll && shiftEmployeeId && (
        <div className={styles.shiftOverlay} onClick={() => setShiftEmployeeId(null)}>
          <div className={styles.shiftPanel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.shiftPanelHeader}>
              <div>
                <h3 className={styles.shiftPanelTitle}>
                  {canViewAll ? '📅 Xếp ca' : '📅 Lịch làm'} — {shiftEmployeeName}
                </h3>
              </div>
              <button id="btn-close-shift-panel" className={styles.shiftCloseBtn} onClick={() => setShiftEmployeeId(null)}>✕</button>
            </div>
            <div className={styles.shiftPanelBody}>
              <EmployeeShiftCalendar employeeId={shiftEmployeeId} canManage={canViewAll} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
