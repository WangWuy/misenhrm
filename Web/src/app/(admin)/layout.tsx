'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Sidebar from '@/components/layout/Sidebar';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { useAuth } from '@/providers/AuthProvider';
import { canAccessPage } from '@/constants/permissions';
import styles from './layout.module.scss';

function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useAuth();

  const hasAccess = !!user && canAccessPage(user.role, pathname);

  useEffect(() => {
    if (isLoading || !user || hasAccess) return;
    router.replace('/attendance');
  }, [hasAccess, isLoading, router, user]);

  if (isLoading || !user || !hasAccess) {
    return null;
  }

  return (
    <div className={styles.layout}>
      <Sidebar />
      <main className={styles.main}>
        <div className={styles.content}>{children}</div>
      </main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <AdminShell>{children}</AdminShell>
    </AuthGuard>
  );
}
