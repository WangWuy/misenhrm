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
import { API_BASE_URL } from '@/config';

import { useAttendanceRefresh } from '@/hooks/useSocket';
import { PERMISSIONS, ROLE_LABELS, UserRole } from '@/constants/permissions';
import styles from './page.module.scss';

function getAvatarSrc(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('http')) return avatarUrl;
  return `${API_BASE_URL}${avatarUrl}`;
}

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

interface TimesheetDay {
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  totalMinutes: number | null;
  status: number | null;
}

interface TimesheetEmployee {
  employee: { id: number; fullName: string; employeeCode: string | null; avatarUrl: string | null };
  days: TimesheetDay[];
  summary: { presentDays: number; lateDays: number; absentDays: number; dayOffDays: number; totalHours: number; totalMinutes: number };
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
  avatarUrl: string | null;
  checkIn: string | null;
  checkOut: string | null;
  status: number;
}

interface DaySummaryData {
  date: string;
  employees: DaySummaryEmployee[];
  summary: { total: number; present: number; late: number; absent: number; missingCheckout: number; earlyLeave: number; dayOff: number };
}

interface AttendanceFilters {
  name: string;
  statuses: number[];
  role: number | null;
  week: number | null;       // null = all weeks, 1-5 = specific week
  dateView: string | null;   // specific date for day-summary view
  todayAnomaly: boolean;     // quick: show only anomalous employees today
  scheduleWeek: number | null;
  scheduleDate: string | null;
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
    dayOffDays: number;
  };
}

type ManagerViewMode = 'timesheet' | 'schedule';
type EmployeeViewMode = 'timesheet' | 'schedule';

const STATUS_COLORS: Record<number, { text: string; bg: string }> = {
  1: { text: '#16a34a', bg: '#f0fdf4' }, // Có mặt — emerald
  2: { text: '#d97706', bg: '#fffbeb' }, // Đi trễ — amber
  3: { text: '#2563eb', bg: '#eff6ff' }, // Về sớm — blue
  4: { text: '#dc2626', bg: '#fef2f2' }, // Vắng — red
  5: { text: '#ca8a04', bg: '#fefce8' }, // Thiếu checkout — yellow
  6: { text: '#475569', bg: '#f8fafc' }, // Ngày nghỉ — slate
};

const STATUS_CONFIG: Array<{ status: number; label: string; text: string; bg: string }> = [
  { status: 1, label: 'Có mặt',         text: '#16a34a', bg: '#f0fdf4' },
  { status: 2, label: 'Đi trễ',          text: '#d97706', bg: '#fffbeb' },
  { status: 3, label: 'Về sớm',          text: '#2563eb', bg: '#eff6ff' },
  { status: 4, label: 'Vắng',            text: '#dc2626', bg: '#fef2f2' },
  { status: 5, label: 'Thiếu checkout', text: '#ca8a04', bg: '#fefce8' },
  { status: 6, label: 'Ngày nghỉ',      text: '#475569', bg: '#f8fafc' },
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
  scheduleWeek: null,
  scheduleDate: null,
};

