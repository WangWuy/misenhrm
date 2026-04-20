'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import TopBar from '@/components/layout/TopBar';
import { DayDetailModal } from '@/components/attendance/DayDetailModal';
import { attendanceApi, exportApi } from '@/services/attendance.service';
import { useAttendanceRefresh } from '@/hooks/useSocket';
import { PERMISSIONS, ROLE_LABELS, UserRole } from '@/constants/permissions';

import type {
  AttendanceFilters,
  DaySummaryData,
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
  const [daySummaryData, setDaySummaryData] = useState<DaySummaryData | null>(null);
  const [loadingDaySummary, setLoadingDaySummary] = useState(false);
  const [filters, setFilters] = useState<AttendanceFilters>(defaultFilters);
  const [quickNavState, setQuickNavState] = useState({ atStart: true, atEnd: true });

  const debouncedName = useDebounce(filters.name, 300);
  const managerDragScroll = useMouseDragScroll();
  const requestedDate = searchParams.get('date');
  const requestedUserId = searchParams.get('userId') ? Number(searchParams.get('userId')) : null;
  const selectedEmployeeName = personalData?.employee?.fullName ?? 'Nhân viên';
  const activeLoading = loading;
  const todayDate = getDateOnly(new Date());
  const isViewingCurrentMonth = month === todayDate.slice(0, 7);
  const todayDayNum = isViewingCurrentMonth ? Number(todayDate.split('-')[2]) : null;

  const activeFilterCount = countActiveFilters(filters);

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
  }, [activeLoading, filters.week, managerData?.daysInMonth, managerDragScroll.ref, updateQuickNavState]);

  const renderQuickNav = useCallback((label: string) => (
    <div className={styles.quickNavControls} role="group" aria-label={`${label} điều hướng nhanh`}>
      <button type="button" className={styles.quickNavBtn} onClick={() => handleQuickNav('left')} disabled={quickNavState.atStart} title="Lùi 1 ngày" aria-label={`${label} lùi 1 ngày`}>{'<'}</button>
      <button type="button" className={styles.quickNavBtn} onClick={() => handleQuickNav('right')} disabled={quickNavState.atEnd} title="Tiến 1 ngày" aria-label={`${label} tiến 1 ngày`}>{'>'}</button>
    </div>
  ), [handleQuickNav, quickNavState]);

  // — Data fetchers —
  const fetchAttendance = useCallback(async (silent = false) => {
    if (filters.dateView || filters.todayAnomaly) return;
    if (!silent) setLoading(true);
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
      if (!silent) setLoading(false);
    }
  }, [canViewAll, month, debouncedName, filters.statuses, filters.role, filters.dateView, filters.todayAnomaly]);

  const fetchDaySummary = useCallback(async (dateStr: string) => {
    setLoadingDaySummary(true);
    setError(null);
    try {
      const res = await attendanceApi.getDaySummary(dateStr, { role: filters.role ?? undefined });
      setDaySummaryData(res.data.data);
    } catch (e) {
      setError(formatError(e));
    } finally {
      setLoadingDaySummary(false);
    }
  }, [filters.role]);

  // — Effects —
  useEffect(() => {
    if (requestedDate) {
      const reqMonth = requestedDate.slice(0, 7);
      if (reqMonth && reqMonth !== month) setMonth(reqMonth);
    }
  }, [month, requestedDate]);

  useEffect(() => {
    if (!canViewAll) return;
    if (filters.dateView) { void fetchDaySummary(filters.dateView); return; }
    if (filters.todayAnomaly) void fetchDaySummary(getDateOnly(new Date()));
  }, [canViewAll, fetchDaySummary, filters.dateView, filters.todayAnomaly]);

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

  useEffect(() => {
    void fetchAttendance();
  }, [fetchAttendance]);

  useAttendanceRefresh(() => {
    void fetchAttendance(true);
  }, canViewAll || !!personalData?.employee?.id);

  // — Handlers —
  const handleSync = async () => {
    if (!canManage) return;
    setSyncing(true);
    setSyncMessage(null);
    if (syncMsgTimer.current) clearTimeout(syncMsgTimer.current);
    try {
      await attendanceApi.syncAll();
      await fetchAttendance(true);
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

  const resetMonth = () => {
    setMonth((m) => m); // keep month
    setFilters(defaultFilters);
    setDaySummaryData(null);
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
        subtitle={canViewAll ? `Bảng công · ${formatMonthLabel(month)}` : selectedEmployeeName}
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
              {canExport && (
                <button className={styles.btnExport} onClick={handleExport}>📥 Xuất Excel</button>
              )}
            </div>
          ) : undefined
        }
      />

      <div className={styles.page}>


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

          {canViewAll && (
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

          {canViewAll && managerData && (
            <select className={styles.filterWeek} value={filters.week ?? ''} onChange={(e) => setFilters((f) => ({ ...f, week: e.target.value ? Number(e.target.value) : null }))}>
              <option value="">Tất cả tuần</option>
              {getWeekRanges(managerData.daysInMonth).map((w, i) => <option key={i} value={i + 1}>{w.label}</option>)}
            </select>
          )}



          {canViewAll && (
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



          {canViewAll && (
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



        {activeLoading && <div className={styles.loading}><div className={styles.spinner} /><span>Đang tải...</span></div>}
        {error && <div className={styles.error}>⚠️ {error}</div>}

        {/* Manager: day-summary view */}
        {canViewAll && (filters.dateView || filters.todayAnomaly) && (
          <DaySummaryView filters={filters} loading={loadingDaySummary} data={daySummaryData} />
        )}



        {/* Manager: timesheet table */}
        {!activeLoading && canViewAll && managerData && !filters.dateView && !filters.todayAnomaly && (
          <TimesheetTable
            {...timesheetCommonProps}
            data={managerData}
            quickNavSlot={renderQuickNav('Bảng công')}
            onCellClick={setSelectedCell}
          />
        )}

        {/* Employee: timesheet */}
        {!activeLoading && !canViewAll && personalTimesheetData && (
          <TimesheetTable
            {...timesheetCommonProps}
            data={personalTimesheetData}
            quickNavSlot={renderQuickNav('Bảng công')}
            onCellClick={setSelectedCell}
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
        canEdit={canManage}
        onSaved={() => fetchAttendance(true)}
        onClose={() => setSelectedCell(null)}
      />
    </>
  );
}
