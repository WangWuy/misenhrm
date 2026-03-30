'use client';

import { ReactNode, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { Permission, UserRole } from '@/constants/permissions';

// =====================================================
// PERMISSION GUARD
// =====================================================

interface PermissionGuardProps {
    permission?: Permission;
    permissions?: Permission[];
    anyPermissions?: Permission[];
    children: ReactNode;
    fallback?: ReactNode;
    redirectOnDeny?: boolean;
    redirectPath?: string;
}

/**
 * PermissionGuard — conditionally renders children based on user permissions.
 *
 * @example
 * <PermissionGuard permission={PERMISSIONS.EMPLOYEES.VIEW}>
 *   <EmployeeList />
 * </PermissionGuard>
 *
 * @example
 * <PermissionGuard anyPermissions={[PERMISSIONS.LEAVE.APPROVE, PERMISSIONS.LEAVE.MANAGE]}>
 *   <ApproveButton />
 * </PermissionGuard>
 */
export function PermissionGuard({
    permission,
    permissions,
    anyPermissions,
    children,
    fallback = null,
    redirectOnDeny = false,
    redirectPath = '/access-denied',
}: PermissionGuardProps) {
    const router = useRouter();
    const { hasPermission, hasAnyPermission, hasAllPermissions, isLoading } = useAuth();

    const hasAccess = useMemo(() => {
        if (permission) return hasPermission(permission);
        if (permissions && permissions.length > 0) return hasAllPermissions(permissions);
        if (anyPermissions && anyPermissions.length > 0) return hasAnyPermission(anyPermissions);
        return true;
    }, [permission, permissions, anyPermissions, hasPermission, hasAllPermissions, hasAnyPermission]);

    useEffect(() => {
        if (!isLoading && !hasAccess && redirectOnDeny) {
            router.push(redirectPath);
        }
    }, [isLoading, hasAccess, redirectOnDeny, redirectPath, router]);

    if (isLoading) return null;
    if (hasAccess) return <>{children}</>;
    if (redirectOnDeny) return null;
    return <>{fallback}</>;
}

/**
 * Hook to check permissions programmatically
 */
export function usePermissions() {
    const {
        user,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        isManager,
        isEmployee,
    } = useAuth();

    return {
        user,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        isManager,
        isEmployee,
    };
}

// =====================================================
// ROLE GUARD
// =====================================================

interface RoleGuardProps {
    roles: UserRole[];
    children: ReactNode;
    fallback?: ReactNode;
    redirectOnDeny?: boolean;
    redirectPath?: string;
}

/**
 * RoleGuard — checks role directly (no DB dependency).
 *
 * @example
 * <RoleGuard roles={[UserRole.ADMIN, UserRole.HR_MANAGER]}>
 *   <AdminPanel />
 * </RoleGuard>
 */
export function RoleGuard({
    roles,
    children,
    fallback = null,
    redirectOnDeny = true,
    redirectPath = '/access-denied',
}: RoleGuardProps) {
    const router = useRouter();
    const { user, isLoading } = useAuth();

    const hasAccess = user?.role ? roles.includes(user.role) : false;

    useEffect(() => {
        if (!isLoading && !hasAccess && redirectOnDeny) {
            router.push(redirectPath);
        }
    }, [isLoading, hasAccess, redirectOnDeny, redirectPath, router]);

    if (isLoading) return null;
    if (hasAccess) return <>{children}</>;
    if (redirectOnDeny) return null;
    return <>{fallback}</>;
}

export default PermissionGuard;
