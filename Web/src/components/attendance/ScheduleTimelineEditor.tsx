'use client';

import { type CSSProperties, useCallback, useMemo, useRef } from 'react';
import styles from './ScheduleTimelineEditor.module.scss';

const TOTAL_SLOTS = 96; // 24h × 4 (15-phút / slot)
const MIN_GAP = 1;      // tối thiểu 1 slot = 15 phút giữa 2 handle
const LUNCH_COLLAPSE_GAP = 0; // chạm hẳn (0 phút) mới coi như dính nhau

function timeToSlot(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return Math.max(0, Math.min(TOTAL_SLOTS, h * 4 + Math.round(m / 15)));
}

function slotToTime(slot: number): string {
  const s = Math.max(0, Math.min(TOTAL_SLOTS, slot));
  return `${String(Math.floor(s / 4)).padStart(2, '0')}:${String((s % 4) * 15).padStart(2, '0')}`;
}

function pct(slot: number) {
  return `${(slot / TOTAL_SLOTS) * 100}%`;
}

function formatDuration(minutes: number): string {
  const safe = Math.max(0, minutes);
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;

  if (hours === 0) return `${mins} phút`;
  if (mins === 0) return `${hours} tiếng`;
  return `${hours} tiếng ${mins} phút`;
}

type Handle = 'start' | 'lunchStart' | 'lunchEnd' | 'end';

interface Values {
  startTime: string;
  endTime: string;
  lunchStart: string | null;
  lunchEnd: string | null;
}

interface Props extends Values {
  templateStartTime: string;
  templateEndTime: string;
  templateLunchStart: string | null;
  templateLunchEnd: string | null;
  disabled?: boolean;
  onChange: (next: Values) => void;
}

