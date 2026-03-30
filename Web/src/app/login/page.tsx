'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { authService } from '@/services/auth.service';
import { canAccessPage, getDefaultPathForRole } from '@/constants/permissions';
import styles from './page.module.scss';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    const remembered = authService.getRememberedCredentials();
    if (!remembered) return;
    setIdentifier(remembered.identifier);
    setPassword(remembered.password);
    setRememberMe(true);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier || !password) {
      setError('Vui lòng nhập email và mật khẩu');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const authResult = await authService.login({ identifier, password });
      const role = authResult?.user.role;
      let redirectPath = role ? getDefaultPathForRole(role) : '/dashboard';

      if (typeof window !== 'undefined' && role) {
        const storedRedirect = sessionStorage.getItem('redirectAfterLogin');
        if (
          storedRedirect &&
          storedRedirect !== '/login' &&
          storedRedirect !== '/' &&
          canAccessPage(role, storedRedirect)
        ) {
          redirectPath = storedRedirect;
          sessionStorage.removeItem('redirectAfterLogin');
        }
      }

      if (rememberMe) authService.saveRememberedCredentials(identifier.trim(), password);
      else authService.clearRememberedCredentials();
      router.push(redirectPath);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthGuard requireAuth={false}>
      <div className={styles.page}>
        <div className={styles.container}>
          {/* Left — Branding */}
          <div className={styles.branding}>
            <div className={styles.brandContent}>
              <div className={styles.logo}>M</div>
              <h1 className={styles.brandTitle}>MisenHR</h1>
              <p className={styles.brandSubtitle}>
                Hệ thống quản lý nhân sự & chấm công thông minh
              </p>
              <div className={styles.features}>
                <div className={styles.feature}>
                  <span>⏱️</span>
                  <span>Chấm công tự động từ máy vân tay</span>
                </div>
                <div className={styles.feature}>
                  <span>📊</span>
                  <span>Bảng công trực quan theo thời gian thực</span>
                </div>
                <div className={styles.feature}>
                  <span>🔔</span>
                  <span>Thông báo tự động khi thiếu checkout</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right — Login Form */}
          <div className={styles.formSide}>
            <form onSubmit={handleSubmit} className={styles.form}>
              <h2 className={styles.formTitle}>Đăng nhập</h2>
              <p className={styles.formSubtitle}>Chào mừng trở lại! Vui lòng đăng nhập để tiếp tục.</p>

              {error && (
                <div className={styles.error}>
                  <span>⚠️</span> {error}
                </div>
              )}

              <div className={styles.field}>
                <label htmlFor="identifier">Email hoặc tên đăng nhập</label>
                <input
                  id="identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@company.com"
                  autoComplete="username"
                  autoFocus
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="password">Mật khẩu</label>
                <div className={styles.passwordWrap}>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className={styles.remember}>
                <label>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Ghi nhớ tài khoản & mật khẩu</span>
                </label>
              </div>

              <button type="submit" className={styles.submitBtn} disabled={loading}>
                {loading ? (
                  <>
                    <span className={styles.btnSpinner} />
                    Đang đăng nhập...
                  </>
                ) : (
                  'Đăng nhập'
                )}
              </button>
            </form>

            <p className={styles.footer}>
              © 2026 MisenHR. Powered by Misen Technology.
            </p>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
