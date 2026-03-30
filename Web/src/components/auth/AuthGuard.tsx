'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { canAccessPage, getDefaultPathForRole } from '@/constants/permissions';
import styles from './auth-loader.module.scss';

interface AuthGuardProps {
    children: React.ReactNode;
    requireAuth?: boolean;
}

function AuthLoader({ message = 'Đang kiểm tra...' }: { message?: string }) {
    return (
        <div className={styles.container}>
            <div className={styles.content}>
                <div className={styles.spinnerWrapper}>
                    <div className={styles.spinnerTrack} />
                    <div className={styles.spinnerArc} />
                </div>
                <p className={styles.message}>{message}</p>
            </div>
        </div>
    );
}

export function AuthGuard({ children, requireAuth = true }: AuthGuardProps) {
    const router = useRouter();
    const pathname = usePathname();
    const { user, isAuthenticated, isLoading } = useAuth();

    useEffect(() => {
        if (isLoading) return;

        if (requireAuth) {
            if (!isAuthenticated) {
                if (typeof window !== 'undefined') {
                    sessionStorage.setItem('redirectAfterLogin', pathname);
                }
                router.push('/login');
            }
            return;
        }

        // If route is login but user is already authenticated
        if (!requireAuth && isAuthenticated && pathname === '/login' && user?.role) {
            let redirectPath = getDefaultPathForRole(user.role);
            if (typeof window !== 'undefined') {
                const storedRedirect = sessionStorage.getItem('redirectAfterLogin');
                if (
                    storedRedirect &&
                    storedRedirect !== '/login' &&
                    storedRedirect !== '/' &&
                    canAccessPage(user.role, storedRedirect)
                ) {
                    redirectPath = storedRedirect;
                    sessionStorage.removeItem('redirectAfterLogin');
                }
            }
            router.push(redirectPath);
        }
    }, [isLoading, requireAuth, isAuthenticated, router, pathname, user]);

    if (isLoading) {
        return <AuthLoader />;
    }

    if (requireAuth && !isAuthenticated) {
        return <AuthLoader message="Đang chuyển hướng..." />;
    }

    if (!requireAuth && isAuthenticated && pathname === '/login') {
        return <AuthLoader message="Đang chuyển hướng..." />;
    }

    return <>{children}</>;
}