function countActiveFilters(f: AttendanceFilters): number {
  return (f.name ? 1 : 0) + (f.statuses.length > 0 ? 1 : 0) + (f.role !== null ? 1 : 0) + (f.week !== null ? 1 : 0) +
         (f.dateView ? 1 : 0) + (f.todayAnomaly ? 1 : 0);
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
  const safe = Math.max(0, totalMinutes);
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes} phút`;
  if (minutes === 0) return `${hours} tiếng`;
  return `${hours} tiếng ${minutes} phút`;
}

function formatTime(iso: string | null): string {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function formatMonthLabel(month: string): string {
  const [year, monthPart] = month.split('-');
  if (!year || !monthPart) return month;
  return `${monthPart}/${year}`;
}

function normalizeDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.split('T')[0];
}

function isWithinEmployment(date: string, hireDate?: string | null, resignDate?: string | null): boolean {
  const start = normalizeDateOnly(hireDate);
  const end = normalizeDateOnly(resignDate);
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

function buildPersonalTimesheetData(
  month: string,
  data: PersonalAttendanceData
): TimesheetData {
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

// Used only to find a specific date for the requestedDate modal trigger
function buildPersonalDays(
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

export default function AttendancePage() {
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.ATTENDANCE.MANAGE);
  const canExport = hasPermission(PERMISSIONS.ATTENDANCE.EXPORT);
  const canViewAll = hasPermission(PERMISSIONS.ATTENDANCE.VIEW_ALL);
  const [month, setMonth] = useState(getCurrentMonth());
  const [managerData, setManagerData] = useState<TimesheetData | null>(null);
  const [personalData, setPersonalData] = useState<PersonalAttendanceData | null>(null);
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
  const [employeeViewMode, setEmployeeViewMode] = useState<EmployeeViewMode>('timesheet');
  const [filters, setFilters] = useState<AttendanceFilters>(defaultFilters);
  const [daySummaryData, setDaySummaryData] = useState<DaySummaryData | null>(null);
  const [loadingDaySummary, setLoadingDaySummary] = useState(false);
  const [scheduleBoardData, setScheduleBoardData] = useState<ScheduleBoardData | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [employeeScheduleData, setEmployeeScheduleData] = useState<ScheduleBoardData | null>(null);
  const [employeeScheduleLoading, setEmployeeScheduleLoading] = useState(false);
  const [scheduleOptions, setScheduleOptions] = useState<WorkScheduleOption[]>([]);
  const [scheduleSource, setScheduleSource] = useState<ScheduleBoardSelection | null>(null);
  const [scheduleTargetDates, setScheduleTargetDates] = useState<Set<string>>(new Set());
  const [scheduleCopyMode, setScheduleCopyMode] = useState(false);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleFocusEmployeeId, setScheduleFocusEmployeeId] = useState<number | null>(null);
  const [quickNavState, setQuickNavState] = useState({ atStart: true, atEnd: true });
  const debouncedName = useDebounce(filters.name, 300);

  const managerDragScroll = useMouseDragScroll();
  const requestedDate = searchParams.get('date');
  const selectedEmployeeName = personalData?.employee?.fullName || 'Nhân viên';
  const isScheduleView = viewMode === 'schedule';
  const activeLoading = isScheduleView ? scheduleLoading : loading;
  const activeFilterCount = isScheduleView
    ? (filters.name ? 1 : 0) + (filters.role !== null ? 1 : 0) + (filters.scheduleWeek !== null ? 1 : 0) + (filters.scheduleDate ? 1 : 0)
    : countActiveFilters(filters);
  const todayDate = getDateOnly(new Date());
  const isViewingCurrentMonth = month === todayDate.slice(0, 7);
  const todayDayNum = isViewingCurrentMonth ? Number(todayDate.split('-')[2]) : null;

  const updateQuickNavState = useCallback(() => {
    const scroller = managerDragScroll.ref.current;
    if (!scroller) {
      setQuickNavState({ atStart: true, atEnd: true });
      return;
    }

    const maxScrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    if (maxScrollLeft <= 1) {
      setQuickNavState({ atStart: true, atEnd: true });
      return;
    }

    const atStart = scroller.scrollLeft <= 1;
    const atEnd = scroller.scrollLeft >= maxScrollLeft - 1;
    setQuickNavState({ atStart, atEnd });
  }, [managerDragScroll.ref]);

  const getQuickNavStep = useCallback(() => {
    const scroller = managerDragScroll.ref.current;
    if (!scroller) return 72;
    const dayHeader = scroller.querySelector<HTMLElement>('th[data-day-col]');
    if (!dayHeader) return 72;
    return Math.max(1, Math.round(dayHeader.getBoundingClientRect().width));
  }, [managerDragScroll.ref]);

  const handleQuickNav = useCallback((direction: 'left' | 'right') => {
    const scroller = managerDragScroll.ref.current;
    if (!scroller) return;
    const step = getQuickNavStep();
    scroller.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
    window.requestAnimationFrame(updateQuickNavState);
  }, [getQuickNavStep, managerDragScroll.ref, updateQuickNavState]);

  useEffect(() => {
    const scroller = managerDragScroll.ref.current;
    if (!scroller) {
      setQuickNavState({ atStart: true, atEnd: true });
      return;
    }

    const onScroll = () => updateQuickNavState();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    updateQuickNavState();
    const rafId = window.requestAnimationFrame(updateQuickNavState);

    return () => {
      scroller.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(rafId);
    };
  }, [
    activeLoading,
    filters.scheduleDate,
    filters.scheduleWeek,
    filters.week,
    managerData?.daysInMonth,
    scheduleBoardData?.daysInMonth,
    managerDragScroll.ref,
    updateQuickNavState,
    viewMode,
  ]);

  const filteredScheduleBoardData = useMemo(() => {
    if (!scheduleBoardData) return null;

    const weekRanges = getWeekRanges(scheduleBoardData.daysInMonth);
    const selectedWeekRange = filters.scheduleWeek ? weekRanges[filters.scheduleWeek - 1] : null;

    const isVisibleDate = (date: string) => {
      if (filters.scheduleDate) return date === filters.scheduleDate;
      if (!selectedWeekRange) return true;
      const dayNum = Number(date.split('-')[2]);
      return dayNum >= selectedWeekRange.start && dayNum <= selectedWeekRange.end;
    };

    const timesheet = scheduleBoardData.timesheet.map((row) => ({
      ...row,
      days: row.days.filter((day) => isVisibleDate(day.date)),
    }));

    const visibleDayCount = timesheet[0]?.days.length
      ?? (filters.scheduleDate ? 1 : selectedWeekRange ? (selectedWeekRange.end - selectedWeekRange.start + 1) : scheduleBoardData.daysInMonth);

    return {
      ...scheduleBoardData,
      daysInMonth: visibleDayCount,
      timesheet,
    };
  }, [filters.scheduleDate, filters.scheduleWeek, scheduleBoardData]);

  const renderQuickNav = useCallback((label: string) => (
    <div className={styles.quickNavControls} role="group" aria-label={`${label} điều hướng nhanh`}>
      <button
        type="button"
        className={styles.quickNavBtn}
        onClick={() => handleQuickNav('left')}
        disabled={quickNavState.atStart}
        title="Lùi 1 ngày"
        aria-label={`${label} lùi 1 ngày`}
      >
        {'<'}
      </button>
      <button
        type="button"
        className={styles.quickNavBtn}
        onClick={() => handleQuickNav('right')}
        disabled={quickNavState.atEnd}
        title="Tiến 1 ngày"
        aria-label={`${label} tiến 1 ngày`}
      >
        {'>'}
      </button>
    </div>
  ), [handleQuickNav, quickNavState.atEnd, quickNavState.atStart]);

  const openDayModal = useCallback((day: TimesheetDay) => {
    const employeeId = personalData?.employee?.id;
    if (!employeeId) return;
    setSelectedCell({
      employeeId,
      employeeName: selectedEmployeeName,
      date: day.date,
      dayData: day,
    });
  }, [personalData?.employee?.id, selectedEmployeeName]);

  const fetchAttendance = useCallback(async () => {
    if (viewMode === 'schedule') return;
    if (filters.dateView || filters.todayAnomaly) return;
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

      const response = await attendanceApi.getMyAttendance(month);
      setPersonalData(response.data.data);
      setManagerData(null);
    } catch (fetchError: unknown) {
      setError(formatError(fetchError));
    } finally {
      setLoading(false);
    }
  }, [canViewAll, month, debouncedName, filters.statuses, filters.role, filters.dateView, filters.todayAnomaly, viewMode]);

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

  const fetchEmployeeScheduleBoard = useCallback(async () => {
    if (canViewAll) return;
    setEmployeeScheduleLoading(true);
    try {
      const response = await attendanceApi.getMyScheduleBoard(month);
      setEmployeeScheduleData(response.data.data as ScheduleBoardData);
    } catch {
      setEmployeeScheduleData(null);
    } finally {
      setEmployeeScheduleLoading(false);
    }
  }, [canViewAll, month]);

  useEffect(() => {
    if (requestedDate) {
      const requestedMonth = requestedDate.slice(0, 7);
      if (requestedMonth && requestedMonth !== month) {
        setMonth(requestedMonth);
      }
    }
  }, [month, requestedDate]);

  useEffect(() => {
    if (canViewAll) {
      void fetchScheduleOptions();
    }
  }, [canViewAll, fetchScheduleOptions]);

  useEffect(() => {
    if ((canViewAll && viewMode === 'timesheet') || !canViewAll) {
      void fetchAttendance();
    }
  }, [canViewAll, fetchAttendance, viewMode]);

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
    if (!canViewAll) void fetchEmployeeScheduleBoard();
  }, [canViewAll, fetchEmployeeScheduleBoard]);

  useEffect(() => {
    const employeeId = personalData?.employee?.id;
    if (!requestedDate || !personalData || !employeeId) return;

    const openKey = `${employeeId}:${requestedDate}`;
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
  }, [month, openDayModal, personalData, requestedDate]);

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

  useEffect(() => {
    if (!scheduleSource || !filteredScheduleBoardData) return;
    const employeeRow = filteredScheduleBoardData.timesheet.find((row) => row.employee.id === scheduleSource.employeeId);
    const day = employeeRow?.days.find((item) => item.date === scheduleSource.day.date);
    if (!employeeRow || !day) {
      setScheduleSource(null);
      setScheduleTargetDates(new Set());
      setScheduleCopyMode(false);
    }
  }, [filteredScheduleBoardData, scheduleSource]);

  useAttendanceRefresh(() => {
    if (canViewAll) {
      void fetchAttendance();
      void fetchScheduleBoard();
      return;
    }
    void fetchAttendance();
  }, canViewAll || !!personalData?.employee?.id);

  const handleSync = async () => {
    if (!canManage) return;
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
    if (!canExport) return;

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
      await shiftAssignmentApi.batch(scheduleSource.employeeId, draft.assignmentType === 'off'
        ? {
            mode: 'apply',
            dates,
            assignmentType: 'off',
          }
        : {
            mode: 'apply',
            dates,
            assignmentType: 'work',
            workScheduleId: draft.workScheduleId,
            overrideStartTime: draft.overrideStartTime,
            overrideEndTime: draft.overrideEndTime,
            overrideLunchStart: draft.overrideLunchStart,
            overrideLunchEnd: draft.overrideLunchEnd,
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
        title={canViewAll ? 'Chấm công' : 'Chấm công cá nhân'}
        subtitle={canViewAll ? `${viewMode === 'schedule' ? 'Lịch làm' : 'Bảng công'} · ${formatMonthLabel(month)}` : selectedEmployeeName}
        actions={
          canManage || canExport ? (
            <div className={styles.actions}>
              {canManage && (
                <button className={styles.btnSync} onClick={handleSync} disabled={syncing}>
                  {syncing ? '⏳ Đang đồng bộ...' : '🔄 Đồng bộ'}
                </button>
              )}
              {canExport && viewMode === 'timesheet' && (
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

          {canViewAll && viewMode === 'schedule' && scheduleBoardData && (
            <select
              className={styles.filterWeek}
              value={filters.scheduleWeek ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, scheduleWeek: e.target.value ? Number(e.target.value) : null }))}
            >
              <option value="">Tất cả tuần</option>
              {getWeekRanges(scheduleBoardData.daysInMonth).map((w, i) => (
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

          {canViewAll && viewMode === 'schedule' && (
            <input
              type="date"
              className={styles.filterDatePicker}
              value={filters.scheduleDate ?? ''}
              onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()}
              min={`${month}-01`}
              max={`${month}-31`}
              onChange={(e) => {
                const d = e.target.value;
                setFilters((f) => ({ ...f, scheduleDate: d || null }));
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
          <div className={styles.viewModeTabs}>
            <button
              type="button"
              className={`${styles.viewModeTab} ${employeeViewMode === 'timesheet' ? styles.viewModeTabActive : ''}`}
              onClick={() => setEmployeeViewMode('timesheet')}
            >
              Chấm công
            </button>
            <button
              type="button"
              className={`${styles.viewModeTab} ${employeeViewMode === 'schedule' ? styles.viewModeTabActive : ''}`}
              onClick={() => setEmployeeViewMode('schedule')}
            >
              Lịch làm
            </button>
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
                    {daySummaryData.summary.total} NV — ✅ {daySummaryData.summary.present} có mặt · ⏰ {daySummaryData.summary.late} trễ · ❌ {daySummaryData.summary.absent} vắng · ⚠️ {daySummaryData.summary.missingCheckout} thiếu checkout · 🌿 {daySummaryData.summary.dayOff} nghỉ
                  </p>
                )}
              </div>
            </div>
            {loadingDaySummary && <div className={styles.loading}><div className={styles.spinner} /><span>Đang tải...</span></div>}
            {daySummaryData && (
              <div className={styles.dayViewGrid}>
                {daySummaryData.employees
                  .filter((emp) => {
                    if (filters.todayAnomaly && [1, 6].includes(emp.status)) return false;
                    if (filters.name && !emp.fullName.toLowerCase().includes(filters.name.toLowerCase())) return false;
                    return true;
                  })
                  .map((emp) => {
                    const cfg = STATUS_CONFIG.find((c) => c.status === emp.status);
                    return (
                      <div key={emp.id} className={styles.dayViewRow} style={{ borderLeftColor: cfg?.text ?? '#ccc' }}>
                        <div className={styles.dayViewName}>
                          <div className={styles.empAvatarSmall}>
                            {getAvatarSrc(emp.avatarUrl) ? (
                              <img src={getAvatarSrc(emp.avatarUrl)!} alt="" className={styles.empAvatarImg} />
                            ) : (
                              <span className={styles.empAvatarFallback}>{emp.fullName.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <div className={styles.empCell}>
                            <span className={styles.empName}>{emp.fullName}</span>
                            {emp.employeeCode && <span className={styles.empCode}>{emp.employeeCode}</span>}
                          </div>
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
            <div className={styles.tableNavHeader}>
              <h3 className={styles.tableNavTitle}>Bảng công theo tháng</h3>
              {renderQuickNav('Bảng công')}
            </div>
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
                      const [yr, mo] = managerData.month.split('-').map(Number);
                      const dow = new Date(yr, mo - 1, dayNum).getDay();
                      const DOW_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
                      const isWeekend = dow === 0 || dow === 6;
                      const isToday = todayDayNum === dayNum;
                      return (
                        <th
                          key={index}
                          data-day-col
                          className={[
                            styles.dayCol,
                            isWeekend ? styles.weekend : '',
                            isToday ? styles.dayColToday : '',
                          ].filter(Boolean).join(' ')}
                        >
                          <span className={styles.dayNum}>{String(dayNum).padStart(2, '0')}/{String(mo).padStart(2, '0')}</span>
                          <span className={styles.dayDow}>{DOW_LABELS[dow]}</span>
                        </th>
                      );
                    })}
                    <th className={`${styles.summaryCol} ${styles.summaryColDays}`}>Ngày</th>
                    <th className={`${styles.summaryCol} ${styles.summaryColTime}`}>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {managerData.timesheet.map((row) => {
                    const weekRangeForSummary = filters.week ? getWeekRanges(managerData.daysInMonth)[filters.week - 1] : null;
                    const visibleDays = weekRangeForSummary
                      ? row.days.filter((d) => { const n = Number(d.date.split('-')[2]); return n >= weekRangeForSummary.start && n <= weekRangeForSummary.end; })
                      : row.days;
                    const filteredPresentDays = visibleDays.filter((d) => d.status === 1 || d.status === 2).length;
                    const filteredTotalMinutes = visibleDays.reduce((s, d) => s + (d.totalMinutes ?? 0), 0);
                    return (
                    <tr key={row.employee.id}>
                      <td className={styles.stickyCol}>
                        <div className={styles.empCell}>
                          <div className={styles.empAvatarSmall}>
                            {getAvatarSrc(row.employee.avatarUrl) ? (
                              <img src={getAvatarSrc(row.employee.avatarUrl)!} alt="" className={styles.empAvatarImg} />
                            ) : (
                              <span className={styles.empAvatarFallback}>{row.employee.fullName.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <div className={styles.empInfo}>
                            <span className={styles.empName}>{row.employee.fullName}</span>
                            {row.employee.employeeCode && (
                              <span className={styles.empCode}>{row.employee.employeeCode}</span>
                            )}
                          </div>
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
                            title={canManage ? 'Xem / xếp ca' : 'Xem lịch làm'}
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
                        const hasAttendanceData = !!day.checkIn || !!day.checkOut || day.totalMinutes !== null;
                        const isDayOff = day.status === 6;
                        const isFutureDay = day.status !== null && day.date > todayDate;
                        const shouldShowNoAttendance = day.status !== null && day.date <= todayDate && !hasAttendanceData && !isDayOff;
                        const isInteractive = hasAttendanceData || shouldShowNoAttendance || isDayOff;
                        const colors = !isFutureDay && day.status ? STATUS_COLORS[day.status] : null;
                        const isToday = isViewingCurrentMonth && day.date === todayDate;
                        return (
                          <td
                            key={day.date}
                            className={[
                              styles.dayCell,
                              isInteractive ? styles.dayCellClickable : '',
                              isToday ? styles.dayCellToday : '',
                            ].filter(Boolean).join(' ')}
                            style={{
                              background: colors?.bg ?? '',
                              color: colors?.text ?? '',
                            }}
                            onClick={() => {
                              if (!isInteractive) return;
                              setSelectedCell({
                                employeeId: row.employee.id,
                                employeeName: row.employee.fullName,
                                date: day.date,
                                dayData: day,
                              });
                            }}
                          >
                            {hasAttendanceData ? (
                              <div className={styles.dayCellContent}>
                                <span className={styles.dayCellTime}>
                                  {formatTime(day.checkIn)}–{day.checkOut ? formatTime(day.checkOut) : '??'}
                                </span>
                                <span className={styles.dayCellHours}>
                                  {formatMinutes(day.totalMinutes)}
                                </span>
                              </div>
                            ) : isFutureDay ? (
                              <span className={styles.dayCellPlaceholder}>-</span>
                            ) : isDayOff ? (
                              <span className={styles.dayCellNoData}>Ngày nghỉ</span>
                            ) : shouldShowNoAttendance ? (
                              <span className={styles.dayCellNoData}>Chưa chấm công</span>
                            ) : null}
                          </td>
                        );
                      })}
                      <td className={`${styles.summaryCell} ${styles.summaryCellDays}`}>{filteredPresentDays}</td>
                      <td className={`${styles.summaryCell} ${styles.summaryCellTime}`}>
                        {formatMinutes(filteredTotalMinutes)}
                      </td>
                    </tr>
                    );
                  })}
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

        {!activeLoading && canViewAll && viewMode === 'schedule' && filteredScheduleBoardData && (
          <>
            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeading}>
                <div>
                  <h3 className={styles.sectionTitle}>Lịch làm theo tháng</h3>
                  {canManage && (
                    <p className={styles.sectionSubtitle}>
                      Click một ô để chỉnh giờ trong ngày. Bật chọn ngày đích trong drawer để copy nhanh sang các ngày khác cùng nhân viên.
                    </p>
                  )}
                </div>
                {renderQuickNav('Lịch làm')}
              </div>
              <ScheduleBoard
                copyMode={scheduleCopyMode}
                data={filteredScheduleBoardData}
                focusEmployeeId={scheduleFocusEmployeeId}
                onSelectSource={canManage ? openScheduleSource : () => {}}
                onToggleTarget={canManage ? handleToggleScheduleTarget : () => {}}
                schedules={scheduleOptions}
                scrollHandlers={managerDragScroll}
                selectedSource={scheduleSource}
                targetDates={scheduleTargetDates}
              />
            </div>

            {canManage && (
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
            )}
          </>
        )}

        {!activeLoading && !canViewAll && employeeViewMode === 'timesheet' && personalData && (() => {
          const tsData = buildPersonalTimesheetData(month, personalData);
          const row = tsData.timesheet[0];
          if (!row) return null;
          return (
            <div className={styles.gridWrapper}>
              <div className={styles.tableNavHeader}>
                <h3 className={styles.tableNavTitle}>Bảng công theo tháng</h3>
                {renderQuickNav('Bảng công')}
              </div>
              <div className={styles.gridScroll} {...managerDragScroll}>
                <table className={styles.grid}>
                  <thead>
                    <tr>
                      <th className={styles.stickyCol}>Nhân viên</th>
                      {Array.from({ length: tsData.daysInMonth }, (_, index) => {
                        const dayNum = index + 1;
                        const weekRanges = getWeekRanges(tsData.daysInMonth);
                        const weekRange = filters.week ? weekRanges[filters.week - 1] : null;
                        if (weekRange && (dayNum < weekRange.start || dayNum > weekRange.end)) return null;
                        const [yr, mo] = tsData.month.split('-').map(Number);
                        const dow = new Date(yr, mo - 1, dayNum).getDay();
                        const DOW_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
                        const isWeekend = dow === 0 || dow === 6;
                        const isToday = todayDayNum === dayNum;
                        return (
                          <th
                            key={index}
                            data-day-col
                            className={[styles.dayCol, isWeekend ? styles.weekend : '', isToday ? styles.dayColToday : ''].filter(Boolean).join(' ')}
                          >
                            <span className={styles.dayNum}>{String(dayNum).padStart(2, '0')}/{String(mo).padStart(2, '0')}</span>
                            <span className={styles.dayDow}>{DOW_LABELS[dow]}</span>
                          </th>
                        );
                      })}
                      <th className={styles.summaryCol}>Ngày</th>
                      <th className={styles.summaryCol}>Thời gian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const weekRangeForSummary = filters.week ? getWeekRanges(tsData.daysInMonth)[filters.week - 1] : null;
                      const visibleDays = weekRangeForSummary
                        ? row.days.filter((d) => { const n = Number(d.date.split('-')[2]); return n >= weekRangeForSummary.start && n <= weekRangeForSummary.end; })
                        : row.days;
                      const filteredPresentDays = visibleDays.filter((d) => d.status === 1 || d.status === 2).length;
                      const filteredTotalMinutes = visibleDays.reduce((s, d) => s + (d.totalMinutes ?? 0), 0);
                      return (
                    <tr>
                      <td className={styles.stickyCol}>
                        <div className={styles.empCell}>
                          <div className={styles.empAvatarSmall}>
                            {getAvatarSrc(row.employee.avatarUrl) ? (
                              <img src={getAvatarSrc(row.employee.avatarUrl)!} alt="" className={styles.empAvatarImg} />
                            ) : (
                              <span className={styles.empAvatarFallback}>{row.employee.fullName.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <div className={styles.empInfo}>
                            <span className={styles.empName}>{row.employee.fullName}</span>
                            {row.employee.employeeCode && <span className={styles.empCode}>{row.employee.employeeCode}</span>}
                          </div>
                        </div>
                      </td>
                      {row.days.map((day) => {
                        const dayNum = Number(day.date.split('-')[2]);
                        const weekRanges = getWeekRanges(tsData.daysInMonth);
                        const weekRange = filters.week ? weekRanges[filters.week - 1] : null;
                        if (weekRange && (dayNum < weekRange.start || dayNum > weekRange.end)) return null;
                        const hasAttendanceData = !!day.checkIn || !!day.checkOut || day.totalMinutes !== null;
                        const isDayOff = day.status === 6;
                        const isFutureDay = day.status !== null && day.date > todayDate;
                        const shouldShowNoAttendance = day.status !== null && day.date <= todayDate && !hasAttendanceData && !isDayOff;
                        const isInteractive = hasAttendanceData || shouldShowNoAttendance || isDayOff;
                        const colors = !isFutureDay && day.status ? STATUS_COLORS[day.status] : null;
                        const isToday = isViewingCurrentMonth && day.date === todayDate;
                        return (
                          <td
                            key={day.date}
                            className={[styles.dayCell, isInteractive ? styles.dayCellClickable : '', isToday ? styles.dayCellToday : ''].filter(Boolean).join(' ')}
                            style={{ background: colors?.bg ?? '', color: colors?.text ?? '' }}
                            onClick={() => {
                              if (!isInteractive) return;
                              setSelectedCell({ employeeId: row.employee.id, employeeName: row.employee.fullName, date: day.date, dayData: day });
                            }}
                          >
                            {hasAttendanceData ? (
                              <div className={styles.dayCellContent}>
                                <span className={styles.dayCellTime}>{formatTime(day.checkIn)}–{day.checkOut ? formatTime(day.checkOut) : '??'}</span>
                                <span className={styles.dayCellHours}>{formatMinutes(day.totalMinutes)}</span>
                              </div>
                            ) : isFutureDay ? (
                              <span className={styles.dayCellPlaceholder}>-</span>
                            ) : isDayOff ? (
                              <span className={styles.dayCellNoData}>Ngày nghỉ</span>
                            ) : shouldShowNoAttendance ? (
                              <span className={styles.dayCellNoData}>Chưa chấm công</span>
                            ) : null}
                          </td>
                        );
                      })}
                      <td className={`${styles.summaryCell} ${styles.summaryCellDays}`}>{filteredPresentDays}</td>
                      <td className={`${styles.summaryCell} ${styles.summaryCellTime}`}>{formatMinutes(filteredTotalMinutes)}</td>
                    </tr>
                      );
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {!canViewAll && employeeViewMode === 'schedule' && (
          <div className={styles.sectionBlock}>
            <div className={styles.sectionHeading}>
              <div>
                <h3 className={styles.sectionTitle}>Lịch làm theo tháng</h3>
              </div>
              {renderQuickNav('Lịch làm')}
            </div>
            {employeeScheduleLoading && <div className={styles.loading}><div className={styles.spinner} /><span>Đang tải...</span></div>}
            {!employeeScheduleLoading && employeeScheduleData && (
              <ScheduleBoard
                copyMode={false}
                data={employeeScheduleData}
                focusEmployeeId={null}
                onSelectSource={() => {}}
                onToggleTarget={() => {}}
                schedules={scheduleOptions}
                scrollHandlers={managerDragScroll}
                selectedSource={null}
                targetDates={new Set()}
              />
            )}
          </div>
        )}
      </div>

      <DayDetailModal
        key={selectedCell ? `${selectedCell.employeeId}-${selectedCell.date}` : 'attendance-day-detail'}
        isOpen={!!selectedCell}
        employeeId={selectedCell?.employeeId ?? null}
        employeeName={selectedCell?.employeeName ?? ''}
        date={selectedCell?.date ?? ''}
        dayData={selectedCell?.dayData ?? null}
        canEdit={canManage}
        onSaved={fetchAttendance}
        onClose={() => setSelectedCell(null)}
      />
    </>
  );
}
