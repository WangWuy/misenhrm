'use client';

import { useEffect, useState, useCallback } from 'react';
import { shiftAssignmentApi, workScheduleApi } from '@/services/attendance.service';
import styles from './EmployeeShiftCalendar.module.scss';

// ─── Types ───

interface WorkSchedule {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  isDefault: boolean;
}

interface ShiftAssignment {
  id: number;
  date: string;
  assignmentType: 'work' | 'off';
  isDayOff: boolean;
  workScheduleId: number | null;
  effectiveStartTime: string | null;
  effectiveEndTime: string | null;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
  source: 'assigned' | 'override' | 'off';
  workSchedule: WorkSchedule | null;
}

interface DateAssignmentMap {
  [date: string]: ShiftAssignment | null;
}

interface Props {
  employeeId: number;
  canManage?: boolean;
}

// ─── Helpers ───

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function formatMonth(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function buildMonthDates(year: number, month: number): string[] {
  const days = getDaysInMonth(year, month);
  return Array.from({ length: days }, (_, i) => `${formatMonth(year, month)}-${String(i + 1).padStart(2, '0')}`);
}

function getWeekStart(dateStr: string): string {
  const d = new Date(dateStr);
  const day = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - day);
  return d.toISOString().split('T')[0];
}

// Pastel color palette for shift labels (non-purple)
const SHIFT_COLORS = [
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#10b981', // emerald
  '#ef4444', // red
  '#06b6d4', // cyan
  '#8b5cf6', // skipped — but we might have violet, let's replace
  '#f97316', // orange
  '#84cc16', // lime
];

function getShiftColor(scheduleId: number): string {
  return SHIFT_COLORS[scheduleId % SHIFT_COLORS.length] || SHIFT_COLORS[0];
}

// ─── Component ───

