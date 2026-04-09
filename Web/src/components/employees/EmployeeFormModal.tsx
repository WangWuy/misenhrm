'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { employeeApi } from '@/services/attendance.service';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useAuth } from '@/providers/AuthProvider';
import { API_BASE_URL } from '@/config';
import { useToast } from '@/components/ui/Toast';
import { PERMISSIONS } from '@/constants/permissions';
import { UserRole } from '@/types/user';
import styles from './EmployeeFormModal.module.scss';

// ─── Types ───


interface EmployeeFormData {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  employeeCode: string;
  position: string;
  role: string;
  fingerprintId: string;
  hireDate: string;
}

interface FieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
}

interface EmployeeFormModalProps {
  isOpen: boolean;
  editingId: number | null;
  onClose: () => void;
  onSaved: () => void;
}

interface EmployeeData {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  employeeCode: string | null;
  fingerprintId: number | null;
  role: number;
  status: number;
  position: string | null;
  avatarUrl: string | null;
}

const INITIAL_FORM: EmployeeFormData = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  employeeCode: '',
  position: '',
  role: String(UserRole.EMPLOYEE),
  fingerprintId: '',
  hireDate: '',
};

const ROLE_OPTIONS = [
  { value: String(UserRole.MANAGER), label: 'Quản lý' },
  { value: String(UserRole.EMPLOYEE), label: 'Nhân viên' },
];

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

// ─── Component ───

