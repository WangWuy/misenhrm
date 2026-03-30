'use client';

import styles from './ScheduleTimelineEditor.module.scss';

const TOTAL_SLOTS = 96;

function timeToSlot(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return Math.max(0, Math.min(TOTAL_SLOTS, hours * 4 + Math.floor(minutes / 15)));
}

function slotToTime(slot: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_SLOTS, slot));
  const hours = Math.floor(clamped / 4);
  const minutes = (clamped % 4) * 15;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

interface Props {
  startTime: string;
  endTime: string;
  templateStartTime: string;
  templateEndTime: string;
  disabled?: boolean;
  onChange: (next: { startTime: string; endTime: string }) => void;
}

export function ScheduleTimelineEditor({
  startTime,
  endTime,
  templateStartTime,
  templateEndTime,
  disabled = false,
  onChange,
}: Props) {
  const startSlot = timeToSlot(startTime);
  const endSlot = timeToSlot(endTime);

  const handleStartChange = (nextSlot: number) => {
    const safeSlot = Math.min(nextSlot, endSlot - 1);
    onChange({ startTime: slotToTime(safeSlot), endTime });
  };

  const handleEndChange = (nextSlot: number) => {
    const safeSlot = Math.max(nextSlot, startSlot + 1);
    onChange({ startTime, endTime: slotToTime(safeSlot) });
  };

  return (
    <div className={styles.editor}>
      <div className={styles.header}>
        <div>
          <p className={styles.label}>Khung giờ làm việc trong ngày</p>
          <p className={styles.value}>{startTime} - {endTime}</p>
        </div>
        <button
          type="button"
          className={styles.resetBtn}
          onClick={() => onChange({ startTime: templateStartTime, endTime: templateEndTime })}
          disabled={disabled}
        >
          Trở về giờ ca mẫu
        </button>
      </div>

      <div className={styles.scroller}>
        <div className={styles.timeline}>
          <div className={styles.rail}>
            {Array.from({ length: TOTAL_SLOTS + 1 }, (_, index) => (
              <span
                key={`tick-${index}`}
                className={`${styles.tick} ${index % 4 === 0 ? styles.tickMajor : ''}`}
                style={{ left: `${(index / TOTAL_SLOTS) * 100}%` }}
              />
            ))}

            {Array.from({ length: 25 }, (_, index) => (
              <span
                key={`label-${index}`}
                className={styles.hourLabel}
                style={{ left: `${(index / 24) * 100}%` }}
              >
                {String(index).padStart(2, '0')}:00
              </span>
            ))}

            <div
              className={styles.selection}
              style={{
                left: `${(startSlot / TOTAL_SLOTS) * 100}%`,
                width: `${((endSlot - startSlot) / TOTAL_SLOTS) * 100}%`,
              }}
            />

            <input
              aria-label="Giờ bắt đầu"
              className={`${styles.range} ${styles.rangeStart}`}
              disabled={disabled}
              max={TOTAL_SLOTS - 1}
              min={0}
              onChange={(event) => handleStartChange(Number(event.target.value))}
              step={1}
              type="range"
              value={startSlot}
            />

            <input
              aria-label="Giờ kết thúc"
              className={`${styles.range} ${styles.rangeEnd}`}
              disabled={disabled}
              max={TOTAL_SLOTS}
              min={1}
              onChange={(event) => handleEndChange(Number(event.target.value))}
              step={1}
              type="range"
              value={endSlot}
            />
          </div>
        </div>
      </div>

      <p className={styles.hint}>
        Mỗi nấc là 15 phút. Ca mẫu hiện tại: {templateStartTime} - {templateEndTime}.
      </p>
    </div>
  );
}
