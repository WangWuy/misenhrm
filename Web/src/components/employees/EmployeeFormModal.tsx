'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { employeeApi } from '@/services/attendance.service';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useAuth } from '@/providers/AuthProvider';
import { PERMISSIONS } from '@/constants/permissions';
import { UserRole } from '@/types/user';
import { EmployeeShiftCalendar } from './EmployeeShiftCalendar';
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

interface AttendanceViewerOption {
  id: number;
  fullName: string;
  email: string;
  employeeCode?: string | null;
}

interface EmployeeFormModalProps {
  isOpen: boolean;
  editingId: number | null;
  onClose: () => void;
  onSaved: () => void;
}

const INITIAL_FORM: EmployeeFormData = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  employeeCode: '',
  position: '',
  role: '4',
  fingerprintId: '',
  hireDate: '',
};

const ROLE_OPTIONS = [
  { value: '1', label: 'Quản lý' },
  { value: '4', label: 'Nhân viên' },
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

// ─── Component ───

export function EmployeeFormModal({ isOpen, editingId, onClose, onSaved }: EmployeeFormModalProps) {
  const { user, hasPermission } = useAuth();
  const [form, setForm] = useState<EmployeeFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showResignConfirm, setShowResignConfirm] = useState(false);
  const [viewerOptions, setViewerOptions] = useState<AttendanceViewerOption[]>([]);
  const [selectedViewerIds, setSelectedViewerIds] = useState<number[]>([]);
  const [viewerSearch, setViewerSearch] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);

  const isEdit = editingId !== null;
  const canEditRole = user?.role === UserRole.MANAGER;
  const canDeleteEmployee = hasPermission(PERMISSIONS.EMPLOYEES.DELETE);
  const [activeTab, setActiveTab] = useState<'info' | 'shifts'>('info');

  // Load employee data for edit mode
  useEffect(() => {
    if (isOpen && isEdit) {
      setShowPassword(false);
      setLoading(true);
      setApiError(null);
      Promise.all([
        employeeApi.getById(editingId),
        employeeApi.getAttendanceViewers(editingId),
        employeeApi.getAll({ status: 1, limit: 200 }),
      ])
        .then(([employeeRes, viewerRes, optionsRes]) => {
          const emp = employeeRes.data.data;
          const viewers = viewerRes.data.data?.viewers || [];
          const options = optionsRes.data.data || [];
          setForm({
            fullName: emp.fullName || '',
            email: emp.email || '',
            password: '',
            phone: emp.phone || '',
            employeeCode: emp.employeeCode || '',
            position: emp.position || '',
            role: String(emp.role || 4),
            fingerprintId: emp.fingerprintId !== null ? String(emp.fingerprintId) : '',
            hireDate: emp.hireDate ? emp.hireDate.split('T')[0] : '',
          });
          setSelectedViewerIds(viewers.map((viewer: AttendanceViewerOption) => viewer.id));
          setViewerOptions(
            options.filter((option: AttendanceViewerOption) => option.id !== editingId)
          );
        })
        .catch((error: unknown) => setApiError(formatApiError(error)))
        .finally(() => setLoading(false));
    } else if (isOpen && !isEdit) {
      setShowPassword(false);
      setForm(INITIAL_FORM);
      setErrors({});
      setApiError(null);
      setViewerOptions([]);
      setSelectedViewerIds([]);
      setViewerSearch('');
      setActiveTab('info');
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
      if (isEdit) {
        await employeeApi.update(editingId, payload);
        await employeeApi.updateAttendanceViewers(editingId, selectedViewerIds);
      } else {
        await employeeApi.create(payload);
      }
      onSaved();
      onClose();
    } catch (error: unknown) {
      setApiError(formatApiError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) return;
    try {
      await employeeApi.delete(editingId);
      onSaved();
      onClose();
    } catch (error: unknown) {
      setApiError(formatApiError(error));
    }
  };

  const handleResign = async () => {
    if (!editingId) return;
    try {
      await employeeApi.markResigned(editingId);
      onSaved();
      onClose();
    } catch (error: unknown) {
      setApiError(formatApiError(error));
    }
  };

  if (!isOpen) return null;

  const filteredViewerOptions = viewerOptions.filter((option) => {
    if (!viewerSearch.trim()) return true;
    const searchValue = viewerSearch.trim().toLowerCase();
    return (
      option.fullName.toLowerCase().includes(searchValue) ||
      option.email.toLowerCase().includes(searchValue) ||
      (option.employeeCode || '').toLowerCase().includes(searchValue)
    );
  });

  const toggleViewer = (viewerId: number) => {
    setSelectedViewerIds((prev) =>
      prev.includes(viewerId)
        ? prev.filter((currentId) => currentId !== viewerId)
        : [...prev, viewerId]
    );
  };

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

          {/* Tabs (edit mode only) */}
          {isEdit && (
            <div className={styles.tabs}>
              <button
                id="tab-info"
                className={`${styles.tab} ${activeTab === 'info' ? styles.tabActive : ''}`}
                onClick={() => setActiveTab('info')}
              >
                👤 Thông tin
              </button>
              <button
                id="tab-shifts"
                className={`${styles.tab} ${activeTab === 'shifts' ? styles.tabActive : ''}`}
                onClick={() => setActiveTab('shifts')}
              >
                📅 Xếp ca
              </button>
            </div>
          )}

          {/* Body */}
          <div className={styles.body}>
            {activeTab === 'shifts' && editingId ? (
              <EmployeeShiftCalendar employeeId={editingId} />
            ) : loading ? (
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

                  <div className={styles.sectionTitle}>Phân quyền attendance</div>

                  {isEdit ? (
                    <div className={`${styles.field} ${styles.fullWidth}`}>
                      <label className={styles.label}>Người được xem / sửa công</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={viewerSearch}
                        onChange={(e) => setViewerSearch(e.target.value)}
                        placeholder="Tìm theo tên, email, mã NV..."
                      />

                      <div className={styles.viewerChips}>
                        {selectedViewerIds.length === 0 && (
                          <span className={styles.viewerHint}>Chưa có người được phân quyền attendance</span>
                        )}
                        {selectedViewerIds.map((viewerId) => {
                          const viewer = viewerOptions.find((option) => option.id === viewerId);
                          if (!viewer) return null;
                          return (
                            <button
                              key={viewer.id}
                              type="button"
                              className={styles.viewerChip}
                              onClick={() => toggleViewer(viewer.id)}
                            >
                              {viewer.fullName}
                              <span>×</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className={styles.viewerList}>
                        {filteredViewerOptions.map((viewer) => {
                          const active = selectedViewerIds.includes(viewer.id);
                          return (
                            <button
                              key={viewer.id}
                              type="button"
                              className={`${styles.viewerOption} ${active ? styles.viewerOptionActive : ''}`}
                              onClick={() => toggleViewer(viewer.id)}
                            >
                              <span className={styles.viewerName}>{viewer.fullName}</span>
                              <span className={styles.viewerMeta}>
                                {viewer.employeeCode || 'Không có mã NV'} · {viewer.email}
                              </span>
                            </button>
                          );
                        })}
                        {filteredViewerOptions.length === 0 && (
                          <div className={styles.viewerEmpty}>Không tìm thấy user phù hợp</div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={`${styles.field} ${styles.fullWidth}`}>
                      <div className={styles.viewerHint}>
                        Lưu nhân viên trước để phân quyền attendance.
                      </div>
                    </div>
                  )}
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
                    <button
                      className={styles.btnResign}
                      onClick={() => setShowResignConfirm(true)}
                    >
                      📤 Nghỉ việc
                    </button>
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
        confirmText="Xác nhận nghỉ việc"
        variant="warning"
      />
    </>
  );
}