export function EmployeeFormModal({ isOpen, editingId, onClose, onSaved }: EmployeeFormModalProps) {
  const { user, hasPermission } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState<EmployeeFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showResignConfirm, setShowResignConfirm] = useState(false);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
  const [employeeData, setEmployeeData] = useState<EmployeeData | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Avatar state
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const isEdit = editingId !== null;
  const canEditRole = user?.role === UserRole.MANAGER;
  const canDeleteEmployee = hasPermission(PERMISSIONS.EMPLOYEES.DELETE);
  const isResigned = employeeData?.status === -1;

  // Load employee data for edit mode
  useEffect(() => {
    if (isOpen && isEdit) {
      setShowPassword(false);
      setLoading(true);
      setApiError(null);
      setAvatarPreview(null);
      setPendingAvatarFile(null);
      employeeApi.getById(editingId)
        .then((employeeRes) => {
          const emp = employeeRes.data.data;
          setEmployeeData(emp);
          setForm({
            fullName: emp.fullName || '',
            email: emp.email || '',
            password: '',
            phone: emp.phone || '',
            employeeCode: emp.employeeCode || '',
            position: emp.position || '',
            role: String(emp.role ?? UserRole.EMPLOYEE),
            fingerprintId: emp.fingerprintId !== null ? String(emp.fingerprintId) : '',
            hireDate: emp.hireDate ? emp.hireDate.split('T')[0] : '',
          });
        })
        .catch((error: unknown) => setApiError(formatApiError(error)))
        .finally(() => setLoading(false));
    } else if (isOpen && !isEdit) {
      setShowPassword(false);
      setForm(INITIAL_FORM);
      setEmployeeData(null);
      setErrors({});
      setApiError(null);
      setAvatarPreview(null);
      setPendingAvatarFile(null);
    }
  }, [isOpen, editingId, isEdit]);

  // Focus trap
  useEffect(() => {
    if (isOpen) modalRef.current?.focus();
  }, [isOpen]);

  // ESC to close
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const updateField = useCallback((field: keyof EmployeeFormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }, []);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('File ảnh không được vượt quá 5MB', 'error');
      return;
    }

    setAvatarPreview(URL.createObjectURL(file));
    setPendingAvatarFile(file);
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const validate = (): boolean => {
    const errs: FieldErrors = {};
    if (!form.fullName.trim()) errs.fullName = 'Họ tên là bắt buộc';
    if (!form.email.trim()) errs.email = 'Email là bắt buộc';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Email không hợp lệ';
    if (!isEdit && !form.password) errs.password = 'Mật khẩu là bắt buộc khi tạo mới';
    else if (form.password && form.password.length < 8) errs.password = 'Mật khẩu tối thiểu 8 ký tự';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSaving(true);
    setApiError(null);

    const payload: Record<string, unknown> = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      employeeCode: form.employeeCode.trim() || null,
      position: form.position.trim() || null,
      fingerprintId: form.fingerprintId ? Number(form.fingerprintId) : null,
      hireDate: form.hireDate || null,
    };

    if (canEditRole) {
      payload.role = Number(form.role);
    }

    if (form.password) payload.password = form.password;

    try {
      let savedId = editingId;
      if (isEdit) {
        await employeeApi.update(editingId, payload);
      } else {
        const res = await employeeApi.create(payload);
        savedId = res.data.data?.id ?? null;
      }

      // Upload avatar if selected
      if (pendingAvatarFile && savedId) {
        try {
          await employeeApi.uploadAvatar(savedId, pendingAvatarFile);
        } catch {
          showToast('Lưu thông tin thành công nhưng không thể upload ảnh', 'error');
          onSaved();
          onClose();
          return;
        }
      }

      showToast(isEdit ? 'Cập nhật nhân viên thành công' : 'Thêm nhân viên thành công', 'success');
      onSaved();
      onClose();
    } catch (error: unknown) {
      const msg = formatApiError(error);
      setApiError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) return;
    try {
      await employeeApi.delete(editingId);
      showToast('Xóa nhân viên thành công', 'success');
      onSaved();
      onClose();
    } catch (error: unknown) {
      const msg = formatApiError(error);
      setApiError(msg);
      showToast(msg, 'error');
    }
  };

  const handleResign = async () => {
    if (!editingId) return;
    try {
      await employeeApi.markResigned(editingId);
      showToast('Đánh dấu nghỉ việc thành công', 'success');
      onSaved();
      onClose();
    } catch (error: unknown) {
      const msg = formatApiError(error);
      setApiError(msg);
      showToast(msg, 'error');
    }
  };

  const handleRestore = async () => {
    if (!editingId) return;
    try {
      await employeeApi.markActive(editingId);
      showToast('Kích hoạt nhân viên thành công', 'success');
      onSaved();
      onClose();
    } catch (error: unknown) {
      const msg = formatApiError(error);
      setApiError(msg);
      showToast(msg, 'error');
    }
  };

  if (!isOpen) return null;

  const currentAvatar = avatarPreview ?? getAvatarSrc(employeeData?.avatarUrl);
  const initials = (form.fullName || 'NV').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <>
      <div className={styles.overlay} onClick={onClose} aria-modal="true" role="dialog">
        <div
          ref={modalRef}
          className={styles.modal}
          onClick={(e) => e.stopPropagation()}
          tabIndex={-1}
        >
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerInfo}>
              <h2 className={styles.title}>
                {isEdit ? 'Chỉnh sửa nhân viên' : 'Thêm nhân viên mới'}
              </h2>
              <span className={styles.subtitle}>
                {isEdit ? `ID: ${editingId}` : 'Điền thông tin nhân viên'}
              </span>
            </div>
            <button onClick={onClose} className={styles.closeBtn} aria-label="Đóng">
              <X />
            </button>
          </div>

          {/* Body */}
          <div className={styles.body}>
            {loading ? (
              <div className={styles.loading}>
                <div className={styles.loadingSpinner} />
              </div>
            ) : (
              <>
                {apiError && (
                  <div className={styles.error}>
                    <span>⚠️</span> {apiError}
                  </div>
                )}

                <div className={styles.formGrid}>
                  {/* ── Ảnh đại diện ── */}
                  <div className={`${styles.sectionTitle} ${styles.firstSection}`}>Ảnh đại diện</div>

                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <div className={styles.avatarRow}>
                      <div
                        className={`${styles.avatarWrap} ${currentAvatar ? styles.avatarClickable : ''}`}
                        onClick={() => currentAvatar && setLightboxOpen(true)}
                        title={currentAvatar ? 'Xem ảnh' : undefined}
                      >
                        {currentAvatar ? (
                          <img src={currentAvatar} alt="Avatar" className={styles.avatarImg} />
                        ) : (
                          <div className={styles.avatarPlaceholder}>{initials}</div>
                        )}
                      </div>
                      <div className={styles.avatarActions}>
                        <p className={styles.avatarHint}>Ảnh JPG, PNG, WebP. Tối đa 5MB.</p>
                        {pendingAvatarFile && (
                          <p className={styles.avatarPending}>📎 {pendingAvatarFile.name} — sẽ lưu khi bấm Tạo mới / Cập nhật</p>
                        )}
                        <button
                          type="button"
                          className={styles.btnChooseAvatar}
                          onClick={() => avatarInputRef.current?.click()}
                        >
                          📷 Chọn ảnh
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

                  {/* ── Thông tin cơ bản ── */}
                  <div className={styles.sectionTitle}>Thông tin cơ bản</div>

                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label className={styles.label}>
                      Họ tên <span className={styles.required}>*</span>
                    </label>
                    <input
                      type="text"
                      className={`${styles.input} ${errors.fullName ? styles.inputError : ''}`}
                      value={form.fullName}
                      onChange={(e) => updateField('fullName', e.target.value)}
                      placeholder="Nguyễn Văn A"
                      autoFocus
                    />
                    {errors.fullName && <span className={styles.fieldError}>{errors.fullName}</span>}
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label}>
                      Email <span className={styles.required}>*</span>
                    </label>
                    <input
                      type="email"
                      className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="email@company.com"
                    />
                    {errors.email && <span className={styles.fieldError}>{errors.email}</span>}
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label}>
                      {isEdit ? 'Mật khẩu mới' : 'Mật khẩu'} {!isEdit && <span className={styles.required}>*</span>}
                    </label>
                    <div className={styles.passwordInputWrap}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className={`${styles.input} ${errors.password ? styles.inputError : ''}`}
                        value={form.password}
                        onChange={(e) => updateField('password', e.target.value)}
                        placeholder={isEdit ? 'Nhập mật khẩu mới (để trống nếu không đổi)' : '••••••••'}
                        autoComplete="new-password"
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
                    {isEdit && <span className={styles.fieldHint}>Để trống nếu không đổi mật khẩu.</span>}
                    {errors.password && <span className={styles.fieldError}>{errors.password}</span>}
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label}>Số điện thoại</label>
                    <input
                      type="tel"
                      className={styles.input}
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="0901234567"
                    />
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label}>Mã nhân viên</label>
                    <input
                      type="text"
                      className={styles.input}
                      value={form.employeeCode}
                      onChange={(e) => updateField('employeeCode', e.target.value)}
                      placeholder="NV001"
                    />
                  </div>

                  {/* ── Công việc ── */}
                  <div className={styles.sectionTitle}>Công việc</div>

                  <div className={styles.field}>
                    <label className={styles.label}>Chức vụ</label>
                    <input
                      type="text"
                      className={styles.input}
                      value={form.position}
                      onChange={(e) => updateField('position', e.target.value)}
                      placeholder="Nhân viên kinh doanh"
                    />
                  </div>

                  {canEditRole && (
                    <div className={styles.field}>
                      <label className={styles.label}>Vai trò hệ thống</label>
                      <select
                        className={styles.select}
                        value={form.role}
                        onChange={(e) => updateField('role', e.target.value)}
                      >
                        {ROLE_OPTIONS.map((role) => (
                          <option key={role.value} value={role.value}>{role.label}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className={styles.field}>
                    <label className={styles.label}>Ngày vào làm</label>
                    <input
                      type="date"
                      className={styles.input}
                      value={form.hireDate}
                      onChange={(e) => updateField('hireDate', e.target.value)}
                    />
                  </div>

                  {/* ── Chấm công ── */}
                  <div className={styles.sectionTitle}>Chấm công</div>

                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label className={styles.label}>Fingerprint / Staff ID</label>
                    <input
                      type="number"
                      className={styles.input}
                      value={form.fingerprintId}
                      onChange={(e) => updateField('fingerprintId', e.target.value)}
                      placeholder="ID trên máy chấm công (YunAtt staffNumber)"
                      min={0}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          {!loading && (
            <div className={styles.footer}>
              <div className={styles.footerLeft}>
                {isEdit && (
                  <>
                    {canDeleteEmployee && (
                      <button
                        className={styles.btnDanger}
                        onClick={() => setShowDeleteConfirm(true)}
                      >
                        🗑️ Xóa
                      </button>
                    )}
                    {isResigned ? (
                      <button
                        className={styles.btnRestore}
                        onClick={() => setShowRestoreConfirm(true)}
                      >
                        ✅ Quay trở lại
                      </button>
                    ) : (
                      <button
                        className={styles.btnResign}
                        onClick={() => setShowResignConfirm(true)}
                      >
                        📤 Nghỉ việc
                      </button>
                    )}
                  </>
                )}
              </div>
              <div className={styles.footerRight}>
                <button className={styles.btnCancel} onClick={onClose}>
                  Hủy
                </button>
                <button className={styles.btnSave} onClick={handleSubmit} disabled={saving}>
                  {saving ? (
                    <><span className={styles.spinner} /> Đang lưu...</>
                  ) : (
                    isEdit ? '💾 Cập nhật' : '➕ Tạo mới'
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirm dialogs */}
      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Xóa nhân viên?"
        message="Nhân viên sẽ bị xóa khỏi hệ thống. Hành động này không thể hoàn tác."
        confirmText="Xóa"
        variant="danger"
      />

      <ConfirmModal
        isOpen={showResignConfirm}
        onClose={() => setShowResignConfirm(false)}
        onConfirm={handleResign}
        title="Đánh dấu nghỉ việc?"
        message="Nhân viên sẽ bị đánh dấu nghỉ việc và tạm khóa tài khoản."
        confirmText="Xác nhận"
        variant="warning"
      />

      <ConfirmModal
        isOpen={showRestoreConfirm}
        onClose={() => setShowRestoreConfirm(false)}
        onConfirm={handleRestore}
        title="Quay trở lại làm việc?"
        message="Nhân viên sẽ được kích hoạt lại và có thể đăng nhập hệ thống."
        confirmText="Quay trở lại"
        variant="success"
      />

      {/* Lightbox */}
      {lightboxOpen && currentAvatar && (
        <div className={styles.lightboxOverlay} onClick={() => setLightboxOpen(false)}>
          <img src={currentAvatar} alt="Avatar" className={styles.lightboxImg} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  );
}
