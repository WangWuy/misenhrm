'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import TopBar from '@/components/layout/TopBar';
import { deviceApi, attendanceApi } from '@/services/attendance.service';
import { DeviceFormModal } from '@/components/devices/DeviceFormModal';
import { DeviceCard, Device } from '@/components/devices/DeviceCard';
import { DeviceStatsSection } from '@/components/devices/DeviceStatsSection';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import styles from './page.module.scss';

// =====================================================
// TYPES
// =====================================================

interface CloudConnection {
  connected: boolean;
  devices: number;
  message: string;
}

// =====================================================
// PAGE
// =====================================================

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [cloudConnection, setCloudConnection] = useState<CloudConnection | null>(null);
  const [checkingCloud, setCheckingCloud] = useState(false);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Device | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);

  // Auto-refresh ref
  const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ─── Data fetching ───────────────────────────────
  const fetchDevices = useCallback(async () => {
    try {
      const res = await deviceApi.getAll();
      setDevices(res.data.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();

    // Auto-refresh every 60s
    refreshTimerRef.current = setInterval(fetchDevices, 60_000);
    return () => {
      if (refreshTimerRef.current) clearInterval(refreshTimerRef.current);
    };
  }, [fetchDevices]);

  // ─── Actions ─────────────────────────────────────
  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      const res = await deviceApi.checkStatus();
      setDevices(res.data.data || []);
    } finally {
      setChecking(false);
    }
  };

  const handleCheckCloud = async () => {
    setCheckingCloud(true);
    try {
      const res = await attendanceApi.cloudStatus();
      setCloudConnection(res.data?.data?.connection || null);
    } finally {
      setCheckingCloud(false);
    }
  };

  const handleOpenAdd = () => {
    setEditTarget(null);
    setShowForm(true);
  };

  const handleOpenEdit = (device: Device) => {
    setEditTarget(device);
    setShowForm(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deviceApi.delete(deleteTarget.id);
      fetchDevices();
    } catch { /* handled by interceptor */ }
    setDeleteTarget(null);
  };

  // ─── Derived stats ───────────────────────────────
  const onlineCount = devices.filter((d) => d.status === 1).length;
  const subtitle = devices.length > 0
    ? `${devices.length} thiết bị · ${onlineCount} online`
    : 'Chưa có thiết bị';

  // ─── Render ──────────────────────────────────────
  return (
    <>
      <TopBar
        title="Thiết bị chấm công"
        subtitle={subtitle}
        actions={
          <div className={styles.actions}>
            <button className={styles.btnAdd} onClick={handleOpenAdd}>
              ➕ Thêm thiết bị
            </button>
            <button className={styles.btnCheck} onClick={handleCheckStatus} disabled={checking}>
              {checking ? '⏳ Đang kiểm tra...' : '📡 Kiểm tra trạng thái'}
            </button>
          </div>
        }
      />

      <div className={styles.page}>
        {/* Stats + Cloud Banner */}
        <DeviceStatsSection
          devices={devices}
          cloudConnection={cloudConnection}
          loading={loading}
          onCheckCloud={handleCheckCloud}
          checkingCloud={checkingCloud}
        />

        {/* Device Grid */}
        {loading ? (
          <div className={styles.skeletonGrid}>
            {[...Array(3)].map((_, i) => (
              <div key={i} className={styles.skeletonCard} />
            ))}
          </div>
        ) : devices.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}>📡</div>
            <p className={styles.emptyTitle}>Chưa có thiết bị nào</p>
            <p className={styles.emptyHint}>Thêm thiết bị YunAtt Cloud để bắt đầu đồng bộ chấm công</p>
            <button className={styles.btnEmptyAdd} onClick={handleOpenAdd}>
              ➕ Thêm thiết bị đầu tiên
            </button>
          </div>
        ) : (
          <div className={styles.grid}>
            {devices.map((dev) => (
              <DeviceCard
                key={dev.id}
                device={dev}
                onEdit={handleOpenEdit}
                onDelete={setDeleteTarget}
                onRefresh={fetchDevices}
              />
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <DeviceFormModal
        isOpen={showForm}
        onClose={() => { setShowForm(false); setEditTarget(null); }}
        onSaved={fetchDevices}
        device={editTarget}
      />

      {/* Delete Confirm */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Xóa thiết bị?"
        message={`Thiết bị "${deleteTarget?.name}" sẽ bị xóa khỏi hệ thống.`}
        confirmText="Xóa"
        variant="danger"
      />
    </>
  );
}
