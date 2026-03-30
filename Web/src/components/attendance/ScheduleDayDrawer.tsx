'use client';

import { useMemo, useState } from 'react';
import { ScheduleTimelineEditor } from './ScheduleTimelineEditor';
import { ScheduleBoardSelection, WorkScheduleOption } from './schedule-board.types';
import styles from './ScheduleDayDrawer.module.scss';

export interface ScheduleDayDraft {
  workScheduleId: number;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
}

interface Props {
  open: boolean;
  selection: ScheduleBoardSelection | null;
  schedules: WorkScheduleOption[];
  copyMode: boolean;
  targetCount: number;
  saving: boolean;
  onClose: () => void;
  onToggleCopyMode: () => void;
  onSaveDay: (draft: ScheduleDayDraft) => void;
  onApplyToTargets: (draft: ScheduleDayDraft) => void;
  onResetToDefault: () => void;
}

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function ScheduleDayDrawer({
  open,
  selection,
  schedules,
  copyMode,
  targetCount,
  saving,
  onClose,
  onToggleCopyMode,
  onSaveDay,
  onApplyToTargets,
  onResetToDefault,
}: Props) {
  const initialSchedule = selection
    ? schedules.find((schedule) => schedule.id === selection.day.workScheduleId) || schedules[0] || null
    : schedules[0] || null;
  const [selectedScheduleId, setSelectedScheduleId] = useState<number | null>(initialSchedule?.id ?? null);
  const [startTime, setStartTime] = useState(selection?.day.effectiveStartTime || initialSchedule?.startTime || '08:00');
  const [endTime, setEndTime] = useState(selection?.day.effectiveEndTime || initialSchedule?.endTime || '17:00');

  const selectedSchedule = useMemo(
    () => schedules.find((schedule) => schedule.id === selectedScheduleId) || initialSchedule,
    [initialSchedule, schedules, selectedScheduleId]
  );

  if (!open || !selection || !selectedSchedule) {
    return null;
  }

  const draft: ScheduleDayDraft = {
    workScheduleId: selectedSchedule.id,
    overrideStartTime: startTime !== selectedSchedule.startTime ? startTime : null,
    overrideEndTime: endTime !== selectedSchedule.endTime ? endTime : null,
  };

  return (
    <div className={styles.drawer}>
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Lịch làm trong ngày</p>
          <h3 className={styles.title}>{selection.employeeName}</h3>
          <p className={styles.subtitle}>{formatDate(selection.day.date)}</p>
        </div>
        <button type="button" className={styles.closeBtn} onClick={onClose}>
          Đóng
        </button>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <div className={styles.cardHeading}>
            <h4 className={styles.cardTitle}>Ca mẫu</h4>
            {selection.day.source === 'override' && <span className={styles.badge}>Tùy chỉnh</span>}
          </div>

          <label className={styles.field}>
            <span>Chọn ca làm việc</span>
            <select
              className={styles.select}
              value={selectedSchedule.id}
              onChange={(event) => {
                const nextId = Number(event.target.value);
                const nextSchedule = schedules.find((schedule) => schedule.id === nextId);
                setSelectedScheduleId(nextId);
                if (nextSchedule) {
                  setStartTime(nextSchedule.startTime);
                  setEndTime(nextSchedule.endTime);
                }
              }}
            >
              {schedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {schedule.name} ({schedule.startTime} - {schedule.endTime})
                </option>
              ))}
            </select>
          </label>

          <div className={styles.metaList}>
            <div className={styles.metaItem}>
              <span>Nghỉ trưa</span>
              <strong>
                {selectedSchedule.lunchStart && selectedSchedule.lunchEnd
                  ? `${selectedSchedule.lunchStart} - ${selectedSchedule.lunchEnd}`
                  : 'Không có'}
              </strong>
            </div>
            <div className={styles.metaItem}>
              <span>Linh động vào</span>
              <strong>{selectedSchedule.graceMinutes} phút</strong>
            </div>
            <div className={styles.metaItem}>
              <span>Linh động ra</span>
              <strong>{selectedSchedule.checkoutGraceMinutes} phút</strong>
            </div>
            <div className={styles.metaItem}>
              <span>Nhắc thiếu checkout</span>
              <strong>
                {selectedSchedule.missingCheckoutReminderEnabled
                  ? selectedSchedule.missingCheckoutReminderTime || 'Đang bật'
                  : 'Đang tắt'}
              </strong>
            </div>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHeading}>
            <h4 className={styles.cardTitle}>Thanh kéo thời gian</h4>
            <span className={styles.microCopy}>Snap 15 phút</span>
          </div>

          <ScheduleTimelineEditor
            startTime={startTime}
            endTime={endTime}
            templateEndTime={selectedSchedule.endTime}
            templateStartTime={selectedSchedule.startTime}
            onChange={({ startTime: nextStart, endTime: nextEnd }) => {
              setStartTime(nextStart);
              setEndTime(nextEnd);
            }}
          />
        </section>
      </div>

      <div className={styles.footer}>
        <div className={styles.copyState}>
          <span className={styles.copyLabel}>
            {copyMode
              ? `Đang chọn ${targetCount} ngày đích để dán`
              : 'Có thể copy lịch ngày này sang các ngày khác của cùng nhân viên'}
          </span>
          <button type="button" className={styles.secondaryBtn} onClick={onToggleCopyMode}>
            {copyMode ? 'Dừng chọn ngày đích' : 'Chọn ngày đích'}
          </button>
        </div>

        <div className={styles.actions}>
          <button type="button" className={styles.ghostBtn} onClick={onResetToDefault} disabled={saving}>
            Trả về mặc định
          </button>
          <button type="button" className={styles.secondaryBtn} onClick={() => onSaveDay(draft)} disabled={saving}>
            {saving ? 'Đang lưu...' : 'Lưu ngày này'}
          </button>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => onApplyToTargets(draft)}
            disabled={saving || targetCount === 0}
          >
            {saving ? 'Đang áp dụng...' : `Lưu & áp dụng${targetCount > 0 ? ` (${targetCount + 1} ngày)` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}
