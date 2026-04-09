'use client';

import { useEffect, useState, useRef } from 'react';
import { X } from 'lucide-react';
import { deviceApi } from '@/services/attendance.service';
import styles from './DeviceFormModal.module.scss';

// =====================================================
// TYPES
// =====================================================

interface Device {
  id: number;
  name: string;
  serialNumber: string;
  ipAddress: string;
  port: number;
  model: string | null;
  location: string | null;
}

interface DeviceFormData {
  name: string;
  serialNumber: string;
  model: string;
  location: string;
}

interface DeviceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  device?: Device | null; // Edit mode when provided
}

const INITIAL_FORM: DeviceFormData = {
  name: '',
  serialNumber: '',
  model: 'Cloud Sync',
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

// =====================================================
// COMPONENT
// =====================================================

export function DeviceFormModal({ isOpen, onClose, onSaved, device }: DeviceFormModalProps) {
  const isEdit = !!device;
  const [form, setForm] = useState<DeviceFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(
        device
          ? { name: device.name, serialNumber: device.serialNumber, model: device.model || 'Cloud Sync', location: device.location || '' }
          : INITIAL_FORM
      );
      setErrors({});
      setApiError(null);
      modalRef.current?.focus();
    }
  }, [isOpen, device]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape' && isOpen) onClose(); };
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
      const payload = {
        name: form.name.trim(),
        serialNumber: form.serialNumber.trim(),
        model: form.model.trim() || 'Cloud Sync',
        location: form.location.trim() || null,
      };

      if (isEdit) {
        await deviceApi.update(device!.id, payload);
      } else {
        await deviceApi.create({ ...payload, ipAddress: '0.0.0.0', port: 1 });
      }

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
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.headerIcon}>{isEdit ? '✏️' : '📡'}</span>
            <h2 className={styles.title}>
              {isEdit ? 'Chỉnh sửa thiết bị' : 'Thêm thiết bị mới'}
            </h2>
          </div>
          <button onClick={onClose} className={styles.closeBtn} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        {/* Cloud-only badge */}
        <div className={styles.cloudBadgeRow}>
          <span className={styles.cloudBadge}>☁️ YunAtt Cloud Mode</span>
          <span className={styles.cloudHint}>Serial number phải trùng với thiết bị trên cloud</span>
        </div>

        {/* Body */}
        <div className={styles.body}>
          {apiError && (
            <div className={styles.error}>
              <span>⚠️</span> {apiError}
            </div>
          )}

          <div className={styles.formGrid}>
            {/* Name */}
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

            {/* Serial Number */}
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

            {/* Model */}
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

            {/* Location */}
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

        {/* Footer */}
        <div className={styles.footer}>
          <button className={styles.btnCancel} onClick={onClose}>Hủy</button>
          <button className={styles.btnSave} onClick={handleSubmit} disabled={saving}>
            {saving ? (
              <><span className={styles.spinner} /> Đang lưu...</>
            ) : (
              isEdit ? '💾 Cập nhật' : '➕ Thêm thiết bị'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
