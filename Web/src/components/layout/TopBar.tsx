'use client';

import { useState } from 'react';
import { useAuth } from '@/providers/AuthProvider';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { API_BASE_URL } from '@/config';
import NotificationBell from './NotificationBell';
import styles from './TopBar.module.scss';

function getAvatarSrc(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('http')) return avatarUrl;
  return `${API_BASE_URL}${avatarUrl}`;
}

interface TopBarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export default function TopBar({ title, subtitle, actions }: TopBarProps) {
  const { logout, user } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleConfirmLogout = () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    void logout();
  };

  return (
    <>
      <header className={styles.topbar}>
        <div className={styles.info}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
        </div>
        <div className={styles.right}>
          {actions && <div className={styles.actions}>{actions}</div>}
          {user && (
            <div className={styles.userInfo}>
              <div className={styles.avatar}>
                {user.avatarUrl ? (
                  <img src={getAvatarSrc(user.avatarUrl)!} alt={user.fullName || ''} className={styles.avatarImg} />
                ) : (
                  <span className={styles.avatarFallback}>
                    {(user.fullName || user.email || '?').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <span className={styles.userName}>{user.fullName || user.email}</span>
            </div>
          )}
          <button
            type="button"
            className={styles.logoutButton}
            onClick={() => setShowLogoutConfirm(true)}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
          </button>
          <NotificationBell />
        </div>
      </header>

      <ConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={handleConfirmLogout}
        title="Xác nhận đăng xuất"
        message="Bạn có chắc chắn muốn đăng xuất khỏi hệ thống?"
        confirmText="Đăng xuất"
        cancelText="Hủy"
        variant="danger"
      />
    </>
  );
}
