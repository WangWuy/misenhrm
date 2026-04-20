import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import { authLimiter } from '../middlewares/rate-limit.middleware';
import { loginSchema, refreshTokenSchema, updateProfileSchema } from '../validators/user.validator';
import { AuthService } from '../services/auth.service';
import { User } from '../models/user.model';
import { OK } from '../utils/response.helper';
import { uploadAvatar } from '../middlewares/upload.middleware';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import path from 'path';
import fs from 'fs';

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
 * Update current user's profile (fullName, phone, username)
 */
router.put('/profile', requireAuth, validateBody(updateProfileSchema), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user.id;
        const { fullName, phone, username } = req.body;

        const user = await User.findByPk(userId);
        if (!user || user.isDelete) {
            return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại' });
        }

        const updates: Record<string, unknown> = {};
        if (fullName !== undefined) updates.fullName = fullName;
        if (phone !== undefined) updates.phone = phone;

        if (username !== undefined) {
            const existingUser = await User.findOne({
                where: {
                    id: { [Op.ne]: userId },
                    username,
                    isDelete: false,
                },
                attributes: ['id'],
            });

            if (existingUser) {
                return res.status(400).json({ success: false, message: 'Tên đăng nhập đã được sử dụng' });
            }

            updates.username = username;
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

/**
 * PATCH /api/auth/avatar
 * Upload avatar for current user
 */
router.patch('/avatar', requireAuth, (req: Request, res: Response, next: NextFunction) => {
    uploadAvatar(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ success: false, message: err.message });
        }
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Vui lòng chọn file ảnh' });
        }

        try {
            const userId = (req as any).user.id;
            const user = await User.findByPk(userId);
            if (!user || user.isDelete) {
                fs.unlinkSync(req.file.path);
                return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại' });
            }

            // Delete old avatar file if exists
            if (user.avatarUrl) {
                const oldPath = path.join(process.cwd(), user.avatarUrl.replace(/^\//, ''));
                if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
            }

            const avatarUrl = `/uploads/avatars/${req.file.filename}`;
            await user.update({ avatarUrl });
            OK.Result(res, user.toSafeJSON(), 'Cập nhật ảnh đại diện thành công');
        } catch (error) {
            next(error);
        }
    });
});

export default router;