export function EmployeeShiftCalendar({ employeeId, canManage = true }: Props) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [schedules, setSchedules] = useState<WorkSchedule[]>([]);
  const [assignments, setAssignments] = useState<DateAssignmentMap>({});
  const [loading, setLoading] = useState(false);
  const [selectedScheduleId, setSelectedScheduleId] = useState<number | null>(null);
  const [selectedAssignmentType, setSelectedAssignmentType] = useState<'work' | 'off'>('work');
  const [bulkDates, setBulkDates] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const monthDates = buildMonthDates(year, month);
  const firstDayOfWeek = new Date(`${formatMonth(year, month)}-01`).getDay();

  // Load schedules
  useEffect(() => {
    workScheduleApi
      .getAll()
      .then((res) => {
        setSchedules(res.data.data || []);
      })
      .catch(() => {
        setSchedules([]);
      });
  }, []);

  // Auto-select first non-default schedule (or default)
  useEffect(() => {
    if (canManage && schedules.length > 0 && !selectedScheduleId) {
      setSelectedScheduleId(schedules[0].id);
    }
  }, [canManage, schedules, selectedScheduleId]);

  // Load assignments for current month
  const loadAssignments = useCallback(async () => {
    setLoading(true);
    const start = `${formatMonth(year, month)}-01`;
    const end = `${formatMonth(year, month)}-${String(getDaysInMonth(year, month)).padStart(2, '0')}`;
    try {
      const res = await shiftAssignmentApi.getAssignments(employeeId, start, end);
      const list: ShiftAssignment[] = res.data.data || [];
      const map: DateAssignmentMap = {};
      for (const a of list) map[a.date] = a;
      setAssignments(map);
    } finally {
      setLoading(false);
    }
  }, [employeeId, year, month]);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  const flash = (type: 'success' | 'error', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 3000);
  };

  // Single day click: assign / remove
  const handleDayClick = async (date: string) => {
    if (!canManage) return;
    if (bulkDates.size > 0) {
      // In bulk mode — toggle selection
      setBulkDates((prev) => {
        const next = new Set(prev);
        if (next.has(date)) {
          next.delete(date);
        } else {
          next.add(date);
        }
        return next;
      });
      return;
    }

    const existing = assignments[date];
    const isSameSelection = selectedAssignmentType === 'off'
      ? existing?.assignmentType === 'off'
      : existing?.assignmentType === 'work' && existing?.workScheduleId === selectedScheduleId;

    try {
      if (existing && isSameSelection) {
        // Remove assignment (revert to default)
        await shiftAssignmentApi.remove(employeeId, date);
      } else {
        if (selectedAssignmentType === 'off') {
          await shiftAssignmentApi.assign(employeeId, { assignmentType: 'off', date });
        } else {
          if (!selectedScheduleId) return;
          await shiftAssignmentApi.assign(employeeId, { assignmentType: 'work', workScheduleId: selectedScheduleId, date });
        }
      }
      await loadAssignments();
    } catch {
      flash('error', 'Lỗi khi cập nhật ca');
    }
  };

  // Bulk assign selected dates
  const handleBulkAssign = async () => {
    if (!canManage) return;
    if ((selectedAssignmentType === 'work' && !selectedScheduleId) || bulkDates.size === 0) return;
    setSaving(true);
    try {
      await shiftAssignmentApi.bulkAssign(employeeId, selectedAssignmentType === 'off'
        ? {
            assignmentType: 'off',
            dates: Array.from(bulkDates),
          }
        : {
            assignmentType: 'work',
            workScheduleId: selectedScheduleId,
            dates: Array.from(bulkDates),
          });
      setBulkDates(new Set());
      await loadAssignments();
      flash('success', selectedAssignmentType === 'off'
        ? `Đã đánh dấu nghỉ cho ${bulkDates.size} ngày`
        : `Đã gán ca cho ${bulkDates.size} ngày`);
    } catch {
      flash('error', 'Lỗi khi gán ca theo đợt');
    } finally {
      setSaving(false);
    }
  };

  // Select entire week for bulk
  const selectWeek = (dateStr: string) => {
    if (!canManage) return;
    const weekStart = getWeekStart(dateStr);
    const weekDates: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      const dStr = d.toISOString().split('T')[0];
      if (monthDates.includes(dStr)) weekDates.push(dStr);
    }
    setBulkDates((prev) => {
      const next = new Set(prev);
      const allSelected = weekDates.every((d) => next.has(d));
      weekDates.forEach((d) => allSelected ? next.delete(d) : next.add(d));
      return next;
    });
  };

  // Navigate month
  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12); }
    else setMonth(m => m - 1);
    setBulkDates(new Set());
  };
  const nextMonth = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1); }
    else setMonth(m => m + 1);
    setBulkDates(new Set());
  };

  return (
    <div className={styles.container}>
      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.monthNav}>
          <button className={styles.navBtn} onClick={prevMonth}>◀</button>
          <span className={styles.monthLabel}>Tháng {month} / {year}</span>
          <button className={styles.navBtn} onClick={nextMonth}>▶</button>
        </div>

        <div className={styles.scheduleSelector}>
          <label className={styles.selectorLabel}>
            {canManage ? 'Chọn lịch để gán:' : 'Danh sách lịch trong tháng:'}
          </label>
          <div className={styles.schedulePills}>
            {schedules.map((s) => (
              <button
                key={s.id}
                id={`shift-pill-${s.id}`}
                className={`${styles.pill} ${selectedAssignmentType === 'work' && selectedScheduleId === s.id ? styles.pillActive : ''}`}
                style={selectedAssignmentType === 'work' && selectedScheduleId === s.id ? { background: getShiftColor(s.id), borderColor: getShiftColor(s.id) } : {}}
                onClick={() => {
                  if (!canManage) return;
                  setSelectedAssignmentType('work');
                  setSelectedScheduleId(s.id);
                }}
                disabled={!canManage}
              >
                {s.name}
                {s.isDefault && <span className={styles.pillDefault}>MĐ</span>}
              </button>
            ))}
            <button
              id="shift-pill-off"
              className={`${styles.pill} ${selectedAssignmentType === 'off' ? styles.pillActiveOff : ''}`}
              onClick={() => {
                if (!canManage) return;
                setSelectedAssignmentType('off');
              }}
              disabled={!canManage}
            >
              Off
              <span className={styles.pillHint}>Ngày nghỉ</span>
            </button>
          </div>
        </div>

        {canManage && bulkDates.size > 0 && (
          <div className={styles.bulkBar}>
            <span className={styles.bulkCount}>Đã chọn {bulkDates.size} ngày</span>
            <button
              id="btn-bulk-assign"
              className={styles.btnBulk}
              onClick={handleBulkAssign}
              disabled={saving || (selectedAssignmentType === 'work' && !selectedScheduleId)}
            >
              {saving ? 'Đang gán...' : selectedAssignmentType === 'off'
                ? `Đánh dấu nghỉ ${bulkDates.size} ngày`
                : `Gán ca cho ${bulkDates.size} ngày`}
            </button>
            <button className={styles.btnClearBulk} onClick={() => setBulkDates(new Set())}>
              Bỏ chọn
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className={`${styles.flash} ${statusMsg.type === 'error' ? styles.flashError : styles.flashSuccess}`}>
          {statusMsg.text}
        </div>
      )}

      {loading ? (
        <div className={styles.loading}><div className={styles.spinner} /></div>
      ) : (
        <div className={styles.calendar}>
          {/* Day headers */}
          {WEEKDAYS.map((d) => (
            <div key={d} className={styles.dayHeader}>{d}</div>
          ))}

          {/* Empty cells before first day */}
          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} className={styles.emptyCell} />
          ))}

          {/* Day cells */}
          {monthDates.map((date) => {
            const assignment = assignments[date];
            const isBulkSelected = bulkDates.has(date);
            const today = new Date().toISOString().split('T')[0];
            const isToday = date === today;
            const dayNum = parseInt(date.split('-')[2], 10);
            const color = assignment?.isDayOff
              ? '#64748b'
              : assignment?.workScheduleId
                ? getShiftColor(assignment.workScheduleId)
                : undefined;

            return (
              <div
                key={date}
                id={`day-${date}`}
                className={`${styles.dayCell} ${isBulkSelected ? styles.dayCellBulk : ''} ${isToday ? styles.dayCellToday : ''} ${!canManage ? styles.dayCellReadonly : ''}`}
                onClick={() => handleDayClick(date)}
                title={canManage ? `${date} — nhấn gán ca, Shift+click chọn tuần` : `${date} — xem lịch ca`}
                onContextMenu={(e) => {
                  if (!canManage) return;
                  e.preventDefault();
                  selectWeek(date);
                }}
              >
                <span className={styles.dayNum}>{dayNum}</span>
                {assignment?.isDayOff ? (
                  <div
                    className={`${styles.shiftTag} ${styles.dayOffTag}`}
                    style={{ background: `${color}18`, border: `1px solid ${color}`, color }}
                  >
                    Off
                    <span className={styles.shiftTime}>Ngày nghỉ</span>
                  </div>
                ) : assignment ? (
                  <div
                    className={styles.shiftTag}
                    style={{ background: `${color}22`, border: `1px solid ${color}`, color }}
                  >
                    {assignment.workSchedule?.name || 'Ca làm'}
                    <span className={styles.shiftTime}>
                      {assignment.effectiveStartTime}–{assignment.effectiveEndTime}
                    </span>
                    {assignment.source === 'override' && (
                      <span className={styles.shiftTime}>Tùy chỉnh</span>
                    )}
                  </div>
                ) : (
                  <span className={styles.defaultHint}>Mặc định</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className={styles.hint}>
        {canManage
          ? '💡 Click vào ô để gán / xoá ca hoặc đánh dấu ngày nghỉ. Chuột phải để chọn cả tuần rồi áp dụng hàng loạt.'
          : '💡 Chế độ chỉ xem lịch làm việc theo tháng.'}
      </p>
    </div>
  );
}
