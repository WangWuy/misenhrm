'use client';

import { ReactNode, useCallback } from 'react';
import type { AttendanceFilters, TimesheetData } from '../attendance.types';
import {
  DOW_LABELS,
  formatMinutes,
  formatTime,
  getAvatarSrc,
  getWeekRanges,
  STATUS_COLORS,
} from '../attendance.utils';
import styles from '../page.module.scss';

interface Props {
  data: TimesheetData;
  filters: AttendanceFilters;
  todayDate: string;
  isViewingCurrentMonth: boolean;
  todayDayNum: number | null;
  scrollHandlers: {
    ref: React.RefObject<HTMLDivElement | null>;
    onMouseDown: (e: React.MouseEvent) => void;
    onMouseLeave: () => void;
    onMouseUp: () => void;
    onMouseMove: (e: React.MouseEvent) => void;
  };
  quickNavSlot?: ReactNode;
  onCellClick?: (params: { employeeId: number; employeeName: string; date: string; dayData: import('../attendance.types').TimesheetDay }) => void;
  onShiftLinkClick?: (employeeId: number) => void;
  title?: string;
}

export function TimesheetTable({
  data,
  filters,
  todayDate,
  isViewingCurrentMonth,
  todayDayNum,
  scrollHandlers,
  quickNavSlot,
  onCellClick,
  onShiftLinkClick,
  title = 'Bảng công theo tháng',
}: Props) {
  const weekRanges = getWeekRanges(data.daysInMonth);
  const activeWeekRange = filters.week ? weekRanges[filters.week - 1] : null;

  const isDayVisible = useCallback((dayNum: number) => {
    if (!activeWeekRange) return true;
    return dayNum >= activeWeekRange.start && dayNum <= activeWeekRange.end;
  }, [activeWeekRange]);

  const [yr, mo] = data.month.split('-').map(Number);

  return (
    <div className={styles.gridWrapper}>
      <div className={styles.tableNavHeader}>
        <h3 className={styles.tableNavTitle}>{title}</h3>
        {quickNavSlot}
      </div>
      <div className={styles.gridScroll} {...scrollHandlers}>
        <table className={styles.grid}>
          <thead>
            <tr>
              <th className={styles.stickyCol}>Nhân viên</th>
              {Array.from({ length: data.daysInMonth }, (_, i) => {
                const dayNum = i + 1;
                if (!isDayVisible(dayNum)) return null;
                const dow = new Date(yr, mo - 1, dayNum).getDay();
                const isWeekend = dow === 0 || dow === 6;
                const isToday = todayDayNum === dayNum;
                return (
                  <th
                    key={i}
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
            {data.timesheet.map((row) => {
              const visibleDays = activeWeekRange
                ? row.days.filter((d) => { const n = Number(d.date.split('-')[2]); return n >= activeWeekRange.start && n <= activeWeekRange.end; })
                : row.days;
              const presentDays = visibleDays.filter((d) => d.status === 1 || d.status === 2).length;
              const totalMinutes = visibleDays.reduce((s, d) => s + (d.totalMinutes ?? 0), 0);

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
                        {row.employee.employeeCode && <span className={styles.empCode}>{row.employee.employeeCode}</span>}
                      </div>
                      {onShiftLinkClick && (
                        <button
                          id={`btn-shifts-${row.employee.id}`}
                          className={styles.btnShiftLink}
                          onClick={(e) => { e.stopPropagation(); onShiftLinkClick(row.employee.id); }}
                          title="Xem / xếp ca"
                        >
                          📅
                        </button>
                      )}
                    </div>
                  </td>

                  {row.days.map((day) => {
                    const dayNum = Number(day.date.split('-')[2]);
                    if (!isDayVisible(dayNum)) return null;

                    const hasData = !!day.checkIn || !!day.checkOut || day.totalMinutes !== null;
                    const isDayOff = day.status === 6;
                    const isFuture = day.status !== null && day.date > todayDate;
                    const showNoData = day.status !== null && day.date <= todayDate && !hasData && !isDayOff;
                    const isInteractive = hasData || showNoData || isDayOff;
                    const colors = !isFuture && day.status ? STATUS_COLORS[day.status] : null;
                    const isToday = isViewingCurrentMonth && day.date === todayDate;

                    return (
                      <td
                        key={day.date}
                        className={[
                          styles.dayCell,
                          isInteractive ? styles.dayCellClickable : '',
                          isToday ? styles.dayCellToday : '',
                        ].filter(Boolean).join(' ')}
                        style={{ background: colors?.bg ?? '', color: colors?.text ?? '' }}
                        onClick={() => {
                          if (!isInteractive || !onCellClick) return;
                          onCellClick({ employeeId: row.employee.id, employeeName: row.employee.fullName, date: day.date, dayData: day });
                        }}
                      >
                        {hasData ? (
                          <div className={styles.dayCellContent}>
                            <span className={styles.dayCellTime}>{formatTime(day.checkIn)}–{day.checkOut ? formatTime(day.checkOut) : '??'}</span>
                            <span className={styles.dayCellHours}>{formatMinutes(day.totalMinutes)}</span>
                          </div>
                        ) : isFuture ? (
                          <span className={styles.dayCellPlaceholder}>-</span>
                        ) : isDayOff ? (
                          <span className={styles.dayCellNoData}>Ngày nghỉ</span>
                        ) : showNoData ? (
                          <span className={styles.dayCellNoData}>Chưa chấm công</span>
                        ) : null}
                      </td>
                    );
                  })}

                  <td className={`${styles.summaryCell} ${styles.summaryCellDays}`}>{presentDays}</td>
                  <td className={`${styles.summaryCell} ${styles.summaryCellTime}`}>{formatMinutes(totalMinutes)}</td>
                </tr>
              );
            })}
            {data.timesheet.length === 0 && (
              <tr>
                <td colSpan={data.daysInMonth + 3} className={styles.empty}>
                  Chưa có dữ liệu chấm công tháng này
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
