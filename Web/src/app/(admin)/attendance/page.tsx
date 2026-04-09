'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import TopBar from '@/components/layout/TopBar';
import { DayDetailModal } from '@/components/attendance/DayDetailModal';
import { ScheduleBoard } from '@/components/attendance/ScheduleBoard';
import { ScheduleDayDraft, ScheduleDayDrawer } from '@/components/attendance/ScheduleDayDrawer';
import { ScheduleBoardData, ScheduleBoardSelection, WorkScheduleOption } from '@/components/attendance/schedule-board.types';
import { useAuth } from '@/providers/AuthProvider';
import { attendanceApi, exportApi, shiftAssignmentApi, workScheduleApi } from '@/services/attendance.service';
import { useAttendanceRefresh } from '@/hooks/useSocket';
import { PERMISSIONS, ROLE_LABELS, UserRole } from '@/constants/permissions';

import type {
  AttendanceFilters,
  DaySummaryData,
  EmployeeViewMode,
  ManagerViewMode,
  PersonalAttendanceData,
  TimesheetData,
  TimesheetDay,
} from './attendance.types';
import {
  buildPersonalDays,
  buildPersonalTimesheetData,
  countActiveFilters,
  defaultFilters,
  formatError,
  formatMinutes,
  formatMonthLabel,
  getCurrentMonth,
  getDateOnly,
  getWeekRanges,
  STATUS_CONFIG,
} from './attendance.utils';
import { TimesheetTable } from './components/TimesheetTable';
import { DaySummaryView } from './components/DaySummaryView';
import styles from './page.module.scss';

