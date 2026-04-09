'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ScheduleBoardData, ScheduleBoardDay, ScheduleBoardSelection, WorkScheduleOption } from './schedule-board.types';
import { API_BASE_URL } from '@/config';
import styles from './ScheduleBoard.module.scss';

function getAvatarSrc(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('http')) return avatarUrl;
  return `${API_BASE_URL}${avatarUrl}`;
}

const SHIFT_COLORS = [
  '#2563eb',
  '#ea580c',
  '#059669',
  '#dc2626',
  '#0891b2',
  '#65a30d',
  '#ca8a04',
  '#0f766e',
];
const DOW_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function getScheduleColor(scheduleId: number | null): string {
  if (!scheduleId) return '#94a3b8';
  return SHIFT_COLORS[scheduleId % SHIFT_COLORS.length] || SHIFT_COLORS[0];
}

function timeToMinutes(time: string | null | undefined): number | null {
  if (!time) return null;
  const [hours, minutes] = time.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes: number): string {
  const safe = Math.max(0, totalMinutes);
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function formatTotalHours(totalMinutes: number): string {
  const safe = Math.max(0, totalMinutes);
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes} phút`;
  if (minutes === 0) return `${hours} tiếng`;
  return `${hours} tiếng ${minutes} phút`;
}

function getLocalDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function resolveLunchWindow(day: ScheduleBoardDay, schedule: WorkScheduleOption | undefined): {
  lunchStart: string | null;
  lunchEnd: string | null;
} {
  return {
    lunchStart: day.effectiveLunchStart ?? day.overrideLunchStart ?? schedule?.lunchStart ?? null,
    lunchEnd: day.effectiveLunchEnd ?? day.overrideLunchEnd ?? schedule?.lunchEnd ?? null,
  };
}

function buildWorkSummary(day: ScheduleBoardDay, schedule?: WorkScheduleOption | undefined): {
  firstRange: string;
  secondRange: string | null;
  totalLabel: string;
} {
  if (day.isDayOff) {
    return {
      firstRange: 'Nghỉ cả ngày',
      secondRange: null,
      totalLabel: '0 giờ',
    };
  }

  const start = timeToMinutes(day.effectiveStartTime);
  const end = timeToMinutes(day.effectiveEndTime);
  if (start === null || end === null || end <= start) {
    return { firstRange: '--:--', secondRange: null, totalLabel: '--' };
  }

  const { lunchStart: lunchStartRaw, lunchEnd: lunchEndRaw } = resolveLunchWindow(day, schedule);
  const lunchStart = timeToMinutes(lunchStartRaw);
  const lunchEnd = timeToMinutes(lunchEndRaw);
  const hasSplitWindow =
    lunchStart !== null
    && lunchEnd !== null
    && lunchStart > start
    && lunchEnd >= lunchStart
    && lunchEnd < end;
  const lunchBreakMinutes = hasSplitWindow ? Math.max(0, lunchEnd - lunchStart) : 0;

  if (!hasSplitWindow) {
    return {
      firstRange: `${day.effectiveStartTime || minutesToTime(start)}-${day.effectiveEndTime || minutesToTime(end)}`,
      secondRange: null,
      totalLabel: formatTotalHours(end - start),
    };
  }

  return {
    firstRange: `${day.effectiveStartTime || minutesToTime(start)}-${lunchStartRaw || minutesToTime(lunchStart)}`,
    secondRange: `${lunchEndRaw || minutesToTime(lunchEnd)}-${day.effectiveEndTime || minutesToTime(end)}`,
    totalLabel: formatTotalHours((end - start) - lunchBreakMinutes),
  };
}

interface ScrollHandlers {
  ref: React.RefObject<HTMLDivElement | null>;
  onMouseDown: (event: React.MouseEvent<HTMLDivElement>) => void;
  onMouseLeave: () => void;
  onMouseUp: () => void;
  onMouseMove: (event: React.MouseEvent<HTMLDivElement>) => void;
}

interface Props {
  data: ScheduleBoardData;
  schedules: WorkScheduleOption[];
  focusEmployeeId: number | null;
  selectedSource: ScheduleBoardSelection | null;
  targetDates: Set<string>;
  copyMode: boolean;
  scrollHandlers: ScrollHandlers;
  onSelectSource: (selection: ScheduleBoardSelection) => void;
  onToggleTarget: (selection: ScheduleBoardSelection) => void;
}

type DragSelectState = {
  employeeId: number;
  mode: 'add' | 'remove';
  applied: Set<string>;
};

export function ScheduleBoard({
  data,
  schedules,
  focusEmployeeId,
  selectedSource,
  targetDates,
  copyMode,
  scrollHandlers,
  onSelectSource,
  onToggleTarget,
}: Props) {
  const rowRefs = useRef<Record<number, HTMLTableRowElement | null>>({});
  const dragSelectRef = useRef<DragSelectState | null>(null);
  const scheduleById = useMemo(
    () => new Map(schedules.map((schedule) => [schedule.id, schedule])),
    [schedules]
  );
  const headerDays = data.timesheet[0]?.days ?? Array.from({ length: data.daysInMonth }, (_, index) => ({
    date: `${data.month}-${String(index + 1).padStart(2, '0')}`,
  }));
  const todayDate = useMemo(() => getLocalDateOnly(new Date()), []);
  const isViewingCurrentMonth = data.month === todayDate.slice(0, 7);

  useEffect(() => {
    if (!focusEmployeeId) return;
    rowRefs.current[focusEmployeeId]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  }, [focusEmployeeId]);

  const canSelectAsTarget = useCallback((selection: ScheduleBoardSelection) => (
    copyMode
    && !!selectedSource
    && selectedSource.employeeId === selection.employeeId
    && selectedSource.day.date !== selection.day.date
    && selection.day.isEmploymentDay
  ), [copyMode, selectedSource]);

  const applyTargetState = useCallback((selection: ScheduleBoardSelection, shouldSelect: boolean) => {
    const alreadySelected = targetDates.has(selection.day.date);
    if (alreadySelected === shouldSelect) return;
    onToggleTarget(selection);
  }, [onToggleTarget, targetDates]);

  const endDragSelect = useCallback(() => {
    dragSelectRef.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener('pointerup', endDragSelect);
    window.addEventListener('pointercancel', endDragSelect);
    return () => {
      window.removeEventListener('pointerup', endDragSelect);
      window.removeEventListener('pointercancel', endDragSelect);
    };
  }, [endDragSelect]);

  const beginDragSelect = useCallback((selection: ScheduleBoardSelection, event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    if (!canSelectAsTarget(selection)) return;

    event.preventDefault();
    event.stopPropagation();

    const shouldSelect = !targetDates.has(selection.day.date);
    const state: DragSelectState = {
      employeeId: selection.employeeId,
      mode: shouldSelect ? 'add' : 'remove',
      applied: new Set([selection.day.date]),
    };
    dragSelectRef.current = state;
    applyTargetState(selection, shouldSelect);
  }, [applyTargetState, canSelectAsTarget, targetDates]);

  const continueDragSelect = useCallback((selection: ScheduleBoardSelection, event: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragSelectRef.current;
    if (!state) return;
    if (state.employeeId !== selection.employeeId) return;
    if (event.buttons !== 1) return;
    if (!canSelectAsTarget(selection)) return;
    if (state.applied.has(selection.day.date)) return;

    applyTargetState(selection, state.mode === 'add');
    state.applied.add(selection.day.date);
  }, [applyTargetState, canSelectAsTarget]);

  const handleCellClick = useCallback((selection: ScheduleBoardSelection) => {
    if (canSelectAsTarget(selection)) return;
    onSelectSource(selection);
  }, [canSelectAsTarget, onSelectSource]);

  return (
    <div className={styles.wrapper}>
      <div className={styles.scroll} {...scrollHandlers}>
        <table className={styles.grid}>
          <thead>
            <tr>
              <th className={styles.stickyCol}>Nhân viên</th>
              {headerDays.map((day, index) => {
                const [yearPart, monthPart, dayPart] = day.date.split('-').map(Number);
                const dayNum = dayPart || index + 1;
                const monthParts = data.month.split('-').map(Number);
                const safeYear = Number.isNaN(yearPart) ? monthParts[0] : yearPart;
                const safeMonth = Number.isNaN(monthPart) ? monthParts[1] : monthPart;
                const dow = new Date(safeYear, Math.max(1, safeMonth) - 1, dayNum).getDay();
                const isWeekend = dow === 0 || dow === 6;
                const isToday = isViewingCurrentMonth && day.date === todayDate;

                return (
                  <th
                    key={day.date || `head-${index + 1}`}
                    data-day-col
                    className={[
                      styles.dayCol,
                      isWeekend ? styles.weekend : '',
                      isToday ? styles.dayColToday : '',
                    ].filter(Boolean).join(' ')}
                  >
                    <span className={styles.dayNum}>{String(dayNum).padStart(2, '0')}/{String(safeMonth).padStart(2, '0')}</span>
                    <span className={styles.dayDow}>{DOW_LABELS[dow] ?? ''}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {data.timesheet.map((row) => (
              <tr
                key={row.employee.id}
                ref={(node) => { rowRefs.current[row.employee.id] = node; }}
                className={focusEmployeeId === row.employee.id ? styles.focusRow : ''}
              >
                <td className={styles.stickyCol}>
                  <div className={styles.employeeCell}>
                    <div className={styles.employeeAvatar}>
                      {getAvatarSrc(row.employee.avatarUrl) ? (
                        <img src={getAvatarSrc(row.employee.avatarUrl)!} alt="" className={styles.employeeAvatarImg} />
                      ) : (
                        <span className={styles.employeeAvatarFallback}>{row.employee.fullName.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className={styles.employeeInfo}>
                      <span className={styles.employeeName}>{row.employee.fullName}</span>
                      {row.employee.employeeCode && (
                        <span className={styles.employeeCode}>{row.employee.employeeCode}</span>
                      )}
                    </div>
                  </div>
                </td>
                {row.days.map((day) => {
                  const color = day.isDayOff ? '#64748b' : getScheduleColor(day.workScheduleId);
                  const schedule = day.workScheduleId ? scheduleById.get(day.workScheduleId) : undefined;
                  const isSource = selectedSource?.employeeId === row.employee.id && selectedSource.day.date === day.date;
                  const isTarget = selectedSource?.employeeId === row.employee.id && targetDates.has(day.date);
                  const isSelectableTarget = copyMode && selectedSource?.employeeId === row.employee.id && selectedSource.day.date !== day.date;
                  const isToday = isViewingCurrentMonth && day.date === todayDate;
                  const scheduleLabel = day.isDayOff
                    ? 'Off'
                    : day.source === 'override'
                    ? 'Ca tùy chỉnh'
                    : (day.workScheduleName || schedule?.name || 'Ca mặc định');
                  const workSummary = buildWorkSummary(day, schedule);
                  const cellStyle = !day.isEmploymentDay
                    ? undefined
                    : day.isDayOff
                      ? {
                          borderColor: 'rgba(100, 116, 139, 0.45)',
                          background: 'rgba(226, 232, 240, 0.5)',
                        }
                    : day.source === 'default'
                      ? undefined
                      : {
                          borderColor: `${color}55`,
                          background: day.source === 'override' ? `${color}1a` : `${color}10`,
                        };

                  return (
                    <td
                      key={day.date}
                      className={[
                        styles.dayCellWrap,
                        isToday ? styles.dayCellWrapToday : '',
                      ].filter(Boolean).join(' ')}
                    >
                      <button
                        type="button"
                        className={[
                          styles.dayCell,
                          !day.isEmploymentDay ? styles.dayCellInactive : '',
                          day.isDayOff ? styles.dayCellOff : '',
                          day.source === 'default' ? styles.dayCellDefault : '',
                          day.source === 'assigned' ? styles.dayCellAssigned : '',
                          day.source === 'override' ? styles.dayCellOverride : '',
                          isSource ? styles.dayCellSource : '',
                          isTarget ? styles.dayCellTarget : '',
                          isSelectableTarget ? styles.dayCellSelectable : '',
                        ].filter(Boolean).join(' ')}
                        disabled={!day.isEmploymentDay}
                        onClick={() => {
                          const selection: ScheduleBoardSelection = {
                            employeeId: row.employee.id,
                            employeeName: row.employee.fullName,
                            day,
                          };
                          handleCellClick(selection);
                        }}
                        onPointerDown={(event) => {
                          const selection: ScheduleBoardSelection = {
                            employeeId: row.employee.id,
                            employeeName: row.employee.fullName,
                            day,
                          };
                          beginDragSelect(selection, event);
                        }}
                        onPointerEnter={(event) => {
                          const selection: ScheduleBoardSelection = {
                            employeeId: row.employee.id,
                            employeeName: row.employee.fullName,
                            day,
                          };
                          continueDragSelect(selection, event);
                        }}
                        style={cellStyle}
                        title={!day.isEmploymentDay
                          ? 'Ngoài thời gian làm việc'
                          : day.isDayOff
                            ? 'Ngày nghỉ cả ngày'
                          : `${scheduleLabel} · ${workSummary.firstRange}${workSummary.secondRange ? ` / ${workSummary.secondRange}` : ''} · ${workSummary.totalLabel}`}
                      >
                        {!day.isEmploymentDay ? (
                          <span className={styles.inactiveLabel}>Ngoài kỳ</span>
                        ) : (
                          <>
                            <span className={styles.scheduleName}>{scheduleLabel}</span>
                            <span className={styles.scheduleTime}>
                              {workSummary.firstRange}
                            </span>
                            {workSummary.secondRange && (
                              <span className={styles.scheduleTime}>{workSummary.secondRange}</span>
                            )}
                            <span className={styles.scheduleTotal}>{workSummary.totalLabel}</span>
                          </>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}

            {data.timesheet.length === 0 && (
              <tr>
                <td className={styles.empty} colSpan={headerDays.length + 1}>
                  Không có nhân viên phù hợp với bộ lọc hiện tại
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
