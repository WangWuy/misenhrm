'use client';

import TopBar from '@/components/layout/TopBar';
import styles from './page.module.scss';


export default function SettingsPage() {
  return (
    <>
      <TopBar
        title="Cài đặt"
        subtitle="Cấu hình hệ thống"
      />
      <div className={styles.page}>
        <div className={styles.empty}>
          Hiện tại tính năng cài đặt tự động dựa trên nhật ký chấm công (Log-based) đã được kích hoạt. Không cần thiết lập ca làm việc thủ công.
        </div>
      </div>
    </>
  );
}
