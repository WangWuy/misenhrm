// Re-export for convenience
export type { User } from './user';
export { UserRole, UserStatus } from './user';

// =====================================================
// Request Types
// =====================================================

export interface LoginRequest {
    identifier: string;  // Email hoặc username
    password: string;
}

export interface RefreshTokenRequest {
    refreshToken: string;
}

// =====================================================
// Response Types
// =====================================================

export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
    expiresIn: string;
}

export interface AuthResult {
    user: import('./user').User;
    tokens: AuthTokens;
}

export interface RefreshTokenResponse {
    accessToken: string;
    refreshToken: string;
    expiresIn: string;
}
