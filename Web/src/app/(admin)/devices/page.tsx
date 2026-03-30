'use client';

import { useEffect, useState, useCallback } from 'react';
import TopBar from '@/components/layout/TopBar';
import { deviceApi, attendanceApi } from '@/services/attendance.service';
import { DeviceFormModal } from '@/components/devices/DeviceFormModal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import styles from './page.module.scss';

interface Device {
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

interface CloudStatus {
  connection: { connected: boolean; devices: number; message: string };
  devices: { series: string; name: string; status: number }[];
}

const STATUS_MAP: Record<number, { label: string; class: string }> = {
  1: { label: 'Online', class: 'online' },
  0: { label: 'Offline', class: 'offline' },
  [-1]: { label: 'Lỗi', class: 'error' },
};

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudStatus | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const fetchDevices = useCallback(() => {
    deviceApi.getAll()
      .then((res) => setDevices(res.data.data || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchDevices(); }, [fetchDevices]);

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      const res = await deviceApi.checkStatus();
      setDevices(res.data.data || []);
    } finally {
      setChecking(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deviceApi.delete(deleteTarget.id);
      fetchDevices();
    } catch { /* ignore */ }
    setDeleteTarget(null);
  };

  const handleLoadCloudStatus = async () => {
    setLoadingCloud(true);
    try {
      const res = await attendanceApi.cloudStatus();
      setCloudStatus(res.data.data);
    } catch { /* ignore */ }
    setLoadingCloud(false);
  };

  return (
    <>
      <TopBar
        title="Thiết bị chấm công"
        subtitle={`${devices.length} thiết bị`}
        actions={
          <div className={styles.actions}>
            <button className={styles.btnAdd} onClick={() => setShowForm(true)}>
              ➕ Thêm thiết bị
            </button>
            <button className={styles.btnCheck} onClick={handleCheckStatus} disabled={checking}>
              {checking ? '⏳ Đang kiểm tra...' : '📡 Kiểm tra trạng thái'}
            </button>
          </div>
        }
      />
      <div className={styles.page}>
        {/* Cloud Status Section */}
        <div className={styles.cloudSection}>
          <div className={styles.cloudHeader}>
            <h3 className={styles.cloudTitle}>☁️ YunAtt Cloud</h3>
            <button
              className={styles.btnCloudCheck}
              onClick={handleLoadCloudStatus}
              disabled={loadingCloud}
            >
              {loadingCloud ? '⏳ Đang kiểm tra...' : '🔗 Kiểm tra kết nối'}
            </button>
          </div>
          {cloudStatus && (
            <div className={styles.cloudInfo}>
              <div className={`${styles.cloudBadge} ${cloudStatus.connection.connected ? styles.cloudConnected : styles.cloudDisconnected}`}>
                {cloudStatus.connection.connected ? '🟢 Đã kết nối' : '🔴 Mất kết nối'}
              </div>
              <span className={styles.cloudMessage}>{cloudStatus.connection.message}</span>
            </div>
          )}
        </div>

        {loading ? (
          <div className={styles.loading}><div className={styles.spinner} /><span>Đang tải...</span></div>
        ) : (
          <div className={styles.grid}>
            {devices.map((dev) => {
              const st = STATUS_MAP[dev.status] || { label: '?', class: '' };
              return (
                <div key={dev.id} className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div className={`${styles.statusDot} ${styles[st.class]}`} />
                    <span className={styles.statusLabel}>{st.label}</span>
                  </div>
                  <h3 className={styles.deviceName}>{dev.name}</h3>
                  <div className={styles.deviceInfo}>
                    <div className={styles.infoRow}>
                      <span className={styles.infoLabel}>IP</span>
                      <span className={styles.infoValue}>{dev.ipAddress}:{dev.port}</span>
                    </div>
                    <div className={styles.infoRow}>
                      <span className={styles.infoLabel}>Serial</span>
                      <span className={styles.infoValue}>{dev.serialNumber}</span>
                    </div>
                    {dev.model && (
                      <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>Model</span>
                        <span className={styles.infoValue}>{dev.model}</span>
                      </div>
                    )}
                    {dev.location && (
                      <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>Vị trí</span>
                        <span className={styles.infoValue}>{dev.location}</span>
                      </div>
                    )}
                    {dev.lastSyncAt && (
                      <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>Sync cuối</span>
                        <span className={styles.infoValue}>
                          {new Date(dev.lastSyncAt).toLocaleString('vi-VN')}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className={styles.cardActions}>
                    <button className={styles.btnSync} onClick={() => deviceApi.sync(dev.id).then(fetchDevices)}>
                      🔄 Sync
                    </button>
                    <button className={styles.btnPing} onClick={() => deviceApi.ping(dev.id)}>
                      📡 Ping
                    </button>
                    <button className={styles.btnDelete} onClick={(e) => { e.stopPropagation(); setDeleteTarget(dev); }}>
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })}
            {devices.length === 0 && (
              <div className={styles.empty}>Chưa có thiết bị nào được đăng ký</div>
            )}
          </div>
        )}
      </div>

      {/* Add Device Modal */}
      <DeviceFormModal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        onSaved={fetchDevices}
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

