import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import { authLimiter } from '../middlewares/rate-limit.middleware';
import { loginSchema, refreshTokenSchema, updateProfileSchema } from '../validators/user.validator';
import { AuthService } from '../services/auth.service';
import { User } from '../models/user.model';
import { OK } from '../utils/response.helper';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';

const router = Router();

/**
 * POST /api/auth/login
 */
router.post('/login', authLimiter, validateBody(loginSchema), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const result = await AuthService.login(req.body);
        OK.Result(res, result, 'Đăng nhập thành công');
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/auth/refresh
 */
router.post('/refresh', validateBody(refreshTokenSchema), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tokens = await AuthService.refresh(req.body.refreshToken);
        OK.Result(res, tokens);
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user.id;
        await AuthService.logout(userId);
        OK.Result(res, null, 'Đăng xuất thành công');
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/auth/me
 */
router.get('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user.id;
        const user = await User.findByPk(userId);
        if (!user || user.isDelete) {
            return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại' });
        }
        OK.Result(res, user.toSafeJSON());
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/auth/profile
 * Update current user's profile (fullName, phone, email)
 */
router.put('/profile', requireAuth, validateBody(updateProfileSchema), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user.id;
        const { fullName, phone, email } = req.body;

        const user = await User.findByPk(userId);
        if (!user || user.isDelete) {
            return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại' });
        }

        const updates: Record<string, unknown> = {};
        if (fullName !== undefined) updates.fullName = fullName;
        if (phone !== undefined) updates.phone = phone;

        if (email !== undefined) {
            const existingUser = await User.findOne({
                where: {
                    id: { [Op.ne]: userId },
                    email,
                    isDelete: false,
                },
                attributes: ['id'],
            });

            if (existingUser) {
                return res.status(400).json({ success: false, message: 'Email đã được sử dụng' });
            }

            updates.email = email;
        }

        await user.update(updates);
        OK.Result(res, user.toSafeJSON(), 'Cập nhật thông tin thành công');
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/auth/change-password
 * Change current user's password
 */
router.put('/change-password', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user.id;
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ mật khẩu cũ và mới' });
        }
        if (newPassword.length < 8) {
            return res.status(400).json({ success: false, message: 'Mật khẩu mới tối thiểu 8 ký tự' });
        }

        const user = await User.findByPk(userId);
        if (!user || user.isDelete) {
            return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại' });
        }

        const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isValid) {
            return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không đúng' });
        }

        // Use virtual field to trigger beforeSave hook for hashing
        user.password = newPassword;
        await user.save();

        // Increment tokenVersion to invalidate all existing sessions
        await user.update({ tokenVersion: (user.tokenVersion || 0) + 1 });

        OK.Result(res, null, 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
    } catch (error) {
        next(error);
    }
});

export default router;
