'use client';

import { useState, useCallback } from 'react';
import { deviceApi } from '@/services/attendance.service';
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
  onRefresh: () => void;
}

// =====================================================
// HELPERS
// =====================================================

const STATUS_CONFIG = {
  1: { label: 'Online', cls: 'online' },
  0: { label: 'Offline', cls: 'offline' },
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

export function DeviceCard({ device, onEdit, onDelete, onRefresh }: DeviceCardProps) {
  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<{ isOnline: boolean; msg: string } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const st = STATUS_CONFIG[device.status as keyof typeof STATUS_CONFIG] || { label: '?', cls: '' };

  const handlePing = useCallback(async () => {
    setPinging(true);
    setPingResult(null);
    try {
      const res = await deviceApi.ping(device.id);
      const isOnline: boolean = res.data?.data?.isOnline ?? false;
      setPingResult({ isOnline, msg: res.data?.message || '' });
      onRefresh();
    } catch {
      setPingResult({ isOnline: false, msg: 'Không thể kết nối cloud' });
    } finally {
      setPinging(false);
      setTimeout(() => setPingResult(null), 4000);
    }
  }, [device.id, onRefresh]);

  const handleSync = useCallback(async () => {
    setSyncing(true);
    try {
      await deviceApi.sync(device.id);
      onRefresh();
    } catch { /* ignore */ } finally {
      setSyncing(false);
    }
  }, [device.id, onRefresh]);

  return (
    <div className={`${styles.card} ${styles[st.cls]}`}>
      {/* Status strip */}
      <div className={styles.statusStrip}>
        <div className={styles.statusDot} />
        <span className={styles.statusLabel}>{st.label}</span>
        {device.status === 1 && <span className={styles.pulse} />}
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

        {/* Ping result */}
        {pingResult && (
          <div className={`${styles.pingResult} ${pingResult.isOnline ? styles.pingOk : styles.pingFail}`}>
            {pingResult.isOnline ? '🟢' : '🔴'} {pingResult.msg}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className={styles.actions}>
        <button className={styles.btnSync} onClick={handleSync} disabled={syncing} title="Đồng bộ dữ liệu">
          <span className={syncing ? styles.spinIcon : ''}>{syncing ? '⏳' : '🔄'}</span>
          {syncing ? 'Syncing...' : 'Sync'}
        </button>
        <button className={styles.btnPing} onClick={handlePing} disabled={pinging} title="Kiểm tra kết nối">
          <span>{pinging ? '⏳' : '📡'}</span>
          {pinging ? '...' : 'Ping'}
        </button>
        <button className={styles.btnEdit} onClick={() => onEdit(device)} title="Chỉnh sửa">
          ✏️
        </button>
        <button className={styles.btnDelete} onClick={() => onDelete(device)} title="Xóa thiết bị">
          🗑️
        </button>
      </div>
    </div>
  );
}
