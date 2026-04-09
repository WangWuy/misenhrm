/**
 * Permission Constants for MisenHR Frontend
 * Adapted from OvalXanh — roles & permissions redesigned for HRM domain
 */

import { UserRole } from '@/types/user';
export { UserRole } from '@/types/user';

// =====================================================
// PERMISSION DEFINITIONS
// =====================================================

export const PERMISSIONS = {
    // User / Account Management
    USERS: {
        VIEW: 'users.view',
        CREATE: 'users.create',
        UPDATE: 'users.update',
        DELETE: 'users.delete',
    },

    // Employee Management
    EMPLOYEES: {
        VIEW: 'employees.view',
        CREATE: 'employees.create',
        UPDATE: 'employees.update',
        DELETE: 'employees.delete',
        VIEW_SALARY: 'employees.view_salary',
    },

    // Attendance / Chấm Công
    ATTENDANCE: {
        VIEW: 'attendance.view',
        VIEW_ALL: 'attendance.view_all',
        CHECK_IN: 'attendance.check_in',
        MANAGE: 'attendance.manage',
        EXPORT: 'attendance.export',
    },

    // Leave / Nghỉ Phép
    LEAVE: {
        VIEW_OWN: 'leave.view_own',
        VIEW_ALL: 'leave.view_all',
        REQUEST: 'leave.request',
        APPROVE: 'leave.approve',
        MANAGE: 'leave.manage',
    },

    // Payroll / Bảng Lương
    PAYROLL: {
        VIEW_OWN: 'payroll.view_own',
        VIEW_ALL: 'payroll.view_all',
        MANAGE: 'payroll.manage',
        EXPORT: 'payroll.export',
    },

    // Audit Logs
    AUDIT_LOGS: {
        VIEW: 'audit_logs.view',
        EXPORT: 'audit_logs.export',
    },

    // Settings
    SETTINGS: {
        VIEW: 'settings.view',
        MANAGE: 'settings.manage',
    },
} as const;

// =====================================================
// PERMISSION GROUPS (for UI display)
// =====================================================

export const PERMISSION_GROUPS = [
    { key: 'USERS', label: 'Người dùng', permissions: PERMISSIONS.USERS },
    { key: 'EMPLOYEES', label: 'Nhân viên', permissions: PERMISSIONS.EMPLOYEES },
    { key: 'ATTENDANCE', label: 'Chấm công', permissions: PERMISSIONS.ATTENDANCE },
    { key: 'LEAVE', label: 'Nghỉ phép', permissions: PERMISSIONS.LEAVE },
    { key: 'PAYROLL', label: 'Bảng lương', permissions: PERMISSIONS.PAYROLL },
    { key: 'AUDIT_LOGS', label: 'Nhật ký', permissions: PERMISSIONS.AUDIT_LOGS },
    { key: 'SETTINGS', label: 'Cài đặt', permissions: PERMISSIONS.SETTINGS },
] as const;

// =====================================================
// TYPE DEFINITIONS
// =====================================================

type PermissionValues<T> = T extends object
    ? T extends readonly unknown[]
    ? never
    : { [K in keyof T]: PermissionValues<T[K]> }[keyof T]
    : T;

export type Permission = PermissionValues<typeof PERMISSIONS>;

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS).flatMap(
    (category) => Object.values(category)
) as Permission[];

// =====================================================
// ROLE LABELS
// =====================================================

export const ROLE_LABELS: Record<UserRole, string> = {
    [UserRole.MANAGER]: 'Quản lý',
    [UserRole.EMPLOYEE]: 'Nhân viên',
};

// =====================================================
// ROLE PERMISSIONS MAPPING
// =====================================================

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
    // MANAGER — Full access
    [UserRole.MANAGER]: ALL_PERMISSIONS,

    // EMPLOYEE — Can view attendance board & schedule of all employees
    [UserRole.EMPLOYEE]: [
        PERMISSIONS.ATTENDANCE.VIEW,
        PERMISSIONS.ATTENDANCE.VIEW_ALL,
        PERMISSIONS.ATTENDANCE.CHECK_IN,

        PERMISSIONS.LEAVE.VIEW_OWN,
        PERMISSIONS.LEAVE.REQUEST,

        PERMISSIONS.PAYROLL.VIEW_OWN,
    ],
};

// =====================================================
// HELPER FUNCTIONS
// =====================================================

export const getRolePermissions = (role: UserRole): Permission[] => {
    return ROLE_PERMISSIONS[role] || [];
};

export const roleHasPermission = (role: UserRole, permission: Permission): boolean => {
    return getRolePermissions(role).includes(permission);
};

export const roleHasAllPermissions = (role: UserRole, permissions: Permission[]): boolean => {
    const rolePermissions = getRolePermissions(role);
    return permissions.every((perm) => rolePermissions.includes(perm));
};

export const roleHasAnyPermission = (role: UserRole, permissions: Permission[]): boolean => {
    const rolePermissions = getRolePermissions(role);
    return permissions.some((perm) => rolePermissions.includes(perm));
};

export const userHasPermission = (
    user: { role?: UserRole } | null | undefined,
    permission: Permission
): boolean => {
    if (!user?.role) return false;
    return roleHasPermission(user.role, permission);
};

// =====================================================
// ROLE-BASED PAGE ACCESS
// =====================================================

const ALL_ROLES = [UserRole.MANAGER, UserRole.EMPLOYEE];
const MANAGER_ONLY = [UserRole.MANAGER];

export const ROLE_PAGE_ACCESS: Record<string, UserRole[]> = {
    '/dashboard':     MANAGER_ONLY,
    '/employees':     MANAGER_ONLY,
    '/attendance':    ALL_ROLES,
    '/leave':         ALL_ROLES,
    '/payroll':       MANAGER_ONLY,
    '/audit-logs':    MANAGER_ONLY,
    '/users':         MANAGER_ONLY,
    '/devices':       MANAGER_ONLY,
    '/settings':      MANAGER_ONLY,
    '/profile':        ALL_ROLES,
    '/notifications':  ALL_ROLES,
};

export const canAccessPage = (role: UserRole, path: string): boolean => {
    const matchedRoute = Object.keys(ROLE_PAGE_ACCESS)
        .sort((a, b) => b.length - a.length)
        .find(route => path === route || path.startsWith(route + '/'));

    if (!matchedRoute) return true;
    return ROLE_PAGE_ACCESS[matchedRoute].includes(role);
};

export const getDefaultPathForRole = (role: UserRole): string => {
    return role === UserRole.EMPLOYEE ? '/attendance' : '/dashboard';
};
