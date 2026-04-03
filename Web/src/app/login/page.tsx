'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { authService } from '@/services/auth.service';
import { canAccessPage, getDefaultPathForRole } from '@/constants/permissions';
import styles from './page.module.scss';

export default function LoginPage() {
  const router = useRouter();

  const QUICK_ACCOUNTS = [
    { label: 'Quản lý', email: 'admin@misenhr.com', password: 'Admin@123' },
    { label: 'Nhân viên', email: 'huy@misenhr.com', password: 'Huy@123' },
  ] as const;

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
          {/* Header — Logo & Brand */}
          <div className={styles.header}>
            <Image
              src="/logo.png"
              alt="MisenHR"
              width={56}
              height={56}
              className={styles.logoImage}
              priority
            />
            <h1 className={styles.brandName}>MisenHR</h1>
            <p className={styles.brandSubtitle}>
              Hệ thống quản lý nhân sự & chấm công thông minh
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className={styles.form}>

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

            {process.env.NODE_ENV === 'development' && (
              <div className={styles.quickLogin}>
                <span className={styles.quickLoginLabel}>
                  <LogIn size={12} />
                  Đăng nhập nhanh
                </span>
                <div className={styles.quickLoginBtns}>
                  {QUICK_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      className={styles.quickLoginBtn}
                      onClick={() => {
                        setIdentifier(acc.email);
                        setPassword(acc.password);
                      }}
                    >
                      {acc.label}
                      <span className={styles.quickLoginEmail}>{acc.email}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>


          <p className={styles.footer}>
            © 2026 MisenHR. Powered by Misen Technology.
          </p>
        </div>
      </div>
    </AuthGuard>
  );
}
