'use client';

import {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '@/services/auth.service';
import { User, UserRole } from '@/types/user';
import {
    Permission,
    ROLE_PERMISSIONS,
} from '@/constants/permissions';

// =====================================================
// Types
// =====================================================

interface AuthContextValue {
    // State
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    permissions: Permission[];

    // Actions
    login: (identifier: string, password: string) => Promise<boolean>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;

    // Permission helpers
    hasPermission: (permission: Permission) => boolean;
    hasAnyPermission: (permissions: Permission[]) => boolean;
    hasAllPermissions: (permissions: Permission[]) => boolean;
    isManager: () => boolean;
    isEmployee: () => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// =====================================================
// Provider Component
// =====================================================

interface AuthProviderProps {
    children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
    const router = useRouter();

    const [user, setUser] = useState<User | null>(null);
    const [permissions, setPermissions] = useState<Permission[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const isAuthenticated = !!user && authService.hasToken();

    // Load permissions based on role (fallback to hardcoded)
    const loadPermissions = useCallback((userRole: UserRole) => {
        setPermissions(ROLE_PERMISSIONS[userRole] || []);
    }, []);

    // Initialize auth state from localStorage
    useEffect(() => {
        const initAuth = async () => {
            try {
                const storedUser = authService.getStoredUser();
                if (storedUser && authService.hasToken()) {
                    setUser(storedUser);
                    loadPermissions(storedUser.role as UserRole);
                }
            } catch (error) {
                console.error('Failed to initialize auth:', error);
                authService.removeTokens();
            } finally {
                setIsLoading(false);
            }
        };

        initAuth();
    }, [loadPermissions]);

    // Keep auth state in sync with storage changes
    useEffect(() => {
        const syncAuthState = () => {
            const storedUser = authService.getStoredUser();
            const hasToken = authService.hasToken();

            if (!hasToken || !storedUser) {
                if (user !== null || permissions.length > 0) {
                    setUser(null);
                    setPermissions([]);
                }
                return;
            }

            if (!user) {
                setUser(storedUser);
                loadPermissions(storedUser.role as UserRole);
            }
        };

        syncAuthState();

        const onStorage = (event: StorageEvent) => {
            if (
                event.key === 'accessToken' ||
                event.key === 'refreshToken' ||
                event.key === 'user'
            ) {
                syncAuthState();
            }
        };

        const onFocus = () => syncAuthState();
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                syncAuthState();
            }
        };

        window.addEventListener('storage', onStorage);
        window.addEventListener('focus', onFocus);
        document.addEventListener('visibilitychange', onVisibilityChange);

        const intervalId = window.setInterval(syncAuthState, 1000);

        return () => {
            window.removeEventListener('storage', onStorage);
            window.removeEventListener('focus', onFocus);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.clearInterval(intervalId);
        };
    }, [user, permissions.length, loadPermissions]);

    // Refresh user data from API
    const refreshUser = useCallback(async () => {
        if (!authService.hasToken()) return;

        try {
            const freshUser = await authService.getCurrentUser();
            if (freshUser) {
                setUser(freshUser);
                loadPermissions(freshUser.role as UserRole);
            }
        } catch (error) {
            console.error('Failed to refresh user:', error);
        }
    }, [loadPermissions]);

    // Login
    const login = useCallback(
        async (identifier: string, password: string): Promise<boolean> => {
            try {
                const result = await authService.login({ identifier, password });
                if (result?.user) {
                    setUser(result.user);
                    loadPermissions(result.user.role as UserRole);
                    return true;
                }
                return false;
            } catch (error) {
                console.error('Login failed:', error);
                throw error;
            }
        },
        [loadPermissions]
    );

    // Logout
    const logout = useCallback(async () => {
        try {
            await authService.logout();
        } finally {
            setUser(null);
            setPermissions([]);
            router.push('/login');
        }
    }, [router]);

    // Permission check helpers
    const hasPermission = useCallback(
        (permission: Permission): boolean => permissions.includes(permission),
        [permissions]
    );

    const hasAnyPermission = useCallback(
        (perms: Permission[]): boolean => perms.some((p) => permissions.includes(p)),
        [permissions]
    );

    const hasAllPermissions = useCallback(
        (perms: Permission[]): boolean => perms.every((p) => permissions.includes(p)),
        [permissions]
    );

    const isManager = useCallback(() => user?.role === UserRole.MANAGER, [user]);
    const isEmployee = useCallback(() => user?.role === UserRole.EMPLOYEE, [user]);

    const value: AuthContextValue = {
        user,
        isAuthenticated,
        isLoading,
        permissions,
        login,
        logout,
        refreshUser,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        isManager,
        isEmployee,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// =====================================================
// Hook
// =====================================================

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

export default AuthProvider;
