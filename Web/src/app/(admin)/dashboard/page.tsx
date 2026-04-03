'use client';

import { useEffect, useState, useCallback } from 'react';
import { Users, CheckCircle, XCircle, Clock, AlertTriangle, LogOut } from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import { attendanceApi } from '@/services/attendance.service';
import { useAttendanceRefresh } from '@/hooks/useSocket';
import styles from './page.module.scss';

function buildDonutGradient(data: DashboardData): string {
  const total = data.total || 1;
  const segments = [
    { pct: (data.present / total) * 100, color: '#10b981' },
    { pct: (data.late / total) * 100, color: '#f59e0b' },
    { pct: (data.absent / total) * 100, color: '#ef4444' },
    { pct: (data.missingCheckout / total) * 100, color: '#8b5cf6' },
    { pct: (data.dayOff / total) * 100, color: '#64748b' },
    { pct: (Math.max(0, total - data.present - data.late - data.absent - data.missingCheckout - data.dayOff) / total) * 100, color: '#e2e8f0' },
  ];
  let acc = 0;
  const stops = segments.map((s) => {
    const from = acc;
    acc += s.pct;
    return `${s.color} ${from}% ${acc}%`;
  });
  return `conic-gradient(${stops.join(', ')})`;
}

interface DashboardData {
  total: number;
  present: number;
  absent: number;
  missingCheckout: number;
  late: number;
  dayOff: number;
  employees: {
    id: number;
    fullName: string;
    checkIn: string | null;
    checkOut: string | null;
    status: number;
  }[];
}

const STATUS_MAP: Record<number, { label: string; class: string }> = {
  1: { label: 'Có mặt', class: 'present' },
  2: { label: 'Đi trễ', class: 'late' },
  3: { label: 'Về sớm', class: 'earlyLeave' },
  4: { label: 'Vắng', class: 'absent' },
  5: { label: 'Thiếu checkout', class: 'missing' },
  6: { label: 'Ngày nghỉ', class: 'dayOff' },
};

