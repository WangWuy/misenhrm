'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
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

interface RawLog {
  id: number;
  timestamp: string;
  deviceName?: string;
  punchType?: number;
}

const STATUS_MAP: Record<number, { label: string; class: string }> = {
  1: { label: '✅ Có mặt', class: 'statusPresent' },
  2: { label: '⏰ Đi trễ', class: 'statusLate' },
  3: { label: '🏃 Về sớm', class: 'statusLate' },
  4: { label: '❌ Vắng mặt', class: 'statusAbsent' },
  5: { label: '⚠️ Thiếu checkout', class: 'statusMissing' },
  6: { label: '🏖️ Nghỉ phép', class: 'statusPresent' },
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
  const [logs, setLogs] = useState<RawLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ checkInTime: '', checkOutTime: '', note: '' });
  const [error, setError] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !employeeId || !date) return;
    setLoading(true);
    setError(null);

    attendanceApi.getEmployeeLogs(employeeId, date)
      .then((res) => setLogs(res.data.data || []))
      .catch(() => {
        setLogs([]);
        setError('Không thể tải lịch sử quẹt thẻ');
      })
      .finally(() => setLoading(false));
  }, [isOpen, employeeId, date]);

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
  const totalH = dayData.totalMinutes ? Math.floor(dayData.totalMinutes / 60) : 0;
  const totalM = dayData.totalMinutes ? dayData.totalMinutes % 60 : 0;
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

          {error && <div className={styles.error}>{error}</div>}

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
              <span className={styles.summaryLabel}>Tổng giờ</span>
              <span className={styles.summaryValue}>
                {dayData.totalMinutes !== null ? `${totalH}h${String(totalM).padStart(2, '0')}` : '--'}
              </span>
            </div>
          </div>

          {canEdit && (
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

          <div className={styles.sectionTitle}>Lịch sử quẹt thẻ</div>
          {loading ? (
            <div className={styles.loading}>
              <div className={styles.loadingSpinner} />
            </div>
          ) : logs.length > 0 ? (
            <div className={styles.logsList}>
              {logs.map((log) => (
                <div key={log.id} className={styles.logItem}>
                  <span className={styles.logTime}>
                    {new Date(log.timestamp).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <span className={styles.logDevice}>{log.deviceName || 'Cloud Sync'}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.emptyLogs}>Không có dữ liệu quẹt thẻ ngày này</div>
          )}
        </div>

        <div className={styles.footer}>
          <button className={styles.btnClose} onClick={onClose}>
            Đóng
          </button>
          {canEdit && (
            <button className={styles.btnSave} onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu chỉnh công'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
