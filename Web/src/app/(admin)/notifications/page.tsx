'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import TopBar from '@/components/layout/TopBar';
import { notificationApi } from '@/services/attendance.service';
import styles from './page.module.scss';

interface NotificationMetadata {
  userId?: number;
  employeeName?: string;
  date?: string;
  checkInTime?: string;
}

interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  metadata?: NotificationMetadata | null;
}

const PAGE_SIZE = 30;

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async (off: number) => {
    setLoading(true);
    try {
      const res = await notificationApi.getAll(PAGE_SIZE, off);
      const data = res.data.data;
      setTotal(data?.total ?? 0);
      if (off === 0) {
        setNotifications(data?.notifications ?? []);
      } else {
        setNotifications((prev) => [...prev, ...(data?.notifications ?? [])]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(0); }, [load]);

  const handleLoadMore = () => {
    const next = offset + PAGE_SIZE;
    setOffset(next);
    void load(next);
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } finally {
      setMarkingAll(false);
    }
  };

  const handleClick = async (notification: NotificationItem) => {
    if (!notification.isRead) {
      await notificationApi.markAsRead(notification.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n))
      );
    }
    if (
      notification.type === 'checkout_missing' &&
      notification.metadata?.userId &&
      notification.metadata?.date
    ) {
      router.push(`/attendance?userId=${notification.metadata.userId}&date=${notification.metadata.date}`);
    }
  };

  const formatTime = (iso: string) => {
    const date = new Date(iso);
    const now = new Date();
    const diffMin = Math.floor((now.getTime() - date.getTime()) / 60000);
    if (diffMin < 1) return 'Vừa xong';
    if (diffMin < 60) return `${diffMin} phút trước`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} giờ trước`;
    return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <>
      <TopBar
        title="Thông báo"
        subtitle={total > 0 ? `${total} thông báo` : undefined}
        actions={
          unreadCount > 0 ? (
            <button className={styles.btnMarkAll} onClick={handleMarkAllRead} disabled={markingAll}>
              {markingAll ? 'Đang xử lý...' : `Đánh dấu tất cả đã đọc (${unreadCount})`}
            </button>
          ) : undefined
        }
      />

      <div className={styles.page}>
        <div className={styles.card}>
          {loading && notifications.length === 0 && (
            <div className={styles.empty}>Đang tải...</div>
          )}

          {!loading && notifications.length === 0 && (
            <div className={styles.empty}>Không có thông báo nào</div>
          )}

          {notifications.map((notification) => (
            <div
              key={notification.id}
              className={`${styles.item} ${!notification.isRead ? styles.unread : ''} ${
                notification.type === 'checkout_missing' ? styles.clickable : ''
              }`}
              onClick={() => void handleClick(notification)}
            >
              <div className={styles.icon}>
                {notification.type === 'checkout_missing' ? '⚠️' : '📢'}
              </div>
              <div className={styles.content}>
                <p className={styles.title}>{notification.title}</p>
                <p className={styles.message}>{notification.message}</p>
                <span className={styles.time}>{formatTime(notification.createdAt)}</span>
              </div>
              {!notification.isRead && <div className={styles.dot} />}
            </div>
          ))}

          {notifications.length < total && (
            <button
              className={styles.btnLoadMore}
              onClick={handleLoadMore}
              disabled={loading}
            >
              {loading ? 'Đang tải...' : `Xem thêm (${total - notifications.length} còn lại)`}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