const ROLE_OPTIONS: UserRole[] = [UserRole.MANAGER, UserRole.EMPLOYEE];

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
    ref.current.scrollLeft = scrollLeft.current - (x - startX.current) * 1.5;
  }, []);

  return { ref, onMouseDown, onMouseLeave, onMouseUp, onMouseMove };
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
  const [syncMessage, setSyncMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const syncMsgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ employeeId: number; employeeName: string; date: string; dayData: TimesheetDay } | null>(null);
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
  const requestedUserId = searchParams.get('userId') ? Number(searchParams.get('userId')) : null;
  const selectedEmployeeName = personalData?.employee?.fullName ?? 'Nhân viên';
  const isScheduleView = viewMode === 'schedule';
  const activeLoading = isScheduleView ? scheduleLoading : loading;
  const todayDate = getDateOnly(new Date());
  const isViewingCurrentMonth = month === todayDate.slice(0, 7);
  const todayDayNum = isViewingCurrentMonth ? Number(todayDate.split('-')[2]) : null;

  const activeFilterCount = isScheduleView
    ? (filters.name ? 1 : 0) + (filters.role !== null ? 1 : 0) + (filters.scheduleWeek !== null ? 1 : 0) + (filters.scheduleDate ? 1 : 0)
    : countActiveFilters(filters);

  // — Quick nav —
  const updateQuickNavState = useCallback(() => {
    const el = managerDragScroll.ref.current;
    if (!el) { setQuickNavState({ atStart: true, atEnd: true }); return; }
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    if (max <= 1) { setQuickNavState({ atStart: true, atEnd: true }); return; }
    setQuickNavState({ atStart: el.scrollLeft <= 1, atEnd: el.scrollLeft >= max - 1 });
  }, [managerDragScroll.ref]);

  const getQuickNavStep = useCallback(() => {
    const el = managerDragScroll.ref.current;
    if (!el) return 72;
    const header = el.querySelector<HTMLElement>('th[data-day-col]');
    return header ? Math.max(1, Math.round(header.getBoundingClientRect().width)) : 72;
  }, [managerDragScroll.ref]);

  const handleQuickNav = useCallback((direction: 'left' | 'right') => {
    const el = managerDragScroll.ref.current;
    if (!el) return;
    el.scrollBy({ left: direction === 'left' ? -getQuickNavStep() : getQuickNavStep(), behavior: 'smooth' });
    window.requestAnimationFrame(updateQuickNavState);
  }, [getQuickNavStep, managerDragScroll.ref, updateQuickNavState]);

  useEffect(() => {
    const el = managerDragScroll.ref.current;
    if (!el) { setQuickNavState({ atStart: true, atEnd: true }); return; }
    el.addEventListener('scroll', updateQuickNavState, { passive: true });
    updateQuickNavState();
    const raf = window.requestAnimationFrame(updateQuickNavState);
    return () => { el.removeEventListener('scroll', updateQuickNavState); window.cancelAnimationFrame(raf); };
  }, [activeLoading, filters.scheduleDate, filters.scheduleWeek, filters.week, managerData?.daysInMonth, scheduleBoardData?.daysInMonth, managerDragScroll.ref, updateQuickNavState, viewMode]);

  const renderQuickNav = useCallback((label: string) => (
    <div className={styles.quickNavControls} role="group" aria-label={`${label} điều hướng nhanh`}>
      <button type="button" className={styles.quickNavBtn} onClick={() => handleQuickNav('left')} disabled={quickNavState.atStart} title="Lùi 1 ngày" aria-label={`${label} lùi 1 ngày`}>{'<'}</button>
      <button type="button" className={styles.quickNavBtn} onClick={() => handleQuickNav('right')} disabled={quickNavState.atEnd} title="Tiến 1 ngày" aria-label={`${label} tiến 1 ngày`}>{'>'}</button>
    </div>
  ), [handleQuickNav, quickNavState]);

  // — Filtered schedule board —
  const filteredScheduleBoardData = useMemo(() => {
    if (!scheduleBoardData) return null;
    const weekRanges = getWeekRanges(scheduleBoardData.daysInMonth);
    const weekRange = filters.scheduleWeek ? weekRanges[filters.scheduleWeek - 1] : null;
    const isVisible = (date: string) => {
      if (filters.scheduleDate) return date === filters.scheduleDate;
      if (!weekRange) return true;
      const d = Number(date.split('-')[2]);
      return d >= weekRange.start && d <= weekRange.end;
    };
    const timesheet = scheduleBoardData.timesheet.map((row) => ({ ...row, days: row.days.filter((day) => isVisible(day.date)) }));
    const count = timesheet[0]?.days.length ?? (filters.scheduleDate ? 1 : weekRange ? weekRange.end - weekRange.start + 1 : scheduleBoardData.daysInMonth);
    return { ...scheduleBoardData, daysInMonth: count, timesheet };
  }, [filters.scheduleDate, filters.scheduleWeek, scheduleBoardData]);

  // — Data fetchers —
  const fetchAttendance = useCallback(async () => {
    if (viewMode === 'schedule' || filters.dateView || filters.todayAnomaly) return;
    setLoading(true);
    setError(null);
    try {
      if (canViewAll) {
        const res = await attendanceApi.getTimesheet(month, { name: debouncedName || undefined, status: filters.statuses.length ? filters.statuses : undefined, role: filters.role ?? undefined });
        setManagerData(res.data.data);
        setPersonalData(null);
        return;
      }
      const res = await attendanceApi.getMyAttendance(month);
      setPersonalData(res.data.data);
      setManagerData(null);
    } catch (e) {
      setError(formatError(e));
    } finally {
      setLoading(false);
    }
  }, [canViewAll, month, debouncedName, filters.statuses, filters.role, filters.dateView, filters.todayAnomaly, viewMode]);

  const fetchScheduleBoard = useCallback(async () => {
    if (!canViewAll) return null;
    setScheduleLoading(true);
    setError(null);
    try {
      const res = await attendanceApi.getScheduleBoard(month, { name: debouncedName || undefined, role: filters.role ?? undefined });
      const data = res.data.data as ScheduleBoardData;
      setScheduleBoardData(data);
      return data;
    } catch (e) {
      setError(formatError(e));
      setScheduleBoardData(null);
      return null;
    } finally {
      setScheduleLoading(false);
    }
  }, [canViewAll, debouncedName, filters.role, month]);

  const fetchScheduleOptions = useCallback(async () => {
    if (!canViewAll) return;
    try {
      const res = await workScheduleApi.getAll();
      setScheduleOptions(res.data.data ?? []);
    } catch {
      setScheduleOptions([]);
    }
  }, [canViewAll]);

  const fetchDaySummary = useCallback(async (date: string) => {
    setLoadingDaySummary(true);
    setDaySummaryData(null);
    try {
      const res = await attendanceApi.getDaySummary(date, { role: filters.role ?? undefined });
      setDaySummaryData(res.data.data);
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
      const res = await attendanceApi.getMyScheduleBoard(month);
      setEmployeeScheduleData(res.data.data as ScheduleBoardData);
    } catch {
      setEmployeeScheduleData(null);
    } finally {
      setEmployeeScheduleLoading(false);
    }
  }, [canViewAll, month]);

  // — Effects —
  useEffect(() => {
    if (requestedDate) {
      const reqMonth = requestedDate.slice(0, 7);
      if (reqMonth && reqMonth !== month) setMonth(reqMonth);
    }
  }, [month, requestedDate]);

  useEffect(() => { if (canViewAll) void fetchScheduleOptions(); }, [canViewAll, fetchScheduleOptions]);
  useEffect(() => { if ((canViewAll && viewMode === 'timesheet') || !canViewAll) void fetchAttendance(); }, [canViewAll, fetchAttendance, viewMode]);

  useEffect(() => {
    if (!canViewAll || viewMode !== 'timesheet') return;
    if (filters.dateView) { void fetchDaySummary(filters.dateView); return; }
    if (filters.todayAnomaly) void fetchDaySummary(getDateOnly(new Date()));
  }, [canViewAll, fetchDaySummary, filters.dateView, filters.todayAnomaly, viewMode]);

  useEffect(() => { if (!canViewAll || viewMode !== 'schedule') return; void fetchScheduleBoard(); }, [canViewAll, fetchScheduleBoard, viewMode]);
  useEffect(() => { if (!canViewAll) void fetchEmployeeScheduleBoard(); }, [canViewAll, fetchEmployeeScheduleBoard]);

  const openDayModal = useCallback((day: TimesheetDay) => {
    const id = personalData?.employee?.id;
    if (!id) return;
    setSelectedCell({ employeeId: id, employeeName: selectedEmployeeName, date: day.date, dayData: day });
  }, [personalData?.employee?.id, selectedEmployeeName]);

  useEffect(() => {
    const id = personalData?.employee?.id;
    if (!requestedDate || !personalData || !id) return;
    const key = `${id}:${requestedDate}`;
    if (openedQueryRef.current === key) return;
    const day = buildPersonalDays(month, personalData.records, personalData.employee?.hireDate, personalData.employee?.resignDate).find((d) => d.date === requestedDate);
    if (day) { openDayModal(day); openedQueryRef.current = key; }
  }, [month, openDayModal, personalData, requestedDate]);

  // Deep-link for manager: /attendance?userId=X&date=YYYY-MM-DD
  useEffect(() => {
    if (!canViewAll || !requestedUserId || !requestedDate || !managerData) return;
    const key = `${requestedUserId}:${requestedDate}`;
    if (openedQueryRef.current === key) return;
    const row = managerData.timesheet.find((r) => r.employee.id === requestedUserId);
    if (!row) return;
    const day = row.days.find((d) => d.date === requestedDate);
    if (!day) return;
    openedQueryRef.current = key;
    setSelectedCell({ employeeId: requestedUserId, employeeName: row.employee.fullName, date: requestedDate, dayData: day });
  }, [canViewAll, managerData, requestedDate, requestedUserId]);

  const syncScheduleSelection = useCallback((boardData: ScheduleBoardData | null, employeeId: number, date: string) => {
    if (!boardData) { setScheduleSource(null); return; }
    const row = boardData.timesheet.find((r) => r.employee.id === employeeId);
    const day = row?.days.find((d) => d.date === date);
    if (!row || !day) { setScheduleSource(null); return; }
    setScheduleSource({ employeeId, employeeName: row.employee.fullName, day });
  }, []);

  useEffect(() => {
    if (!scheduleSource || !scheduleBoardData) return;
    const row = scheduleBoardData.timesheet.find((r) => r.employee.id === scheduleSource.employeeId);
    const day = row?.days.find((d) => d.date === scheduleSource.day.date);
    if (!row || !day) { setScheduleSource(null); setScheduleTargetDates(new Set()); setScheduleCopyMode(false); }
  }, [scheduleBoardData, scheduleSource]);

  useEffect(() => {
    if (!scheduleSource || !filteredScheduleBoardData) return;
    const row = filteredScheduleBoardData.timesheet.find((r) => r.employee.id === scheduleSource.employeeId);
    const day = row?.days.find((d) => d.date === scheduleSource.day.date);
    if (!row || !day) { setScheduleSource(null); setScheduleTargetDates(new Set()); setScheduleCopyMode(false); }
  }, [filteredScheduleBoardData, scheduleSource]);

  useAttendanceRefresh(() => {
    void fetchAttendance();
    if (canViewAll) void fetchScheduleBoard();
  }, canViewAll || !!personalData?.employee?.id);

  // — Handlers —
  const handleSync = async () => {
    if (!canManage) return;
    setSyncing(true);
    setSyncMessage(null);
    if (syncMsgTimer.current) clearTimeout(syncMsgTimer.current);
    try {
      await attendanceApi.syncAll();
      await fetchAttendance();
      setSyncMessage({ ok: true, text: '✅ Đồng bộ thành công' });
    } catch (e) {
      const msg = formatError(e);
      setError(msg);
      setSyncMessage({ ok: false, text: `❌ ${msg}` });
    } finally {
      setSyncing(false);
      syncMsgTimer.current = setTimeout(() => setSyncMessage(null), 5000);
    }
  };

  const handleExport = async () => {
    if (!canExport) return;
    try {
      const res = await exportApi.downloadTimesheet(month);
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bang-cong-${month}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(formatError(e));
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
    setScheduleTargetDates((cur) => {
      const next = new Set(cur);
      next.has(selection.day.date) ? next.delete(selection.day.date) : next.add(selection.day.date);
      return next;
    });
  }, [openScheduleSource, scheduleSource]);

  const handleScheduleSave = useCallback(async (draft: ScheduleDayDraft, dates: string[]) => {
    if (!scheduleSource) return;
    setScheduleSaving(true);
    setError(null);
    try {
      await shiftAssignmentApi.batch(
        scheduleSource.employeeId,
        draft.assignmentType === 'off'
          ? { mode: 'apply', dates, assignmentType: 'off' }
          : { mode: 'apply', dates, assignmentType: 'work', workScheduleId: draft.workScheduleId, overrideStartTime: draft.overrideStartTime, overrideEndTime: draft.overrideEndTime, overrideLunchStart: draft.overrideLunchStart, overrideLunchEnd: draft.overrideLunchEnd }
      );
      const [nextBoard] = await Promise.all([fetchScheduleBoard(), fetchAttendance()]);
      syncScheduleSelection(nextBoard, scheduleSource.employeeId, scheduleSource.day.date);
      setScheduleTargetDates(new Set());
      setScheduleCopyMode(false);
    } catch (e) {
      setError(formatError(e));
    } finally {
      setScheduleSaving(false);
    }
  }, [fetchAttendance, fetchScheduleBoard, scheduleSource, syncScheduleSelection]);

  const handleScheduleReset = useCallback(async () => {
    if (!scheduleSource) return;
    setScheduleSaving(true);
    setError(null);
    try {
      await shiftAssignmentApi.batch(scheduleSource.employeeId, { mode: 'reset', dates: [scheduleSource.day.date, ...Array.from(scheduleTargetDates)] });
      const [nextBoard] = await Promise.all([fetchScheduleBoard(), fetchAttendance()]);
      syncScheduleSelection(nextBoard, scheduleSource.employeeId, scheduleSource.day.date);
      setScheduleTargetDates(new Set());
      setScheduleCopyMode(false);
    } catch (e) {
      setError(formatError(e));
    } finally {
      setScheduleSaving(false);
    }
  }, [fetchAttendance, fetchScheduleBoard, scheduleSource, scheduleTargetDates, syncScheduleSelection]);

  const resetMonth = () => {
    setMonth((m) => m); // keep month
    setFilters(defaultFilters);
    setDaySummaryData(null);
    setScheduleSource(null);
    setScheduleTargetDates(new Set());
    setScheduleCopyMode(false);
  };

  // — Helpers —
  const personalTimesheetData: TimesheetData | null = personalData ? buildPersonalTimesheetData(month, personalData) : null;

  const timesheetCommonProps = {
    filters,
    todayDate,
    isViewingCurrentMonth,
    todayDayNum,
    scrollHandlers: managerDragScroll,
  };

  return (
    <>
      <TopBar
        title={canViewAll ? 'Chấm công' : 'Chấm công cá nhân'}
        subtitle={canViewAll ? `${isScheduleView ? 'Lịch làm' : 'Bảng công'} · ${formatMonthLabel(month)}` : selectedEmployeeName}
        actions={
          canManage || canExport ? (
            <div className={styles.actions}>
              {canManage && (
                <>
                  <button className={styles.btnSync} onClick={handleSync} disabled={syncing}>
                    {syncing ? '⏳ Đang đồng bộ...' : '🔄 Đồng bộ'}
                  </button>
                  {syncMessage && (
                    <span className={`${styles.syncMsg} ${syncMessage.ok ? styles.syncMsgOk : styles.syncMsgErr}`}>
                      {syncMessage.text}
                    </span>
                  )}
                </>
              )}
              {canExport && viewMode === 'timesheet' && (
                <button className={styles.btnExport} onClick={handleExport}>📥 Xuất Excel</button>
              )}
            </div>
          ) : undefined
        }
      />

      <div className={styles.page}>
        {/* View mode tabs */}
        {canViewAll && (
          <div className={styles.viewModeTabs}>
            {(['timesheet', 'schedule'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`${styles.viewModeTab} ${viewMode === mode ? styles.viewModeTabActive : ''}`}
                onClick={() => setViewMode(mode)}
              >
                {mode === 'timesheet' ? 'Bảng công' : 'Lịch làm'}
              </button>
            ))}
          </div>
        )}

        {/* Filters bar */}
        <div className={styles.filters}>
          <input
            type="month"
            value={month}
            onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()}
            onChange={(e) => { setMonth(e.target.value); resetMonth(); }}
            className={styles.monthPicker}
          />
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
              onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value ? Number(e.target.value) : null }))}
            >
              <option value="">Tất cả vai trò</option>
              {ROLE_OPTIONS.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </select>
          )}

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
                    onClick={() => setFilters((f) => ({ ...f, statuses: active ? f.statuses.filter((s) => s !== cfg.status) : [...f.statuses, cfg.status] }))}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          )}

          {canViewAll && viewMode === 'timesheet' && managerData && (
            <select className={styles.filterWeek} value={filters.week ?? ''} onChange={(e) => setFilters((f) => ({ ...f, week: e.target.value ? Number(e.target.value) : null }))}>
              <option value="">Tất cả tuần</option>
              {getWeekRanges(managerData.daysInMonth).map((w, i) => <option key={i} value={i + 1}>{w.label}</option>)}
            </select>
          )}

          {canViewAll && viewMode === 'schedule' && scheduleBoardData && (
            <select className={styles.filterWeek} value={filters.scheduleWeek ?? ''} onChange={(e) => setFilters((f) => ({ ...f, scheduleWeek: e.target.value ? Number(e.target.value) : null }))}>
              <option value="">Tất cả tuần</option>
              {getWeekRanges(scheduleBoardData.daysInMonth).map((w, i) => <option key={i} value={i + 1}>{w.label}</option>)}
            </select>
          )}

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
              onChange={(e) => setFilters((f) => ({ ...f, scheduleDate: e.target.value || null }))}
            />
          )}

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

          {activeFilterCount > 0 && (
            <button type="button" className={styles.filterReset} onClick={() => { setFilters(defaultFilters); setDaySummaryData(null); }}>
              ✕ Xóa {activeFilterCount} bộ lọc
            </button>
          )}
        </div>

        {/* Employee view mode tabs */}
        {!canViewAll && (
          <div className={styles.viewModeTabs}>
            {(['timesheet', 'schedule'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`${styles.viewModeTab} ${employeeViewMode === mode ? styles.viewModeTabActive : ''}`}
                onClick={() => setEmployeeViewMode(mode)}
              >
                {mode === 'timesheet' ? 'Chấm công' : 'Lịch làm'}
              </button>
            ))}
          </div>
        )}

        {activeLoading && <div className={styles.loading}><div className={styles.spinner} /><span>Đang tải...</span></div>}
        {error && <div className={styles.error}>⚠️ {error}</div>}

        {/* Manager: day-summary view */}
        {canViewAll && viewMode === 'timesheet' && (filters.dateView || filters.todayAnomaly) && (
          <DaySummaryView filters={filters} loading={loadingDaySummary} data={daySummaryData} />
        )}

        {/* Manager: timesheet table */}
        {!activeLoading && canViewAll && viewMode === 'timesheet' && managerData && !filters.dateView && !filters.todayAnomaly && (
          <TimesheetTable
            {...timesheetCommonProps}
            data={managerData}
            quickNavSlot={renderQuickNav('Bảng công')}
            onCellClick={setSelectedCell}
            onShiftLinkClick={(id) => {
              setViewMode('schedule');
              setScheduleFocusEmployeeId(id);
              setScheduleSource(null);
              setScheduleTargetDates(new Set());
              setScheduleCopyMode(false);
            }}
          />
        )}

        {/* Manager: schedule board */}
        {!activeLoading && canViewAll && viewMode === 'schedule' && filteredScheduleBoardData && (
          <>
            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeading}>
                <div>
                  <h3 className={styles.sectionTitle}>Lịch làm theo tháng</h3>
                  {canManage && <p className={styles.sectionSubtitle}>Click một ô để chỉnh giờ trong ngày. Bật chọn ngày đích trong drawer để copy nhanh sang các ngày khác cùng nhân viên.</p>}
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
                onApplyToTargets={(draft) => { if (scheduleSource) void handleScheduleSave(draft, [scheduleSource.day.date, ...Array.from(scheduleTargetDates)]); }}
                onClose={() => { setScheduleSource(null); setScheduleTargetDates(new Set()); setScheduleCopyMode(false); }}
                onResetToDefault={() => void handleScheduleReset()}
                onSaveDay={(draft) => { if (scheduleSource) void handleScheduleSave(draft, [scheduleSource.day.date]); }}
                onToggleCopyMode={() => { setScheduleCopyMode((c) => !c); setScheduleTargetDates(new Set()); }}
                open={!!scheduleSource}
                saving={scheduleSaving}
                schedules={scheduleOptions}
                selection={scheduleSource}
                targetCount={scheduleTargetDates.size}
              />
            )}
          </>
        )}

        {/* Employee: timesheet */}
        {!activeLoading && !canViewAll && employeeViewMode === 'timesheet' && personalTimesheetData && (
          <TimesheetTable
            {...timesheetCommonProps}
            data={personalTimesheetData}
            quickNavSlot={renderQuickNav('Bảng công')}
            onCellClick={setSelectedCell}
          />
        )}

        {/* Employee: schedule board */}
        {!canViewAll && employeeViewMode === 'schedule' && (
          <div className={styles.sectionBlock}>
            <div className={styles.sectionHeading}>
              <div><h3 className={styles.sectionTitle}>Lịch làm theo tháng</h3></div>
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
