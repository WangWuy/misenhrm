'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { attendanceApi, shiftAssignmentApi, workScheduleApi } from '@/services/attendance.service';
import { WorkScheduleOption } from './schedule-board.types';
import styles from './DayDetailModal.module.scss';

interface DayDetailModalProps {
  isOpen: boolean;
  employeeId: number | null;
  employeeName: string;
  date: string;
  canEdit?: boolean;
  dayData: {
    checkIn: string | null;
    checkOut: string | null;
    totalMinutes: number | null;
    status: number | null;
  } | null;
  onClose: () => void;
  onSaved?: () => Promise<void> | void;
}

interface ShiftAssignmentDetail {
  date: string;
  assignmentType: 'work' | 'off';
  isDayOff: boolean;
  source: 'assigned' | 'override' | 'off';
  effectiveStartTime: string | null;
  effectiveEndTime: string | null;
  overrideLunchStart: string | null;
  overrideLunchEnd: string | null;
  workSchedule?: {
    id: number;
    name: string;
    startTime: string;
    endTime: string;
    lunchStart: string | null;
    lunchEnd: string | null;
  } | null;
}

interface EffectiveScheduleDisplay {
  assignmentType: 'work' | 'off';
  isDayOff: boolean;
  name: string;
  source: 'default' | 'assigned' | 'override' | 'off';
  startTime: string | null;
  endTime: string | null;
  lunchStart: string | null;
  lunchEnd: string | null;
}

const STATUS_MAP: Record<number, { label: string; class: string }> = {
  1: { label: '✅ Có mặt', class: 'statusPresent' },
  2: { label: '⏰ Đi trễ', class: 'statusLate' },
  3: { label: '🏃 Về sớm', class: 'statusLate' },
  4: { label: '❌ Vắng mặt', class: 'statusAbsent' },
  5: { label: '⚠️ Thiếu checkout', class: 'statusMissing' },
  6: { label: '🌿 Ngày nghỉ', class: 'statusOff' },
};

const SCHEDULE_SOURCE_LABEL: Record<EffectiveScheduleDisplay['source'], string> = {
  default: 'Ca mặc định',
  assigned: 'Ca gán theo lịch',
  override: 'Ca tùy chỉnh',
  off: 'Ngày nghỉ',
};

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function getStatusInfo(status: number | null, date: string): { label: string; class: string } | null {
  if (!status) return null;
  if (status === 5) {
    const isToday = date === getToday();
    return { label: isToday ? '🔄 Chưa checkout' : '⚠️ Thiếu checkout', class: 'statusMissing' };
  }
  return STATUS_MAP[status] ?? null;
}

function toInputTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function timeToMinutes(time: string | null | undefined): number | null {
  if (!time) return null;
  const [hours, minutes] = time.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

function formatDuration(minutes: number): string {
  const safe = Math.max(0, minutes);
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} phút`;
  if (mins === 0) return `${hours} tiếng`;
  return `${hours} tiếng ${mins} phút`;
}

function buildScheduleSummary(schedule: EffectiveScheduleDisplay): {
  firstRange: string;
  secondRange: string | null;
  lunchLabel: string;
  totalLabel: string;
} {
  if (schedule.assignmentType === 'off') {
    return {
      firstRange: 'Nghỉ cả ngày',
      secondRange: null,
      lunchLabel: 'Không áp dụng',
      totalLabel: '0 giờ',
    };
  }

  const start = timeToMinutes(schedule.startTime);
  const end = timeToMinutes(schedule.endTime);
  if (start === null || end === null || end <= start) {
    return {
      firstRange: '--:--',
      secondRange: null,
      lunchLabel: 'Không có',
      totalLabel: '--',
    };
  }

  const lunchStart = timeToMinutes(schedule.lunchStart);
  const lunchEnd = timeToMinutes(schedule.lunchEnd);
  const hasSplitWindow =
    lunchStart !== null
    && lunchEnd !== null
    && lunchStart > start
    && lunchEnd >= lunchStart
    && lunchEnd < end;
  const lunchMinutes = hasSplitWindow ? Math.max(0, lunchEnd - lunchStart) : 0;
  const totalLabel = formatDuration((end - start) - lunchMinutes);

  if (!hasSplitWindow) {
    return {
      firstRange: `${schedule.startTime}-${schedule.endTime}`,
      secondRange: null,
      lunchLabel: schedule.lunchStart && schedule.lunchEnd ? `${schedule.lunchStart}-${schedule.lunchEnd}` : 'Không có',
      totalLabel,
    };
  }

  return {
    firstRange: `${schedule.startTime}-${schedule.lunchStart}`,
    secondRange: `${schedule.lunchEnd}-${schedule.endTime}`,
    lunchLabel: `${schedule.lunchStart}-${schedule.lunchEnd}`,
    totalLabel,
  };
}

export function DayDetailModal({
  isOpen,
  employeeId,
  employeeName,
  date,
  dayData,
  canEdit = false,
  onClose,
  onSaved,
}: DayDetailModalProps) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ checkInTime: '', checkOutTime: '', note: '' });
  const [error, setError] = useState<string | null>(null);
  const [scheduleInfo, setScheduleInfo] = useState<EffectiveScheduleDisplay | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !employeeId || !date) return;
    setScheduleLoading(true);

    Promise.allSettled([
      shiftAssignmentApi.getAssignments(employeeId, date, date),
      workScheduleApi.getAll(),
    ])
      .then(([assignmentResult, scheduleResult]) => {
        const assignments: ShiftAssignmentDetail[] = assignmentResult.status === 'fulfilled'
          ? (assignmentResult.value.data.data || [])
          : [];
        const schedules: WorkScheduleOption[] = scheduleResult.status === 'fulfilled'
          ? (scheduleResult.value.data.data || [])
          : [];

        const assignment = assignments.find((item) => item.date === date) || assignments[0];
        const defaultSchedule = schedules.find((schedule) => schedule.isDefault) || schedules[0] || null;

        if (assignment) {
          if (assignment.assignmentType === 'off') {
            setScheduleInfo({
              assignmentType: 'off',
              isDayOff: true,
              name: 'Ngày nghỉ',
              source: 'off',
              startTime: null,
              endTime: null,
              lunchStart: null,
              lunchEnd: null,
            });
            return;
          }

          setScheduleInfo({
            assignmentType: 'work',
            isDayOff: false,
            name: assignment.workSchedule?.name || defaultSchedule?.name || 'Ca mặc định',
            source: assignment.source || 'assigned',
            startTime: assignment.effectiveStartTime || assignment.workSchedule?.startTime || defaultSchedule?.startTime || '--:--',
            endTime: assignment.effectiveEndTime || assignment.workSchedule?.endTime || defaultSchedule?.endTime || '--:--',
            lunchStart: assignment.overrideLunchStart ?? assignment.workSchedule?.lunchStart ?? defaultSchedule?.lunchStart ?? null,
            lunchEnd: assignment.overrideLunchEnd ?? assignment.workSchedule?.lunchEnd ?? defaultSchedule?.lunchEnd ?? null,
          });
          return;
        }

        if (defaultSchedule) {
          setScheduleInfo({
            assignmentType: 'work',
            isDayOff: false,
            name: defaultSchedule.name,
            source: 'default',
            startTime: defaultSchedule.startTime,
            endTime: defaultSchedule.endTime,
            lunchStart: defaultSchedule.lunchStart,
            lunchEnd: defaultSchedule.lunchEnd,
          });
          return;
        }

        setScheduleInfo(null);
      })
      .catch(() => setScheduleInfo(null))
      .finally(() => setScheduleLoading(false));
  }, [date, employeeId, isOpen]);

  useEffect(() => {
    if (!isOpen || !dayData) return;
    setForm({
      checkInTime: toInputTime(dayData.checkIn),
      checkOutTime: toInputTime(dayData.checkOut),
      note: '',
    });
    setError(null);
  }, [dayData, isOpen]);

  useEffect(() => {
    if (isOpen) modalRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !dayData) return null;

  const formatTime = (iso: string | null) => {
    if (!iso) return '--:--';
    return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  };

  const handleSave = async () => {
    if (!employeeId) return;
    setSaving(true);
    setError(null);

    try {
      await attendanceApi.updateEmployeeRecord(employeeId, date, {
        checkInTime: form.checkInTime || null,
        checkOutTime: form.checkOutTime || null,
        note: form.note.trim(),
      });

      if (onSaved) {
        await onSaved();
      }
      onClose();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'Không thể cập nhật công');
    } finally {
      setSaving(false);
    }
  };

  const status = getStatusInfo(dayData.status, date);
  const scheduleSummary = scheduleInfo ? buildScheduleSummary(scheduleInfo) : null;
  const isDayOff = dayData.status === 6 || scheduleInfo?.assignmentType === 'off';
  const canEditAttendance = canEdit && !isDayOff;
  const dateFormatted = new Date(`${date}T00:00:00`).toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  });

  return (
    <div className={styles.overlay} onClick={onClose} aria-modal="true" role="dialog">
      <div ref={modalRef} className={styles.modal} onClick={(event) => event.stopPropagation()} tabIndex={-1}>
        <div className={styles.header}>
          <div className={styles.headerInfo}>
            <h2 className={styles.title}>{employeeName}</h2>
            <span className={styles.subtitle}>{dateFormatted}</span>
          </div>
          <button onClick={onClose} className={styles.closeBtn} aria-label="Đóng">
            <X />
          </button>
        </div>

        <div className={styles.body}>
          {status && (
            <span className={`${styles.statusBadge} ${styles[status.class]}`}>
              {status.label}
            </span>
          )}

          <div className={styles.sectionTitle}>Lịch làm áp dụng</div>
          {scheduleLoading ? (
            <div className={styles.scheduleFallback}>Đang tải lịch làm...</div>
          ) : scheduleInfo && scheduleSummary ? (
            <div className={styles.scheduleCard}>
              <div className={styles.scheduleHeader}>
                <span className={styles.scheduleName}>{scheduleInfo.name}</span>
                <span className={styles.scheduleSource}>{SCHEDULE_SOURCE_LABEL[scheduleInfo.source]}</span>
              </div>
              <div className={styles.scheduleRanges}>
                <span className={styles.scheduleRange}>{scheduleSummary.firstRange}</span>
                {scheduleSummary.secondRange ? (
                  <span className={styles.scheduleRange}>{scheduleSummary.secondRange}</span>
                ) : (
                  <span className={styles.scheduleRangeMuted}>--</span>
                )}
              </div>
              <div className={styles.scheduleMeta}>
                <span>Nghỉ: {scheduleSummary.lunchLabel}</span>
                <span>Tổng ca: {scheduleSummary.totalLabel}</span>
              </div>
            </div>
          ) : (
            <div className={styles.scheduleFallback}>Không có dữ liệu lịch làm</div>
          )}

          {error && <div className={styles.error}>{error}</div>}
          {canEdit && isDayOff && (
            <div className={styles.notice}>
              Ngày này đang được đánh dấu là ngày nghỉ. Hãy bỏ trạng thái nghỉ trước khi sửa giờ công.
            </div>
          )}

          {!canEditAttendance ? (
            <div className={styles.summaryRow}>
              <div className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Check-in</span>
                <span className={styles.summaryValue}>{formatTime(dayData.checkIn)}</span>
              </div>
              <div className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Check-out</span>
                <span className={styles.summaryValue}>{formatTime(dayData.checkOut)}</span>
              </div>
              <div className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Tổng thời gian</span>
                <span className={styles.summaryValue}>
                  {dayData.totalMinutes !== null ? formatDuration(dayData.totalMinutes) : '--'}
                </span>
              </div>
            </div>
          ) : (
            <div className={styles.summarySingle}>
              <span className={styles.summarySingleLabel}>Tổng thời gian làm</span>
              <strong className={styles.summarySingleValue}>
                {dayData.totalMinutes !== null ? formatDuration(dayData.totalMinutes) : '--'}
              </strong>
            </div>
          )}

          {canEditAttendance && (
            <>
              <div className={styles.sectionTitle}>Sửa giờ công</div>
              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Check-in</span>
                  <input
                    type="time"
                    className={styles.input}
                    value={form.checkInTime}
                    onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()}
                    onChange={(event) => setForm((prev) => ({ ...prev, checkInTime: event.target.value }))}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Check-out</span>
                  <input
                    type="time"
                    className={styles.input}
                    value={form.checkOutTime}
                    onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()}
                    onChange={(event) => setForm((prev) => ({ ...prev, checkOutTime: event.target.value }))}
                  />
                </label>
                <label className={`${styles.field} ${styles.fullWidth}`}>
                  <span className={styles.fieldLabel}>Lý do chỉnh công</span>
                  <textarea
                    className={styles.textarea}
                    rows={3}
                    value={form.note}
                    onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
                    placeholder="Ví dụ: thiết bị không nhận checkout lúc 17:42"
                  />
                </label>
              </div>
            </>
          )}

        </div>

        <div className={styles.footer}>
          <button className={styles.btnClose} onClick={onClose}>
            Đóng
          </button>
          {canEditAttendance && (
            <button className={styles.btnSave} onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu chỉnh công'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
