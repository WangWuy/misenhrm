'use client';

import { useEffect, useRef, useState } from 'react';
import TopBar from '@/components/layout/TopBar';
import api from '@/lib/api';
import { API_BASE_URL } from '@/config';
import { useAuth } from '@/providers/AuthProvider';
import { UserRole } from '@/types/user';
import styles from './page.module.scss';

interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: number;
  position: string | null;
  employeeCode: string | null;
  avatarUrl: string | null;
}

const ROLE_LABELS: Record<number, string> = {
  1: 'Quản lý', 2: 'Nhân viên',
};

function formatApiError(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    typeof (error as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
  ) {
    return (error as { response?: { data?: { message?: string } } }).response!.data!.message!;
  }

  return error instanceof Error ? error.message : 'Có lỗi xảy ra';
}

function getAvatarSrc(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('http')) return avatarUrl;
  return `${API_BASE_URL}${avatarUrl}`;
}

export default function ProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Avatar
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    api.get('/auth/me')
      .then((res) => {
        const user = res.data.data;
        setProfile(user);
        setFullName(user.fullName || '');
        setPhone(user.phone || '');
        setEmail(user.email || '');
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setAvatarMsg({ type: 'error', text: 'File ảnh không được vượt quá 5MB' });
      return;
    }

    const preview = URL.createObjectURL(file);
    setAvatarPreview(preview);
    handleAvatarUpload(file);
  };

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    setAvatarMsg(null);
    try {
      const form = new FormData();
      form.append('avatar', file);
      const res = await api.patch('/auth/avatar', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const updated = res.data.data;
      setProfile(updated);
      await refreshUser();
      setAvatarMsg({ type: 'success', text: '✅ Cập nhật ảnh đại diện thành công' });
    } catch (error: unknown) {
      setAvatarMsg({ type: 'error', text: formatApiError(error) });
      setAvatarPreview(null);
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleProfileSave = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setProfileMsg({ type: 'error', text: 'Email là bắt buộc' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileMsg({ type: 'error', text: 'Email không hợp lệ' });
      return;
    }

    setSaving(true);
    setProfileMsg(null);
    try {
      const res = await api.put('/auth/profile', { fullName, phone, email: trimmedEmail });
      setProfile(res.data.data);
      setEmail(res.data.data?.email || trimmedEmail);
      await refreshUser();
      setProfileMsg({ type: 'success', text: '✅ Cập nhật thông tin thành công' });
    } catch (error: unknown) {
      setProfileMsg({ type: 'error', text: formatApiError(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setPwMsg(null);
    if (!currentPassword || !newPassword) {
      setPwMsg({ type: 'error', text: 'Vui lòng nhập đầy đủ mật khẩu' });
      return;
    }
    if (newPassword.length < 8) {
      setPwMsg({ type: 'error', text: 'Mật khẩu mới tối thiểu 8 ký tự' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: 'error', text: 'Mật khẩu xác nhận không khớp' });
      return;
    }

    setChangingPw(true);
    try {
      const res = await api.put('/auth/change-password', { currentPassword, newPassword });
      setPwMsg({ type: 'success', text: res.data.message || 'Đổi mật khẩu thành công' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: unknown) {
      setPwMsg({ type: 'error', text: formatApiError(error) });
    } finally {
      setChangingPw(false);
    }
  };

  if (loading) {
    return (
      <>
        <TopBar title="Thông tin cá nhân" />
        <div className={styles.loading}><div className={styles.spinner} /></div>
      </>
    );
  }

  const currentAvatar = avatarPreview ?? getAvatarSrc(profile?.avatarUrl);
  const initials = (profile?.fullName || 'U').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <>
      <TopBar title="Thông tin cá nhân" subtitle={profile?.email} />
      <div className={styles.page}>
        {/* Avatar Card */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>🖼️ Ảnh đại diện</h3>

          {avatarMsg && (
            <div className={styles[avatarMsg.type]}>{avatarMsg.text}</div>
          )}

          <div className={styles.avatarSection}>
            <div className={styles.avatarWrap}>
              {currentAvatar ? (
                <img src={currentAvatar} alt="Avatar" className={styles.avatarImg} />
              ) : (
                <div className={styles.avatarPlaceholder}>{initials}</div>
              )}
              {uploadingAvatar && <div className={styles.avatarOverlay}><div className={styles.spinner} /></div>}
            </div>
            <div className={styles.avatarInfo}>
              <p className={styles.avatarHint}>Ảnh JPG, PNG, WebP. Tối đa 5MB.</p>
              <button
                className={styles.btnUpload}
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
              >
                {uploadingAvatar ? 'Đang tải...' : '📷 Chọn ảnh'}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className={styles.hiddenInput}
                onChange={handleAvatarChange}
              />
            </div>
          </div>
        </div>

        {/* Profile Info Card */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>📋 Thông tin cá nhân</h3>

          {profileMsg && (
            <div className={styles[profileMsg.type]}>{profileMsg.text}</div>
          )}

          <div className={styles.field}>
            <label className={styles.label}>Họ tên</label>
            <input
              type="text"
              className={styles.input}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Số điện thoại</label>
              <input
                type="tel"
                className={styles.input}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0901234567"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Email</label>
              <input
                type="email"
                className={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@company.com"
              />
            </div>
          </div>

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Vai trò</label>
              <input
                type="text"
                className={`${styles.input} ${styles.readOnly}`}
                value={ROLE_LABELS[profile?.role ?? UserRole.EMPLOYEE] || ''}
                readOnly
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Mã nhân viên</label>
              <input
                type="text"
                className={`${styles.input} ${styles.readOnly}`}
                value={profile?.employeeCode || '--'}
                readOnly
              />
            </div>
          </div>

          <button className={styles.btnSave} onClick={handleProfileSave} disabled={saving}>
            {saving ? <><span className={styles.btnSpinner} /> Đang lưu...</> : '💾 Lưu thông tin'}
          </button>
        </div>

        {/* Change Password Card */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>🔐 Đổi mật khẩu</h3>

          {pwMsg && (
            <div className={styles[pwMsg.type]}>{pwMsg.text}</div>
          )}

          <div className={styles.field}>
            <label className={styles.label}>Mật khẩu hiện tại</label>
            <input
              type="password"
              className={styles.input}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Mật khẩu mới</label>
              <input
                type="password"
                className={styles.input}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Xác nhận mật khẩu</label>
              <input
                type="password"
                className={styles.input}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
              />
            </div>
          </div>

          <button className={styles.btnPassword} onClick={handleChangePassword} disabled={changingPw}>
            {changingPw ? <><span className={styles.btnSpinner} /> Đang đổi...</> : '🔑 Đổi mật khẩu'}
          </button>
        </div>
      </div>
    </>
  );
}
