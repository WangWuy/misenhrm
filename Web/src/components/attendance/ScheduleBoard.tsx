'use client';

import { useEffect, useRef } from 'react';
import { ScheduleBoardData, ScheduleBoardSelection } from './schedule-board.types';
import styles from './ScheduleBoard.module.scss';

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

function getScheduleColor(scheduleId: number | null): string {
  if (!scheduleId) return '#94a3b8';
  return SHIFT_COLORS[scheduleId % SHIFT_COLORS.length] || SHIFT_COLORS[0];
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
  focusEmployeeId: number | null;
  selectedSource: ScheduleBoardSelection | null;
  targetDates: Set<string>;
  copyMode: boolean;
  scrollHandlers: ScrollHandlers;
  onSelectSource: (selection: ScheduleBoardSelection) => void;
  onToggleTarget: (selection: ScheduleBoardSelection) => void;
}

export function ScheduleBoard({
  data,
  focusEmployeeId,
  selectedSource,
  targetDates,
  copyMode,
  scrollHandlers,
  onSelectSource,
  onToggleTarget,
}: Props) {
  const rowRefs = useRef<Record<number, HTMLTableRowElement | null>>({});

  useEffect(() => {
    if (!focusEmployeeId) return;
    rowRefs.current[focusEmployeeId]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  }, [focusEmployeeId]);

  return (
    <div className={styles.wrapper}>
      <div className={styles.scroll} {...scrollHandlers}>
        <table className={styles.grid}>
          <thead>
            <tr>
              <th className={styles.stickyCol}>Nhân viên</th>
              {Array.from({ length: data.daysInMonth }, (_, index) => (
                <th key={`head-${index + 1}`} className={styles.dayCol}>
                  {index + 1}
                </th>
              ))}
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
                    <span className={styles.employeeName}>{row.employee.fullName}</span>
                    {row.employee.employeeCode && (
                      <span className={styles.employeeCode}>{row.employee.employeeCode}</span>
                    )}
                  </div>
                </td>
                {row.days.map((day) => {
                  const color = getScheduleColor(day.workScheduleId);
                  const isSource = selectedSource?.employeeId === row.employee.id && selectedSource.day.date === day.date;
                  const isTarget = selectedSource?.employeeId === row.employee.id && targetDates.has(day.date);
                  const isSelectableTarget = copyMode && selectedSource?.employeeId === row.employee.id && selectedSource.day.date !== day.date;
                  const cellStyle = !day.isEmploymentDay
                    ? undefined
                    : day.source === 'default'
                      ? undefined
                      : {
                          borderColor: `${color}55`,
                          background: day.source === 'override' ? `${color}1a` : `${color}10`,
                        };

                  return (
                    <td key={day.date} className={styles.dayCellWrap}>
                      <button
                        type="button"
                        className={[
                          styles.dayCell,
                          !day.isEmploymentDay ? styles.dayCellInactive : '',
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

                          if (copyMode && selectedSource && selectedSource.employeeId === row.employee.id && selectedSource.day.date !== day.date) {
                            onToggleTarget(selection);
                            return;
                          }

                          onSelectSource(selection);
                        }}
                        style={cellStyle}
                        title={!day.isEmploymentDay
                          ? 'Ngoài thời gian làm việc'
                          : `${day.workScheduleName || 'Mặc định'} · ${day.effectiveStartTime || '--:--'}-${day.effectiveEndTime || '--:--'}`}
                      >
                        {!day.isEmploymentDay ? (
                          <span className={styles.inactiveLabel}>Ngoài kỳ</span>
                        ) : (
                          <>
                            <span className={styles.scheduleName}>{day.workScheduleName || 'Mặc định'}</span>
                            <span className={styles.scheduleTime}>
                              {day.effectiveStartTime || '--:--'}-{day.effectiveEndTime || '--:--'}
                            </span>
                            {day.source === 'override' && <span className={styles.badge}>Tùy chỉnh</span>}
                            {isTarget && <span className={styles.targetBadge}>Đích</span>}
                            {isSource && <span className={styles.sourceBadge}>Nguồn</span>}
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
                <td className={styles.empty} colSpan={data.daysInMonth + 1}>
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
