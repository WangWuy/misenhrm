import api from '@/lib/api';
import { ApiResponse } from '@/types/api-response';
import {
    LoginRequest,
    AuthResult,
    RefreshTokenResponse,
    RefreshTokenRequest,
} from '@/types/auth';
import { User } from '@/types/user';

// =====================================================
// Token Storage Keys
// =====================================================

const STORAGE_KEYS = {
    ACCESS_TOKEN: 'accessToken',
    REFRESH_TOKEN: 'refreshToken',
    USER: 'user',
    REMEMBERED_IDENTIFIER: 'rememberedIdentifier',
    REMEMBERED_PASSWORD: 'rememberedPassword',
} as const;

// =====================================================
// Auth Service
// =====================================================

export const authService = {
    // ==================== Token Management ====================

    saveToken(token: string): void {
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token);
            document.cookie = `accessToken=${token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
        }
    },

    getToken(): string | null {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
        }
        return null;
    },

    saveRefreshToken(token: string): void {
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, token);
        }
    },

    getRefreshToken(): string | null {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
        }
        return null;
    },

    hasToken(): boolean {
        return !!this.getToken();
    },

    removeTokens(): void {
        if (typeof window !== 'undefined') {
            localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
            localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
            localStorage.removeItem(STORAGE_KEYS.USER);
            document.cookie = 'accessToken=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        }
    },

    // ==================== User Management ====================

    saveUser(user: User): void {
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
        }
    },

    getStoredUser(): User | null {
        if (typeof window !== 'undefined') {
            const userStr = localStorage.getItem(STORAGE_KEYS.USER);
            if (userStr) {
                try {
                    return JSON.parse(userStr);
                } catch {
                    return null;
                }
            }
        }
        return null;
    },

    isAuthenticated(): boolean {
        return this.hasToken() && !!this.getStoredUser();
    },

    // ==================== API Calls ====================

    async login(credentials: LoginRequest): Promise<AuthResult | null> {
        try {
            const response = await api.post<ApiResponse<AuthResult>>('/auth/login', credentials);

            if (response.data.success && response.data.data) {
                const authData = response.data.data;
                this.saveToken(authData.tokens.accessToken);
                this.saveRefreshToken(authData.tokens.refreshToken);
                this.saveUser(authData.user);
                return authData;
            }
            return null;
        } catch (error) {
            console.error('Login failed:', error);
            throw error;
        }
    },

    async logout(): Promise<void> {
        try {
            await api.post('/auth/logout');
        } catch (error) {
            console.error('Logout API failed:', error);
        } finally {
            this.removeTokens();
        }
    },

    async refreshToken(): Promise<RefreshTokenResponse | null> {
        const refreshToken = this.getRefreshToken();
        if (!refreshToken) {
            console.error('No refresh token available');
            return null;
        }

        try {
            const requestData: RefreshTokenRequest = { refreshToken };
            const response = await api.post<ApiResponse<RefreshTokenResponse>>(
                '/auth/refresh',
                requestData
            );

            if (response.data.success && response.data.data) {
                const tokenData = response.data.data;
                this.saveToken(tokenData.accessToken);
                this.saveRefreshToken(tokenData.refreshToken);
                return tokenData;
            }
            return null;
        } catch (error) {
            console.error('Refresh token failed:', error);
            this.removeTokens();
            throw error;
        }
    },

    async getCurrentUser(): Promise<User | null> {
        try {
            const response = await api.get<ApiResponse<User>>('/auth/me');
            if (response.data.success && response.data.data) {
                const user = response.data.data;
                this.saveUser(user);
                return user;
            }
            return null;
        } catch (error) {
            console.error('Get current user failed:', error);
            return null;
        }
    },

    async getOrFetchCurrentUser(): Promise<User | null> {
        const storedUser = this.getStoredUser();
        if (storedUser) return storedUser;
        if (this.hasToken()) return await this.getCurrentUser();
        return null;
    },

    // ==================== Helpers ====================

    saveAuthData(accessToken: string, refreshToken: string, user: User): void {
        this.saveToken(accessToken);
        this.saveRefreshToken(refreshToken);
        this.saveUser(user);
    },

    clearAuthAndRedirect(): void {
        this.removeTokens();
        if (typeof window !== 'undefined') {
            window.location.href = '/login';
        }
    },

    // ==================== Remember Me ====================

    saveRememberedCredentials(identifier: string, password: string): void {
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.REMEMBERED_IDENTIFIER, identifier);
            localStorage.setItem(STORAGE_KEYS.REMEMBERED_PASSWORD, password);
        }
    },

    getRememberedCredentials(): { identifier: string; password: string } | null {
        if (typeof window !== 'undefined') {
            const identifier = localStorage.getItem(STORAGE_KEYS.REMEMBERED_IDENTIFIER);
            const password = localStorage.getItem(STORAGE_KEYS.REMEMBERED_PASSWORD);
            if (!identifier && !password) return null;
            return {
                identifier: identifier ?? '',
                password: password ?? '',
            };
        }
        return null;
    },

    clearRememberedCredentials(): void {
        if (typeof window !== 'undefined') {
            localStorage.removeItem(STORAGE_KEYS.REMEMBERED_IDENTIFIER);
            localStorage.removeItem(STORAGE_KEYS.REMEMBERED_PASSWORD);
        }
    },

    saveRememberedIdentifier(identifier: string): void {
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.REMEMBERED_IDENTIFIER, identifier);
        }
    },

    getRememberedIdentifier(): string | null {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(STORAGE_KEYS.REMEMBERED_IDENTIFIER);
        }
        return null;
    },

    clearRememberedIdentifier(): void {
        if (typeof window !== 'undefined') {
            localStorage.removeItem(STORAGE_KEYS.REMEMBERED_IDENTIFIER);
        }
    },
};

export default authService;
