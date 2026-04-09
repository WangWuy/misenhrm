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
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [cloudConnection, setCloudConnection] = useState<CloudConnection | null>(null);
  const [checkingCloud, setCheckingCloud] = useState(false);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Device | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);

  // Auto-refresh ref
  const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const syncResultTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    refreshTimerRef.current = setInterval(fetchDevices, 60_000);
    return () => {
      if (refreshTimerRef.current) clearInterval(refreshTimerRef.current);
      if (syncResultTimer.current) clearTimeout(syncResultTimer.current);
    };
  }, [fetchDevices]);

  // ─── Cloud sync (global) ─────────────────────────
  // In cloud-only mode: sync = pull ALL data from YunAtt Cloud
  // No per-device sync — cloud returns all device data at once
  const handleCloudSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const today = new Date().toISOString().split('T')[0];
      const res = await attendanceApi.syncCloud(today);
      const { cloudSynced, processedRecords } = res.data?.data || {};
      setSyncResult(`✅ Đồng bộ thành công: ${cloudSynced ?? 0} log mới, ${processedRecords ?? 0} bản ghi được xử lý`);
      fetchDevices();
    } catch {
      setSyncResult('❌ Không thể kết nối YunAtt Cloud');
    } finally {
      setSyncing(false);
      if (syncResultTimer.current) clearTimeout(syncResultTimer.current);
      syncResultTimer.current = setTimeout(() => setSyncResult(null), 6000);
    }
  };

  const handleCheckCloud = async () => {
    setCheckingCloud(true);
    try {
      const res = await attendanceApi.cloudStatus();
      const conn = res.data?.data?.connection || null;
      setCloudConnection(conn);
      // Also refresh device list status from cloud
      await deviceApi.checkStatus();
      fetchDevices();
    } catch {
      setCloudConnection({ connected: false, devices: 0, message: 'Không thể kết nối tới YunAtt Cloud' });
    } finally {
      setCheckingCloud(false);
    }
  };

  // Auto-check cloud connection on mount (silent, no loading state)
  useEffect(() => {
    attendanceApi.cloudStatus()
      .then((res) => {
        const conn = res.data?.data?.connection || null;
        if (conn) setCloudConnection(conn);
      })
      .catch(() => {
        setCloudConnection({ connected: false, devices: 0, message: 'Không thể kết nối tới YunAtt Cloud' });
      });
  }, []);

  // ─── Modal helpers ───────────────────────────────
  const handleOpenAdd = () => { setEditTarget(null); setShowForm(true); };
  const handleOpenEdit = (device: Device) => { setEditTarget(device); setShowForm(true); };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deviceApi.delete(deleteTarget.id);
      fetchDevices();
    } catch { /* handled by interceptor */ }
    setDeleteTarget(null);
  };

  // ─── Derived ─────────────────────────────────────
  const onlineCount = devices.filter((d) => d.status === 1).length;
  const subtitle = devices.length > 0
    ? `${devices.length} thiết bị · ${onlineCount} online · Cloud sync`
    : 'Chưa có thiết bị';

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
            <button className={styles.btnSync} onClick={handleCloudSync} disabled={syncing}>
              {syncing ? '⏳ Đang sync...' : '☁️ Sync từ Cloud'}
            </button>
          </div>
        }
      />

      <div className={styles.page}>
        {/* Sync result toast */}
        {syncResult && (
          <div className={`${styles.syncToast} ${syncResult.startsWith('✅') ? styles.toastOk : styles.toastErr}`}>
            {syncResult}
          </div>
        )}

        {/* Stats + Cloud Banner */}
        <DeviceStatsSection
          devices={devices}
          cloudConnection={cloudConnection}
          loading={loading}
          onCheckCloud={handleCheckCloud}
          checkingCloud={checkingCloud}
        />

        {/* Cloud-only info banner */}
        <div className={styles.cloudModeBanner}>
          <span className={styles.cloudModeIcon}>☁️</span>
          <div className={styles.cloudModeText}>
            <strong>Cloud-only mode</strong> — Dữ liệu chấm công được đồng bộ tự động từ YunAtt Cloud mỗi 5 phút.
            Không cần kết nối trực tiếp tới thiết bị.
          </div>
        </div>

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
            <p className={styles.emptyHint}>
              Thêm serial number của thiết bị trên YunAtt Cloud để theo dõi trạng thái
            </p>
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
        message={`Thiết bị "${deleteTarget?.name}" sẽ bị xóa khỏi danh sách theo dõi.`}
        confirmText="Xóa"
        variant="danger"
      />
    </>
  );
}
