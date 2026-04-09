'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { notificationApi } from '@/services/attendance.service';
import { useSocket } from '@/hooks/useSocket';
import { useAuth } from '@/providers/AuthProvider';
import styles from './NotificationBell.module.scss';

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

export default function NotificationBell() {
  const router = useRouter();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadUnreadCount = useCallback(async () => {
    if (!user) return;
    try {
      const res = await notificationApi.getUnreadCount();
      setUnread(res.data.data?.count || 0);
    } catch {
      // Ignore badge refresh errors.
    }
  }, [user]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await notificationApi.getAll(15, 0);
      setNotifications(res.data.data?.notifications || []);
    } catch {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadUnreadCount();
  }, [loadUnreadCount, user]);

  useSocket('checkout:missing', () => {
    void loadUnreadCount();
    if (open) {
      void loadNotifications();
    }
  }, !!user);

  useSocket('attendance:updated', () => {
    if (open) {
      void loadNotifications();
    }
  }, !!user);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const toggleOpen = async () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      await loadNotifications();
      await loadUnreadCount();
    }
  };

  const handleMarkAllRead = async () => {
    await notificationApi.markAllAsRead();
    setUnread(0);
    setNotifications((prev) => prev.map((notification) => ({ ...notification, isRead: true })));
  };

  const handleNotificationClick = async (notification: NotificationItem) => {
    if (!notification.isRead) {
      await notificationApi.markAsRead(notification.id);
      setUnread((prev) => Math.max(0, prev - 1));
      setNotifications((prev) =>
        prev.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item))
      );
    }

    if (
      notification.type === 'checkout_missing' &&
      notification.metadata?.userId &&
      notification.metadata?.date
    ) {
      setOpen(false);
      router.push(
        `/attendance?userId=${notification.metadata.userId}&date=${notification.metadata.date}`
      );
    }
  };

  const formatTime = (iso: string) => {
    const date = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Vừa xong';
    if (diffMin < 60) return `${diffMin} phút trước`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} giờ trước`;
    return date.toLocaleDateString('vi-VN');
  };

  if (!user) return null;

  return (
    <div className={styles.wrapper} ref={dropdownRef}>
      <button className={styles.bell} onClick={toggleOpen} aria-label="Thông báo">
        🔔
        {unread > 0 && <span className={styles.badge}>{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className={styles.dropdown}>
          <div className={styles.header}>
            <h3>Thông báo</h3>
            {unread > 0 && (
              <button className={styles.markAll} onClick={handleMarkAllRead}>
                Đánh dấu tất cả đã đọc
              </button>
            )}
          </div>

          <div className={styles.list}>
            {loading && <div className={styles.loadingText}>Đang tải...</div>}

            {!loading && notifications.length === 0 && (
              <div className={styles.empty}>Không có thông báo nào</div>
            )}

            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={`${styles.item} ${!notification.isRead ? styles.unread : ''}`}
                onClick={() => void handleNotificationClick(notification)}
              >
                <div className={styles.itemIcon}>
                  {notification.type === 'checkout_missing' ? '⚠️' : '📢'}
                </div>
                <div className={styles.itemContent}>
                  <p className={styles.itemTitle}>{notification.title}</p>
                  <p className={styles.itemMessage}>{notification.message}</p>
                  <span className={styles.itemTime}>{formatTime(notification.createdAt)}</span>
                </div>
                {!notification.isRead && <div className={styles.dot} />}
              </div>
            ))}
          </div>

          <div className={styles.footer}>
            <button
              className={styles.viewAll}
              onClick={() => { setOpen(false); router.push('/notifications'); }}
            >
              Xem tất cả thông báo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
