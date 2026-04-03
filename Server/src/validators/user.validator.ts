import { z } from 'zod';
import { UserRole } from '../constants/permissions.constant';

const isSupportedRole = (role: number) =>
    role === UserRole.MANAGER || role === UserRole.EMPLOYEE;

const PHONE_REGEX = /^[0-9+\-\s()]{9,15}$/;

/** Login */
export const loginSchema = z.object({
    identifier: z.string().min(1, 'Tài khoản là bắt buộc'),
    password: z.string().min(1, 'Mật khẩu là bắt buộc')
});

/** Refresh token */
export const refreshTokenSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required')
});

/** Create user (admin creates) */
export const createUserSchema = z.object({
    email: z.string().email('Email không hợp lệ'),
    password: z.string()
        .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
        .max(72, 'Mật khẩu không được quá 72 ký tự'),
    fullName: z.string()
        .min(1, 'Họ tên là bắt buộc')
        .max(255, 'Họ tên không được quá 255 ký tự'),
    phone: z.string()
        .regex(/^[0-9+\-\s()]{9,15}$/, 'Số điện thoại phải có 9-15 ký tự')
        .optional(),
    role: z.number()
        .int('Role phải là số nguyên')
        .refine(isSupportedRole, 'Role không hợp lệ'),
    status: z.number()
        .int('Status phải là số nguyên')
        .min(-1, 'Status không hợp lệ')
        .max(1, 'Status không hợp lệ')
        .default(1),
    position: z.string().max(255).optional(),
});

/** Update user */
export const updateUserSchema = z.object({
    email: z.string().email('Email không hợp lệ').optional(),
    fullName: z.string().min(1).max(255).optional(),
    phone: z.string().regex(/^[0-9+\-\s()]{9,15}$/, 'Số điện thoại không hợp lệ').optional(),
    role: z.number().int('Role phải là số nguyên').refine(isSupportedRole, 'Role không hợp lệ').optional(),
    status: z.number().int().min(-1).max(1).optional(),
    position: z.string().max(255).optional(),
});

/** Update own profile */
export const updateProfileSchema = z.object({
    fullName: z.string().trim().min(1, 'Họ tên là bắt buộc').max(255, 'Họ tên không được quá 255 ký tự').optional(),
    phone: z
        .union([z.string(), z.null(), z.undefined()])
        .transform((value) => {
            if (value === undefined) return undefined;
            if (value === null) return null;
            const trimmed = value.trim();
            return trimmed.length ? trimmed : null;
        })
        .refine(
            (value) => value === undefined || value === null || PHONE_REGEX.test(value),
            'Số điện thoại không hợp lệ'
        ),
    email: z.string().trim().toLowerCase().email('Email không hợp lệ').optional(),
});

/** Change password */
export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, 'Mật khẩu hiện tại là bắt buộc'),
    newPassword: z.string()
        .min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự')
        .max(72, 'Mật khẩu mới không được quá 72 ký tự')
});

/** User query params */
export const userQuerySchema = z.object({
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().optional().default(10),
    search: z.string().optional(),
    role: z.coerce.number().int('Role phải là số nguyên').refine(isSupportedRole, 'Role không hợp lệ').optional(),
    status: z.coerce.number().int().min(-1).max(1).optional(),
    sortBy: z.string().default('id'),
    sortOrder: z.enum(['asc', 'desc']).default('desc')
});

/** User ID param */
export const userIdSchema = z.object({
    id: z.string().regex(/^\d+$/, 'ID phải là số').transform(Number)
});