export function ScheduleTimelineEditor({
  startTime,
  endTime,
  lunchStart,
  lunchEnd,
  templateStartTime,
  templateEndTime,
  templateLunchStart,
  templateLunchEnd,
  disabled = false,
  onChange,
}: Props) {
  const railRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<Handle | null>(null);
  const lunchStartSlot = lunchStart !== null ? timeToSlot(lunchStart) : null;
  const lunchEndSlot = lunchEnd !== null ? timeToSlot(lunchEnd) : null;
  const hasLunchHandles = lunchStartSlot !== null && lunchEndSlot !== null;
  const hasLunch = hasLunchHandles && lunchEndSlot > lunchStartSlot;
  const lunchCollapsed = hasLunchHandles && !hasLunch;

  const slots = useMemo(() => ({
    start: timeToSlot(startTime),
    end: timeToSlot(endTime),
    lunchStart: hasLunch ? lunchStartSlot : null,
    lunchEnd: hasLunch ? lunchEndSlot : null,
  }), [endTime, hasLunch, lunchEndSlot, lunchStartSlot, startTime]);

  // Convert pointer X → slot (snapped to 15-phút grid)
  const pointerToSlot = useCallback((clientX: number): number => {
    const rail = railRef.current;
    if (!rail) return 0;
    const { left, width } = rail.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - left) / width));
    return Math.round(ratio * TOTAL_SLOTS);
  }, []);

  const emit = useCallback(
    (patch: Partial<Values>) => {
      onChange({ startTime, endTime, lunchStart, lunchEnd, ...patch });
    },
    [onChange, startTime, endTime, lunchStart, lunchEnd],
  );

  const applyDrag = useCallback(
    (handle: Handle, raw: number) => {
      const s = slots;
      switch (handle) {
        case 'start': {
          const max = hasLunch ? lunchStartSlot! - MIN_GAP : s.end - MIN_GAP;
          emit({ startTime: slotToTime(Math.max(0, Math.min(raw, max))) });
          break;
        }
        case 'lunchStart': {
          if (!hasLunchHandles) break;
          const currentLunchEnd = lunchEndSlot!;
          if (raw >= currentLunchEnd - LUNCH_COLLAPSE_GAP) {
            const collapsed = slotToTime(currentLunchEnd);
            emit({ lunchStart: collapsed, lunchEnd: collapsed });
            break;
          }
          const clamped = Math.max(s.start + MIN_GAP, Math.min(raw, currentLunchEnd - MIN_GAP));
          emit({ lunchStart: slotToTime(clamped) });
          break;
        }
        case 'lunchEnd': {
          if (!hasLunchHandles) break;
          const currentLunchStart = lunchStartSlot!;
          if (raw <= currentLunchStart + LUNCH_COLLAPSE_GAP) {
            const collapsed = slotToTime(currentLunchStart);
            emit({ lunchStart: collapsed, lunchEnd: collapsed });
            break;
          }
          const clamped = Math.max(currentLunchStart + MIN_GAP, Math.min(raw, s.end - MIN_GAP));
          emit({ lunchEnd: slotToTime(clamped) });
          break;
        }
        case 'end': {
          const min = hasLunch ? lunchEndSlot! + MIN_GAP : s.start + MIN_GAP;
          emit({ endTime: slotToTime(Math.max(min, Math.min(raw, TOTAL_SLOTS))) });
          break;
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [emit, hasLunch, hasLunchHandles, lunchEndSlot, lunchStartSlot, slots.start, slots.end],
  );

  // Pointer events — attach to document so drag doesn't break when leaving rail
  const startDrag = useCallback(
    (handle: Handle) => (e: React.PointerEvent) => {
      if (disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragging.current = handle;
    },
    [disabled],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current) return;
      applyDrag(dragging.current, pointerToSlot(e.clientX));
    },
    [applyDrag, pointerToSlot],
  );

  const onPointerUp = useCallback(() => {
    dragging.current = null;
  }, []);

  // Click on rail to move nearest handle
  const onRailClick = useCallback(
    (e: React.MouseEvent) => {
      if (disabled || dragging.current) return;
      // Ignore if clicking directly on a thumb
      if ((e.target as HTMLElement).dataset.thumb) return;
      const clicked = pointerToSlot(e.clientX);
      const candidates: [Handle, number][] = [
        ['start', Math.abs(clicked - slots.start)],
        ['end', Math.abs(clicked - slots.end)],
      ];
      if (hasLunchHandles) candidates.push(['lunchStart', Math.abs(clicked - lunchStartSlot!)]);
      if (hasLunchHandles) candidates.push(['lunchEnd', Math.abs(clicked - lunchEndSlot!)]);
      const nearest = candidates.reduce((a, b) => (a[1] <= b[1] ? a : b))[0];
      applyDrag(nearest, clicked);
    },
    [disabled, applyDrag, hasLunchHandles, lunchEndSlot, lunchStartSlot, pointerToSlot, slots.end, slots.start],
  );

  const workStart = slots.start;
  const workEnd = hasLunch ? slots.lunchStart! : slots.end;
  const afternoonStart = hasLunch ? slots.lunchEnd! : null;
  const breakMinutes = hasLunch ? Math.max(0, slots.lunchEnd! - slots.lunchStart!) * 15 : 0;
  const workMinutes = Math.max(0, (slots.end - slots.start) * 15 - breakMinutes);
  const guideSlots = Array.from({ length: TOTAL_SLOTS + 1 }, (_, i) => i);
  const hours = Array.from({ length: 25 }, (_, i) => ({
    label: String(i).padStart(2, '0'),
    slot: i * 4,
    isOdd: i % 2 === 1,
  }));

  return (
    <div className={styles.editor}>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <p className={styles.label}>Khung giờ làm việc trong ngày</p>
          <p className={styles.value}>
            {startTime}
            {' – '}
            {hasLunch ? lunchStart : endTime}
            {hasLunch && <span className={styles.lunchBadge}> · nghỉ {lunchStart}–{lunchEnd} · </span>}
            {hasLunch && `${lunchEnd} – ${endTime}`}
          </p>
          <p className={styles.summary}>
            Làm việc: {formatDuration(workMinutes)} · Nghỉ: {formatDuration(breakMinutes)}
          </p>
        </div>
        <button
          type="button"
          className={styles.resetBtn}
          disabled={disabled}
          onClick={() =>
            onChange({
              startTime: templateStartTime,
              endTime: templateEndTime,
              lunchStart: templateLunchStart,
              lunchEnd: templateLunchEnd,
            })
          }
        >
          Trở về giờ ca mẫu
        </button>
      </div>

      {/* Timeline */}
      <div className={styles.scroller}>
        <div className={styles.timeline}>
          <div className={styles.axis} aria-hidden="true">
            {hours.map(({ label, slot, isOdd }) => (
              <span
                key={label}
                className={`${styles.hourLabel} ${isOdd ? styles.hourLabelOdd : ''}`}
                style={{ left: pct(slot) }}
              >
                {label}
              </span>
            ))}

            <div className={styles.tickRow}>
              {guideSlots.map((slot) => (
                <span
                  key={`tick-${slot}`}
                  className={slot % 4 === 0 ? styles.tickMajor : styles.tickMinor}
                  style={{ left: pct(slot) }}
                />
              ))}
            </div>
          </div>

          <div className={styles.trackPanel}>
            <div
              ref={railRef}
              className={`${styles.track} ${disabled ? styles.trackDisabled : ''}`}
              onClick={onRailClick}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {guideSlots.map((slot) => (
                <span
                  key={`guide-${slot}`}
                  className={slot % 4 === 0 ? styles.trackGuideMajor : styles.trackGuideMinor}
                  style={{ left: pct(slot) }}
                />
              ))}

              <div className={styles.band} style={{ left: pct(workStart), width: pct(workEnd - workStart) }} />
              <div className={styles.bandFill} style={{ left: pct(workStart), width: pct(workEnd - workStart) }} />

              {hasLunch && (
                <div
                  className={styles.lunchBand}
                  style={{ left: pct(slots.lunchStart!), width: pct(slots.lunchEnd! - slots.lunchStart!) }}
                />
              )}

              {afternoonStart !== null && (
                <>
                  <div className={styles.band} style={{ left: pct(afternoonStart), width: pct(slots.end - afternoonStart) }} />
                  <div className={styles.bandFill} style={{ left: pct(afternoonStart), width: pct(slots.end - afternoonStart) }} />
                </>
              )}

              <Thumb
                slot={slots.start}
                valueText={startTime}
                kind="work"
                handle="start"
                onPointerDown={startDrag('start')}
                disabled={disabled}
              />
              {hasLunchHandles && (
                <>
                  <Thumb
                    slot={lunchStartSlot!}
                    valueText={lunchStart!}
                    kind="lunch"
                    handle="lunchStart"
                    onPointerDown={startDrag('lunchStart')}
                    visualOffset={lunchCollapsed ? -8 : 0}
                    disabled={disabled}
                  />
                  <Thumb
                    slot={lunchEndSlot!}
                    valueText={lunchEnd!}
                    kind="lunch"
                    handle="lunchEnd"
                    onPointerDown={startDrag('lunchEnd')}
                    visualOffset={lunchCollapsed ? 8 : 0}
                    disabled={disabled}
                  />
                </>
              )}
              <Thumb
                slot={slots.end}
                valueText={endTime}
                kind="work"
                handle="end"
                onPointerDown={startDrag('end')}
                disabled={disabled}
              />
            </div>
          </div>
        </div>
      </div>

      <p className={styles.hint}>
        Snap 15 phút · Ca mẫu: {templateStartTime}–{templateEndTime}
        {templateLunchStart && templateLunchEnd ? ` · nghỉ ${templateLunchStart}–${templateLunchEnd}` : ''}
      </p>
    </div>
  );
}

// ── Thumb ──────────────────────────────────────────────────────────────────────
interface ThumbProps {
  slot: number;
  valueText: string;
  kind: 'work' | 'lunch';
  handle: Handle;
  onPointerDown: (e: React.PointerEvent) => void;
  visualOffset?: number;
  disabled: boolean;
}

function Thumb({ slot, valueText, kind, handle, onPointerDown, visualOffset = 0, disabled }: ThumbProps) {
  const thumbStyle = {
    left: pct(slot),
    '--thumb-offset': `${visualOffset}px`,
  } as CSSProperties;

  return (
    <div
      className={`${styles.thumb} ${styles[`thumb_${kind}`]} ${disabled ? styles.thumbDisabled : ''}`}
      style={thumbStyle}
      data-thumb={handle}
      onPointerDown={onPointerDown}
      role="slider"
      aria-label={handle === 'start' ? 'Giờ bắt đầu' : handle === 'end' ? 'Giờ kết thúc' : handle === 'lunchStart' ? 'Bắt đầu nghỉ' : 'Kết thúc nghỉ'}
      aria-valuenow={slot}
      aria-valuemin={0}
      aria-valuemax={TOTAL_SLOTS}
      aria-valuetext={valueText}
      tabIndex={disabled ? -1 : 0}
    />
  );
}
