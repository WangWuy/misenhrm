'use client';

import styles from './DeviceStatsSection.module.scss';

// =====================================================
// TYPES
// =====================================================

interface Device {
  id: number;
  status: number;
  lastSyncAt: string | null;
}

interface CloudConnection {
  connected: boolean;
  devices: number;
  message: string;
}

interface DeviceStatsSectionProps {
  devices: Device[];
  cloudConnection: CloudConnection | null;
  loading?: boolean;
  onCheckCloud: () => void;
  checkingCloud?: boolean;
}

// =====================================================
// HELPERS
// =====================================================

function formatRelativeTime(dateStr: string | null | undefined): string {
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

export function DeviceStatsSection({
  devices,
  cloudConnection,
  loading,
  onCheckCloud,
  checkingCloud,
}: DeviceStatsSectionProps) {
  const onlineCount = devices.filter((d) => d.status === 1).length;
  const offlineCount = devices.filter((d) => d.status === 0).length;
  const errorCount = devices.filter((d) => d.status === -1).length;
  const lastSync = devices.reduce<string | null>((acc, d) => {
    if (!d.lastSyncAt) return acc;
    if (!acc) return d.lastSyncAt;
    return new Date(d.lastSyncAt) > new Date(acc) ? d.lastSyncAt : acc;
  }, null);

  if (loading) {
    return (
      <div className={styles.section}>
        {[...Array(4)].map((_, i) => (
          <div key={i} className={`${styles.statCard} ${styles.skeleton}`} />
        ))}
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      {/* Stats row */}
      <div className={styles.section}>
        <div className={styles.statCard}>
          <div className={styles.statIcon}>📡</div>
          <div className={styles.statBody}>
            <span className={styles.statValue}>{devices.length}</span>
            <span className={styles.statLabel}>Tổng thiết bị</span>
          </div>
        </div>

        <div className={`${styles.statCard} ${onlineCount > 0 ? styles.onlineStat : ''}`}>
          <div className={styles.statIcon}>🟢</div>
          <div className={styles.statBody}>
            <span className={`${styles.statValue} ${onlineCount > 0 ? styles.onlineValue : ''}`}>{onlineCount}</span>
            <span className={styles.statLabel}>Đang online</span>
          </div>
        </div>

        <div className={`${styles.statCard} ${offlineCount > 0 ? styles.offlineStat : ''}`}>
          <div className={styles.statIcon}>🔴</div>
          <div className={styles.statBody}>
            <span className={`${styles.statValue} ${offlineCount > 0 ? styles.offlineValue : ''}`}>{offlineCount}</span>
            <span className={styles.statLabel}>Offline / Lỗi</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>🕐</div>
          <div className={styles.statBody}>
            <span className={styles.statValue} style={{ fontSize: '14px' }}>{formatRelativeTime(lastSync)}</span>
            <span className={styles.statLabel}>Sync gần nhất</span>
          </div>
        </div>
      </div>

      {/* Cloud connection banner */}
      <div className={styles.cloudBanner}>
        <div className={styles.cloudLeft}>
          <span className={styles.cloudIcon}>☁️</span>
          <div className={styles.cloudInfo}>
            <span className={styles.cloudTitle}>YunAtt Cloud</span>
            {cloudConnection ? (
              <span className={`${styles.cloudMsg} ${cloudConnection.connected ? styles.cloudOk : styles.cloudErr}`}>
                {cloudConnection.message}
              </span>
            ) : (
              <span className={styles.cloudMsg}>Chưa kiểm tra kết nối</span>
            )}
          </div>
          {cloudConnection && (
            <div className={`${styles.cloudBadge} ${cloudConnection.connected ? styles.cloudBadgeOk : styles.cloudBadgeErr}`}>
              {cloudConnection.connected ? '🟢 Đã kết nối' : '🔴 Mất kết nối'}
            </div>
          )}
        </div>
        <button className={styles.btnCloud} onClick={onCheckCloud} disabled={checkingCloud}>
          {checkingCloud ? '⏳ Đang kiểm tra...' : '🔗 Kiểm tra kết nối'}
        </button>
      </div>

      {/* Offline warning */}
      {offlineCount > 0 && (
        <div className={styles.offlineWarning}>
          ⚠️ {offlineCount} thiết bị đang offline — kiểm tra kết nối mạng hoặc nguồn điện thiết bị
        </div>
      )}

      {errorCount > 0 && (
        <div className={styles.errorWarning}>
          🚨 {errorCount} thiết bị gặp lỗi — cần kiểm tra và khởi động lại
        </div>
      )}
    </div>
  );
}
