import { Request, Response, NextFunction } from 'express';
import {
    Permission,
    getRolePermissions,
    roleHasAllPermissions,
    roleHasAnyPermission,
    roleHasPermission,
} from '../constants/permissions.constant';
import { UserRole } from '../constants/permissions.constant';

// Extend Express Request type
declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string;
                role: UserRole;
            };
        }
    }
}

/**
 * Middleware to check if user has ALL required permissions
 * Uses hardcoded role-based permissions (no DB lookup yet)
 */
export const checkPermission = (...requiredPermissions: Permission[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = req.user;

            if (!user) {
                return res.status(401).json({
                    success: false,
                    error: 'Vui lòng đăng nhập để tiếp tục',
                });
            }

            const hasAll = roleHasAllPermissions(user.role, requiredPermissions);

            if (!hasAll) {
                console.warn(
                    `⚠️ Permission denied: User ${user.id} (role: ${user.role}) tried to access resource requiring: ${requiredPermissions.join(', ')}`
                );
                return res.status(403).json({
                    success: false,
                    error: 'Bạn không có quyền thực hiện thao tác này',
                    required: requiredPermissions,
                });
            }

            next();
        } catch (error) {
            next(error);
        }
    };
};

/**
 * Middleware to check if user has ANY of the specified permissions
 */
export const checkAnyPermission = (...permissions: Permission[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = req.user;

            if (!user) {
                return res.status(401).json({
                    success: false,
                    error: 'Vui lòng đăng nhập để tiếp tục',
                });
            }

            const hasAny = roleHasAnyPermission(user.role, permissions);

            if (!hasAny) {
                return res.status(403).json({
                    success: false,
                    error: 'Bạn không có quyền thực hiện thao tác này',
                });
            }

            next();
        } catch (error) {
            next(error);
        }
    };
};

/**
 * Middleware to check resource ownership
 */
export const checkOwnership = (
    getResourceOwnerId: (req: Request) => Promise<string | number | null> | string | number | null,
    fullAccessPermission?: Permission
) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = req.user;

            if (!user) {
                return res.status(401).json({
                    success: false,
                    error: 'Vui lòng đăng nhập để tiếp tục',
                });
            }

            if (fullAccessPermission && roleHasPermission(user.role, fullAccessPermission)) {
                return next();
            }

            const ownerId = await getResourceOwnerId(req);

            if (ownerId === null) {
                return res.status(404).json({
                    success: false,
                    error: 'Không tìm thấy tài nguyên',
                });
            }

            if (String(ownerId) !== String(user.id)) {
                return res.status(403).json({
                    success: false,
                    error: 'Bạn không có quyền truy cập tài nguyên này',
                });
            }

            next();
        } catch (error) {
            next(error);
        }
    };
};

/**
 * Middleware to require specific roles
 */
export const requireRole = (...allowedRoles: UserRole[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = req.user;

            if (!user) {
                return res.status(401).json({
                    success: false,
                    error: 'Vui lòng đăng nhập để tiếp tục',
                });
            }

            if (!allowedRoles.includes(user.role)) {
                return res.status(403).json({
                    success: false,
                    error: 'Vai trò của bạn không được phép truy cập',
                });
            }

            next();
        } catch (error) {
            next(error);
        }
    };
};

export const getUserPermissions = (role: UserRole): Permission[] => {
    return getRolePermissions(role);
};
