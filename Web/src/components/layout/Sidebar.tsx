'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/providers/AuthProvider';
import { canAccessPage } from '@/constants/permissions';
import styles from './Sidebar.module.scss';

const NAV_ITEMS = [
  { href: '/dashboard', icon: '📊', label: 'Tổng quan' },
  { href: '/attendance', icon: '⏱️', label: 'Chấm công' },
  { href: '/employees', icon: '👥', label: 'Nhân viên' },
  // { href: '/devices', icon: '📡', label: 'Thiết bị' }, // HIDDEN AS PER REQUEST
  { href: '/profile', icon: '👤', label: 'Hồ sơ' },
  { href: '/settings', icon: '⚙️', label: 'Cài đặt' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { user } = useAuth();

  const visibleItems = user
    ? NAV_ITEMS.filter((item) => canAccessPage(user.role, item.href))
    : [];

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
      {/* Logo */}
      <div className={styles.logo}>
        <Image src="/logo.png" alt="MisenHR Logo" width={36} height={36} className={styles.logoImage} />
        {!collapsed && <span className={styles.logoText}>MisenHR</span>}
      </div>

      {/* Navigation */}
      <nav className={styles.nav}>
        {visibleItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.navItem} ${isActive ? styles.active : ''}`}
              title={collapsed ? item.label : undefined}
            >
              <span className={styles.icon}>{item.icon}</span>
              {!collapsed && <span className={styles.label}>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <button
        className={styles.toggle}
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? 'Mở sidebar' : 'Thu gọn sidebar'}
      >
        <span className={styles.toggleIcon}>{collapsed ? '»' : '«'}</span>
      </button>
    </aside>
  );
}
