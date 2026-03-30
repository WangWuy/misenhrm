'use client';

import { useEffect, useState, useRef } from 'react';
import { X } from 'lucide-react';
import { deviceApi } from '@/services/attendance.service';
import styles from './DeviceFormModal.module.scss';

interface DeviceFormData {
  name: string;
  serialNumber: string;
  ipAddress: string;
  port: string;
  model: string;
  location: string;
}

interface DeviceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const INITIAL_FORM: DeviceFormData = {
  name: '',
  serialNumber: '',
  ipAddress: '0.0.0.0',
  port: '1',
  model: '',
  location: '',
};

function formatApiError(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    typeof (error as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
  ) {
    return (error as { response?: { data?: { message?: string } } }).response!.data!.message!;
  }

  return error instanceof Error ? error.message : 'Có lỗi xảy ra';
}

export function DeviceFormModal({ isOpen, onClose, onSaved }: DeviceFormModalProps) {
  const [form, setForm] = useState<DeviceFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(INITIAL_FORM);
      setErrors({});
      setApiError(null);
      modalRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const updateField = (field: keyof DeviceFormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Tên thiết bị là bắt buộc';
    if (!form.serialNumber.trim()) errs.serialNumber = 'Serial number là bắt buộc';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSaving(true);
    setApiError(null);

    try {
      await deviceApi.create({
        name: form.name.trim(),
        serialNumber: form.serialNumber.trim(),
        ipAddress: form.ipAddress.trim() || '0.0.0.0',
        port: Number(form.port) || 1,
        model: form.model.trim() || null,
        location: form.location.trim() || null,
      });
      onSaved();
      onClose();
    } catch (error: unknown) {
      setApiError(formatApiError(error));
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose} aria-modal="true" role="dialog">
      <div
        ref={modalRef}
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        tabIndex={-1}
      >
        <div className={styles.header}>
          <h2 className={styles.title}>Thêm thiết bị mới</h2>
          <button onClick={onClose} className={styles.closeBtn} aria-label="Đóng">
            <X />
          </button>
        </div>

        <div className={styles.body}>
          {apiError && (
            <div className={styles.error}>
              <span>⚠️</span> {apiError}
            </div>
          )}

          <div className={styles.formGrid}>
            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label className={styles.label}>
                Tên thiết bị <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Sunbeam Paradise 8"
                autoFocus
              />
              {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>
                Serial Number <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                className={`${styles.input} ${errors.serialNumber ? styles.inputError : ''}`}
                value={form.serialNumber}
                onChange={(e) => updateField('serialNumber', e.target.value)}
                placeholder="NPP2024160"
              />
              {errors.serialNumber && <span className={styles.fieldError}>{errors.serialNumber}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Model</label>
              <input
                type="text"
                className={styles.input}
                value={form.model}
                onChange={(e) => updateField('model', e.target.value)}
                placeholder="Cloud Sync"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>IP Address</label>
              <input
                type="text"
                className={styles.input}
                value={form.ipAddress}
                onChange={(e) => updateField('ipAddress', e.target.value)}
                placeholder="0.0.0.0"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Port</label>
              <input
                type="number"
                className={styles.input}
                value={form.port}
                onChange={(e) => updateField('port', e.target.value)}
                min={1}
              />
            </div>

            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label className={styles.label}>Vị trí</label>
              <input
                type="text"
                className={styles.input}
                value={form.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder="Sảnh chính - Tầng 1"
              />
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.btnCancel} onClick={onClose}>Hủy</button>
          <button className={styles.btnSave} onClick={handleSubmit} disabled={saving}>
            {saving ? (
              <><span className={styles.spinner} /> Đang lưu...</>
            ) : (
              '➕ Thêm thiết bị'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
