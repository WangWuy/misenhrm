'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import dayjs from 'dayjs';
import { attendanceApi } from '@/services/attendance.service';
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

const STATUS_MAP: Record<number, { label: string; class: string }> = {
  1: { label: '✅ Có mặt', class: 'statusPresent' },
  2: { label: '⏰ Đi trễ', class: 'statusLate' },
  3: { label: '🏃 Về sớm', class: 'statusLate' },
  4: { label: '❌ Vắng mặt', class: 'statusAbsent' },
  5: { label: '⚠️ Thiếu checkout', class: 'statusMissing' },
  6: { label: '🌿 Ngày nghỉ', class: 'statusOff' },
  7: { label: '🛠 Đang làm việc', class: 'statusPresent' }, // WORKING status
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
  return dayjs(iso).format('HH:mm');
}

function formatDuration(minutes: number): string {
  const safe = Math.max(0, minutes);
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} phút`;
  if (mins === 0) return `${hours} tiếng`;
  return `${hours} tiếng ${mins} phút`;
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
  const modalRef = useRef<HTMLDivElement>(null);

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
    return dayjs(iso).format('HH:mm');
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
  const canEditAttendance = canEdit;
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
            <div style={{ marginBottom: 16 }}>
              <span className={`${styles.statusBadge} ${styles[status.class]}`}>
                {status.label}
              </span>
            </div>
          )}

          {error && <div className={styles.error}>{error}</div>}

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
