'use client';

import { useState, useCallback } from 'react';
import styles from './DeviceCard.module.scss';

// =====================================================
// TYPES
// =====================================================

export interface Device {
  id: number;
  name: string;
  serialNumber: string;
  ipAddress: string;
  port: number;
  status: number;
  model: string | null;
  location: string | null;
  lastSyncAt: string | null;
  lastOnlineAt: string | null;
}

interface DeviceCardProps {
  device: Device;
  onEdit: (device: Device) => void;
  onDelete: (device: Device) => void;
}

// =====================================================
// HELPERS
// =====================================================

const STATUS_CONFIG = {
  1:  { label: 'Online', cls: 'online' },
  0:  { label: 'Offline', cls: 'offline' },
  [-1]: { label: 'Lỗi', cls: 'error' },
} as const;

function formatRelativeTime(dateStr: string | null): string {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  return `${Math.floor(hrs / 24)} ngày trước`;
}

// =====================================================
// COMPONENT
// =====================================================

export function DeviceCard({ device, onEdit, onDelete }: DeviceCardProps) {
  const st = STATUS_CONFIG[device.status as keyof typeof STATUS_CONFIG] || { label: '?', cls: '' };

  return (
    <div className={`${styles.card} ${styles[st.cls]}`}>
      {/* Status strip */}
      <div className={styles.statusStrip}>
        <div className={styles.statusDot} />
        {device.status === 1 && <span className={styles.pulse} />}
        <span className={styles.statusLabel}>{st.label}</span>
        <span className={styles.cloudNote}>via YunAtt Cloud</span>
      </div>

      {/* Main content */}
      <div className={styles.body}>
        <div className={styles.nameRow}>
          <h3 className={styles.name}>{device.name}</h3>
          {device.model && <span className={styles.model}>{device.model}</span>}
        </div>

        <div className={styles.infoList}>
          <div className={styles.infoItem}>
            <span className={styles.infoKey}>Serial</span>
            <code className={styles.infoVal}>{device.serialNumber}</code>
          </div>
          {device.location && (
            <div className={styles.infoItem}>
              <span className={styles.infoKey}>Vị trí</span>
              <span className={styles.infoVal}>{device.location}</span>
            </div>
          )}
          <div className={styles.infoItem}>
            <span className={styles.infoKey}>Sync cuối</span>
            <span className={styles.infoVal}>{formatRelativeTime(device.lastSyncAt)}</span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoKey}>Online cuối</span>
            <span className={styles.infoVal}>{formatRelativeTime(device.lastOnlineAt)}</span>
          </div>
        </div>

      </div>

      {/* Actions — chỉ Edit + Delete */}
      <div className={styles.actions}>
        <button className={styles.btnEdit} onClick={() => onEdit(device)}>
          ✏️ Chỉnh sửa
        </button>
        <button className={styles.btnDelete} onClick={() => onDelete(device)}>
          🗑️ Xóa
        </button>
      </div>
    </div>
  );
}