function formatTime(iso: string | null): string {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(() => {
    attendanceApi.getToday()
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Auto-refresh when attendance sync completes
  useAttendanceRefresh(fetchData);

  const today = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const lateEmployees = data?.employees.filter((e) => e.status === 2) ?? [];
  const missingCheckoutEmployees = data?.employees.filter((e) => e.status === 5) ?? [];
  const absentEmployees = data?.employees.filter((e) => e.status === 4) ?? [];

  return (
    <>
      <TopBar title="Tổng quan" subtitle={today} />
      <div className={styles.page}>
        {loading && (
          <div className={styles.loading}>
            <div className={styles.spinner} />
            <span>Đang tải dữ liệu...</span>
          </div>
        )}

        {error && (
          <div className={styles.error}>
            <span>⚠️</span>
            <p>{error}</p>
          </div>
        )}

        {data && (
          <>
            {/* Stat Cards */}
            <div className={styles.stats}>
              <div className={`${styles.statCard} ${styles.total}`}>
                <div className={styles.statIcon}><Users size={28} /></div>
                <div className={styles.statInfo}>
                  <span className={styles.statValue}>{data.total}</span>
                  <span className={styles.statLabel}>Tổng nhân viên</span>
                </div>
              </div>

              <div className={`${styles.statCard} ${styles.presentCard}`}>
                <div className={styles.statIcon}><CheckCircle size={28} /></div>
                <div className={styles.statInfo}>
                  <span className={styles.statValue}>{data.present}</span>
                  <span className={styles.statLabel}>Có mặt</span>
                </div>
                <div className={styles.statPercent}>
                  {data.total > 0 ? Math.round((data.present / data.total) * 100) : 0}%
                </div>
              </div>

              <div className={`${styles.statCard} ${styles.absentCard}`}>
                <div className={styles.statIcon}><XCircle size={28} /></div>
                <div className={styles.statInfo}>
                  <span className={styles.statValue}>{data.absent}</span>
                  <span className={styles.statLabel}>Vắng mặt</span>
                </div>
              </div>

              <div className={`${styles.statCard} ${styles.lateCard}`}>
                <div className={styles.statIcon}><Clock size={28} /></div>
                <div className={styles.statInfo}>
                  <span className={styles.statValue}>{data.late}</span>
                  <span className={styles.statLabel}>Đi trễ</span>
                </div>
              </div>

              <div className={`${styles.statCard} ${styles.missingCard}`}>
                <div className={styles.statIcon}><LogOut size={28} /></div>
                <div className={styles.statInfo}>
                  <span className={styles.statValue}>{data.missingCheckout}</span>
                  <span className={styles.statLabel}>Thiếu checkout</span>
                </div>
              </div>

              <div className={`${styles.statCard} ${styles.dayOffCard}`}>
                <div className={styles.statIcon}><Clock size={28} /></div>
                <div className={styles.statInfo}>
                  <span className={styles.statValue}>{data.dayOff}</span>
                  <span className={styles.statLabel}>Ngày nghỉ</span>
                </div>
              </div>
            </div>

            {/* Middle row: Donut + Highlights */}
            <div className={styles.middleRow}>
              {/* Donut chart */}
              <div className={styles.donutCard}>
                <h3 className={styles.donutTitle}>Phân bổ hôm nay</h3>
                <div className={styles.donutContainer}>
                  <div
                    className={styles.donut}
                    style={{ background: buildDonutGradient(data) }}
                  >
                    <div className={styles.donutHole}>
                      <span className={styles.donutPct}>
                        {data.total > 0 ? Math.round((data.present / data.total) * 100) : 0}%
                      </span>
                      <span className={styles.donutLabel}>có mặt</span>
                    </div>
                  </div>
                  <div className={styles.donutLegend}>
                    <div className={styles.legendItem}><span className={styles.legendDot} style={{ background: '#10b981' }} />Có mặt ({data.present})</div>
                    <div className={styles.legendItem}><span className={styles.legendDot} style={{ background: '#f59e0b' }} />Đi trễ ({data.late})</div>
                    <div className={styles.legendItem}><span className={styles.legendDot} style={{ background: '#ef4444' }} />Vắng ({data.absent})</div>
                    <div className={styles.legendItem}><span className={styles.legendDot} style={{ background: '#8b5cf6' }} />Thiếu CO ({data.missingCheckout})</div>
                    <div className={styles.legendItem}><span className={styles.legendDot} style={{ background: '#64748b' }} />Ngày nghỉ ({data.dayOff})</div>
                  </div>
                </div>
              </div>

              {/* Highlights card */}
              <div className={styles.highlightCard}>
                <h3 className={styles.highlightTitle}>
                  <AlertTriangle size={16} /> Cần lưu ý
                </h3>

                {lateEmployees.length === 0 && missingCheckoutEmployees.length === 0 && absentEmployees.length === 0 && (
                  <div className={styles.highlightEmpty}>
                    <CheckCircle size={32} />
                    <span>Không có vấn đề cần lưu ý</span>
                  </div>
                )}

                {/* Late employees */}
                {lateEmployees.length > 0 && (
                  <div className={styles.highlightSection}>
                    <div className={styles.highlightSectionHeader}>
                      <Clock size={14} />
                      <span>Đi trễ ({lateEmployees.length})</span>
                    </div>
                    <div className={styles.highlightList}>
                      {lateEmployees.map((emp) => (
                        <div key={emp.id} className={styles.highlightItem}>
                          <span className={styles.highlightName}>{emp.fullName}</span>
                          <span className={`${styles.highlightTime} ${styles.lateTime}`}>{formatTime(emp.checkIn)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Missing checkout */}
                {missingCheckoutEmployees.length > 0 && (
                  <div className={styles.highlightSection}>
                    <div className={styles.highlightSectionHeader}>
                      <LogOut size={14} />
                      <span>Thiếu checkout ({missingCheckoutEmployees.length})</span>
                    </div>
                    <div className={styles.highlightList}>
                      {missingCheckoutEmployees.map((emp) => (
                        <div key={emp.id} className={styles.highlightItem}>
                          <span className={styles.highlightName}>{emp.fullName}</span>
                          <span className={styles.highlightTime}>{formatTime(emp.checkIn)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Absent employees */}
                {absentEmployees.length > 0 && (
                  <div className={styles.highlightSection}>
                    <div className={styles.highlightSectionHeader}>
                      <XCircle size={14} />
                      <span>Vắng mặt ({absentEmployees.length})</span>
                    </div>
                    <div className={styles.highlightList}>
                      {absentEmployees.map((emp) => (
                        <div key={emp.id} className={styles.highlightItem}>
                          <span className={styles.highlightName}>{emp.fullName}</span>
                          <span className={`${styles.highlightBadge} ${styles.absentBadge}`}>Vắng</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Employee table */}
            <div className={styles.tableWrapper}>
              <div className={styles.tableHeader}>
                <h2>Chi tiết hôm nay</h2>
                <span className={styles.badge}>{data.employees.length} nhân viên</span>
              </div>

              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Nhân viên</th>
                      <th>Giờ vào</th>
                      <th>Giờ ra</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.employees.map((emp) => {
                      const st = STATUS_MAP[emp.status] || { label: 'Không rõ', class: 'absent' };
                      return (
                        <tr key={emp.id}>
                          <td className={styles.empName}>{emp.fullName}</td>
                          <td className={styles.time}>{formatTime(emp.checkIn)}</td>
                          <td className={styles.time}>{formatTime(emp.checkOut)}</td>
                          <td>
                            <span className={`${styles.status} ${styles[st.class]}`}>{st.label}</span>
                          </td>
                        </tr>
                      );
                    })}
                    {data.employees.length === 0 && (
                      <tr>
                        <td colSpan={4} className={styles.empty}>Chưa có dữ liệu chấm công hôm nay</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
