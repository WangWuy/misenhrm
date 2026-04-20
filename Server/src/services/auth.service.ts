import * as jwt from "jsonwebtoken";
import * as bcrypt from "bcryptjs";
import { UserRole } from "../constants/permissions.constant";
import { env } from "../config/env";
import { User } from "../models/user.model";

// =====================================================
// Types
// =====================================================

export type AuthTokens = {
    accessToken: string;
    refreshToken: string;
    expiresIn: string;
};

export type AuthResult = {
    user: any;
    tokens: AuthTokens;
};

// =====================================================
// Secrets & Config
// =====================================================

const ACCESS_EXPIRES_IN = env.JWT_ACCESS_EXPIRES_IN;
const REFRESH_EXPIRES_IN = env.JWT_REFRESH_EXPIRES_IN;

const ACCESS_SECRET = env.JWT_ACCESS_SECRET as jwt.Secret;
const REFRESH_SECRET = env.JWT_REFRESH_SECRET as jwt.Secret;

const assertSecrets = () => {
    if (!ACCESS_SECRET) throw new Error("JWT_ACCESS_SECRET is missing");
    if (!REFRESH_SECRET) throw new Error("JWT_REFRESH_SECRET is missing");
};

// =====================================================
// Auth Service
// =====================================================

export const AuthService = {
    /**
     * Login with identifier (username) + password
     */
    async login(input: { identifier: string; password: string }): Promise<AuthResult> {
        assertSecrets();

        // 1. Find user by username
        const user = await User.findOne({
            where: { username: input.identifier, isDelete: false },
        });

        if (!user) {
            throw new Error("Tên đăng nhập hoặc mật khẩu không đúng");
        }

        // 2. Verify password
        const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
        if (!passwordValid) {
            throw new Error("Tên đăng nhập hoặc mật khẩu không đúng");
        }

        // 3. Check status
        if (user.status !== 1) {
            throw new Error("Tài khoản đã bị tạm khóa");
        }

        // 4. Sign tokens
        const accessToken = jwt.sign(
            { role: user.role, tokenVersion: user.tokenVersion },
            ACCESS_SECRET,
            { subject: String(user.id), expiresIn: ACCESS_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
        );

        const refreshToken = jwt.sign(
            { role: user.role, tokenVersion: user.tokenVersion },
            REFRESH_SECRET,
            { subject: String(user.id), expiresIn: REFRESH_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
        );

        // 5. Store refresh token hash + update lastLoginAt
        const refreshHash = await bcrypt.hash(refreshToken, 10);
        await user.update({ refreshTokenHash: refreshHash, lastLoginAt: new Date() });

        // 6. Return safe user data
        const safeUser = user.toSafeJSON();

        return {
            user: safeUser,
            tokens: { accessToken, refreshToken, expiresIn: ACCESS_EXPIRES_IN },
        };
    },

    /**
     * Refresh access token using refresh token
     */
    async refresh(refreshToken: string): Promise<AuthTokens> {
        assertSecrets();

        let payload: jwt.JwtPayload;
        try {
            payload = jwt.verify(refreshToken, REFRESH_SECRET) as jwt.JwtPayload;
        } catch {
            throw new Error("Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại");
        }

        const userId = typeof payload === "string" ? Number(payload) : Number(payload.sub);

        // Verify user exists and tokenVersion matches
        const user = await User.findByPk(userId);
        if (!user || user.isDelete) {
            throw new Error("Tài khoản không tồn tại");
        }
        if (user.tokenVersion !== payload.tokenVersion) {
            throw new Error("Phiên đăng nhập đã bị thu hồi");
        }

        const newAccessToken = jwt.sign(
            { role: user.role, tokenVersion: user.tokenVersion },
            ACCESS_SECRET,
            { subject: String(userId), expiresIn: ACCESS_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
        );

        const newRefreshToken = jwt.sign(
            { tokenVersion: user.tokenVersion },
            REFRESH_SECRET,
            { subject: String(userId), expiresIn: REFRESH_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
        );

        return {
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
            expiresIn: ACCESS_EXPIRES_IN
        };
    },

    /**
     * Logout — invalidate refresh token
     */
    async logout(userId: number): Promise<{ success: true }> {
        const user = await User.findByPk(userId);
        if (user) {
            await user.update({ refreshTokenHash: null, tokenVersion: (user.tokenVersion || 0) + 1 });
        }
        return { success: true };
    },

    /**
     * Verify access token (used by auth middleware)
     */
    verifyAccessToken(accessToken: string): { userId: number; role: UserRole } {
        assertSecrets();

        const payload = jwt.verify(accessToken, ACCESS_SECRET) as jwt.JwtPayload & {
            role?: number;
            tokenVersion?: number;
        };

        const userId = typeof payload === "string" ? Number(payload) : Number(payload.sub);
        return { userId, role: (payload.role as UserRole) ?? UserRole.EMPLOYEE };
    },
};

export default AuthService;

