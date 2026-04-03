// =====================================================
// User Type for MisenHR
// =====================================================

export enum UserRole {
    MANAGER = 1,
    EMPLOYEE = 2,
}

export enum UserStatus {
    ACTIVE = 1,
    INACTIVE = 0,
    SUSPENDED = -1,
}

export interface User {
    id: number;
    email: string;
    username?: string | null;
    fullName?: string | null;
    phone?: string | null;
    role: UserRole;
    status: UserStatus;
    avatarUrl?: string | null;
    position?: string | null;
    employeeCode?: string | null;
    fingerprintId?: number | null;
    hireDate?: string | null;
    resignDate?: string | null;
}
