'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, Info, X } from 'lucide-react';
import { useVersionCheck } from '@/hooks/useVersionCheck';
import styles from './UpdateBanner.module.scss';

export function UpdateBanner() {
    const { hasUpdate, newVersion, dismiss, refresh } = useVersionCheck();
    const router = useRouter();

    if (!hasUpdate) return null;

    return (
        <div className={styles.banner} role="status" aria-live="polite">
            <div className={styles.content}>
                <div className={styles.iconWrapper}>
                    <RefreshCw className={styles.icon} aria-hidden="true" />
                </div>

                <p className={styles.message}>
                    <strong>Có bản cập nhật mới</strong>
                    {newVersion && <span className={styles.version}>v{newVersion}</span>}
                </p>

                <div className={styles.actions}>
                    <button
                        className={styles.whatsNewButton}
                        onClick={() => router.push('/changelog')}
                        aria-label="Xem nội dung cập nhật"
                    >
                        <Info className={styles.whatsNewIcon} />
                        Xem có gì mới
                    </button>

                    <button
                        className={styles.refreshButton}
                        onClick={refresh}
                        aria-label="Tải lại trang để cập nhật"
                    >
                        Tải lại ngay
                    </button>
                </div>

                <button
                    className={styles.dismissButton}
                    onClick={dismiss}
                    aria-label="Đóng thông báo cập nhật"
                >
                    <X className={styles.dismissIcon} />
                </button>
            </div>
        </div>
    );
}
