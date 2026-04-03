/**
 * Permission Constants for MisenHR Backend
 * Must stay in sync with Frontend constants/permissions.ts
 */

// =====================================================
// USER ROLES
// =====================================================

export enum UserRole {
    MANAGER = 1,
    EMPLOYEE = 2,
}

// =====================================================
// PERMISSION DEFINITIONS
// =====================================================

export const PERMISSIONS = {
    USERS: {
        VIEW: 'users.view',
        CREATE: 'users.create',
        UPDATE: 'users.update',
        DELETE: 'users.delete',
    },
    EMPLOYEES: {
        VIEW: 'employees.view',
        CREATE: 'employees.create',
        UPDATE: 'employees.update',
        DELETE: 'employees.delete',
        VIEW_SALARY: 'employees.view_salary',
    },
    ATTENDANCE: {
        VIEW: 'attendance.view',
        VIEW_ALL: 'attendance.view_all',
        CHECK_IN: 'attendance.check_in',
        MANAGE: 'attendance.manage',
        EXPORT: 'attendance.export',
    },
    LEAVE: {
        VIEW_OWN: 'leave.view_own',
        VIEW_ALL: 'leave.view_all',
        REQUEST: 'leave.request',
        APPROVE: 'leave.approve',
        MANAGE: 'leave.manage',
    },
    PAYROLL: {
        VIEW_OWN: 'payroll.view_own',
        VIEW_ALL: 'payroll.view_all',
        MANAGE: 'payroll.manage',
        EXPORT: 'payroll.export',
    },
    AUDIT_LOGS: {
        VIEW: 'audit_logs.view',
        EXPORT: 'audit_logs.export',
    },
    SETTINGS: {
        VIEW: 'settings.view',
        MANAGE: 'settings.manage',
    },
} as const;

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
// ROLE PERMISSIONS MAPPING
// =====================================================

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
    [UserRole.MANAGER]: ALL_PERMISSIONS,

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
