'use client';

import type { AttendanceFilters, DaySummaryData } from '../attendance.types';
import { formatTime, getAvatarSrc, STATUS_CONFIG } from '../attendance.utils';
import styles from '../page.module.scss';

interface Props {
  filters: AttendanceFilters;
  loading: boolean;
  data: DaySummaryData | null;
  onCellClick?: (employeeId: number, employeeName: string) => void;
}

export function DaySummaryView({ filters, loading, data }: Props) {
  const title = filters.todayAnomaly
    ? '⚠️ Nhân viên bất thường hôm nay'
    : `📅 Ngày ${filters.dateView}`;

  return (
    <div className={styles.sectionBlock}>
      <div className={styles.sectionHeading}>
        <div>
          <h3 className={styles.sectionTitle}>{title}</h3>
          {data && (
            <p className={styles.sectionSubtitle}>
              {data.summary.total} NV — ✅ {data.summary.present} có mặt · ⏰ {data.summary.late} trễ · ❌ {data.summary.absent} vắng · ⚠️ {data.summary.missingCheckout} thiếu checkout · 🌿 {data.summary.dayOff} nghỉ
            </p>
          )}
        </div>
      </div>

      {loading && (
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <span>Đang tải...</span>
        </div>
      )}

      {data && (
        <div className={styles.dayViewGrid}>
          {data.employees
            .filter((emp) => {
              if (filters.todayAnomaly && [1, 6].includes(emp.status)) return false;
              if (filters.name && !emp.fullName.toLowerCase().includes(filters.name.toLowerCase())) return false;
              return true;
            })
            .map((emp) => {
              const cfg = STATUS_CONFIG.find((c) => c.status === emp.status);
              return (
                <div key={emp.id} className={styles.dayViewRow} style={{ borderLeftColor: cfg?.text ?? '#ccc' }}>
                  <div className={styles.dayViewName}>
                    <div className={styles.empAvatarSmall}>
                      {getAvatarSrc(emp.avatarUrl) ? (
                        <img src={getAvatarSrc(emp.avatarUrl)!} alt="" className={styles.empAvatarImg} />
                      ) : (
                        <span className={styles.empAvatarFallback}>{emp.fullName.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className={styles.empCell}>
                      <span className={styles.empName}>{emp.fullName}</span>
                      {emp.employeeCode && <span className={styles.empCode}>{emp.employeeCode}</span>}
                    </div>
                  </div>
                  <div className={styles.dayViewTimes}>
                    <span>{formatTime(emp.checkIn)} – {formatTime(emp.checkOut)}</span>
                  </div>
                  <span className={styles.dayViewStatus} style={{ color: cfg?.text, background: cfg?.bg }}>
                    {cfg?.label ?? 'Không rõ'}
                  </span>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
