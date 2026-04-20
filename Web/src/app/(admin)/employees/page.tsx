'use client';

import { useEffect, useState, useCallback } from 'react';
import TopBar from '@/components/layout/TopBar';
import { employeeApi } from '@/services/attendance.service';
import { EmployeeFormModal } from '@/components/employees/EmployeeFormModal';
import { API_BASE_URL } from '@/config';
import styles from './page.module.scss';

interface Employee {
  id: number;
  fullName: string;
  username: string;
  phone: string | null;
  faceId: number | null;
  role: number;
  status: number;
  avatarUrl: string | null;
  deletedAt?: string | null;
}

type TabType = 'active' | 'resigned' | 'deleted';

function getAvatarSrc(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('http')) return avatarUrl;
  return `${API_BASE_URL}${avatarUrl}`;
}

const ROLE_LABELS: Record<number, string> = { 1: 'Quản lý', 2: 'Nhân viên' };
const STATUS_LABELS: Record<number, { label: string; class: string }> = {
  1: { label: 'Hoạt động', class: 'active' },
  [-1]: { label: 'Nghỉ việc', class: 'suspended' },
};

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra';
}

function AvatarCell({ emp }: { emp: Employee }) {
  const src = getAvatarSrc(emp.avatarUrl);
  return (
    <div className={styles.nameCell}>
      <div className={styles.avatarSmall}>
        {src ? (
          <img src={src} alt="" className={styles.avatarImg} />
        ) : (
          <span className={styles.avatarFallback}>
            {emp.fullName.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      {emp.fullName}
    </div>
  );
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [deletedEmployees, setDeletedEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('active');
  const [syncing, setSyncing] = useState(false);

  // Confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    type: 'rollback' | 'hardDelete';
    employee: Employee;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const handleSyncYunatt = async () => {
    setSyncing(true);
    setError(null);
    try {
      await employeeApi.syncYunatt();
      await fetchEmployees();
    } catch (error: unknown) {
      setError(formatError(error));
    } finally {
      setSyncing(false);
    }
  };

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {};
      if (search) params.search = search;
      const [activeRes, deletedRes] = await Promise.all([
        employeeApi.getAll(params),
        employeeApi.getDeleted(params),
      ]);
      setEmployees(activeRes.data.data || []);
      setDeletedEmployees(deletedRes.data.data || []);
    } catch (error: unknown) {
      setError(formatError(error));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(fetchEmployees, 300);
    return () => clearTimeout(timer);
  }, [fetchEmployees]);

  const filteredEmployees = employees.filter(
    (emp) => activeTab === 'active' ? emp.status === 1 : emp.status === -1
  );

  const filteredDeleted = deletedEmployees.filter((emp) =>
    search
      ? emp.fullName.toLowerCase().includes(search.toLowerCase()) ||
        emp.username.toLowerCase().includes(search.toLowerCase())
      : true
  );

  // ── Confirm Dialog Actions ──
  const openConfirm = (type: 'rollback' | 'hardDelete', emp: Employee) => {
    setConfirmDialog({ type, employee: emp });
  };

  const closeConfirm = () => setConfirmDialog(null);

  const handleConfirmAction = async () => {
    if (!confirmDialog) return;
    setActionLoading(true);
    setError(null);
    try {
      if (confirmDialog.type === 'rollback') {
        await employeeApi.rollback(confirmDialog.employee.id);
      } else {
        await employeeApi.hardDelete(confirmDialog.employee.id);
      }
      closeConfirm();
      await fetchEmployees();
    } catch (error: unknown) {
      setError(formatError(error));
    } finally {
      setActionLoading(false);
    }
  };

  const activeCount = employees.filter((e) => e.status === 1).length;
  const resignedCount = employees.filter((e) => e.status === -1).length;

  return (
    <>
      <TopBar
        title="Nhân viên"
        subtitle={`${activeCount} hoạt động / ${employees.length} tổng`}
        actions={
          <div className={styles.actions}>
            <button className={styles.btnSync} onClick={handleSyncYunatt} disabled={syncing}>
              {syncing ? '⏳ Đang đồng bộ...' : '🔄 Đồng bộ'}
            </button>
            {activeTab !== 'deleted' && (
              <button className={styles.btnCreate} onClick={() => { setEditingId(null); setShowForm(true); }}>
                ➕ Thêm mới
              </button>
            )}
          </div>
        }
      />
      <div className={styles.page}>
        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'active' ? styles.active : ''}`}
            onClick={() => setActiveTab('active')}
          >
            Đang làm việc ({activeCount})
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'resigned' ? styles.active : ''}`}
            onClick={() => setActiveTab('resigned')}
          >
            Đã nghỉ việc ({resignedCount})
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'deleted' ? styles.tabDeleted : ''} ${activeTab === 'deleted' ? styles.active : ''}`}
            onClick={() => setActiveTab('deleted')}
          >
            🗑️ Đã xóa ({deletedEmployees.length})
          </button>
        </div>

        {/* Search */}
        <div className={styles.searchBar}>
          <span className={styles.searchIcon}>🔍</span>
          <input
            type="text"
            placeholder="Tìm theo tên, tên đăng nhập..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
          />
        </div>

        {error && <div className={styles.error}>⚠️ {error}</div>}

        {loading ? (
          <div className={styles.loading}>
            <div className={styles.spinner} />
            <span>Đang tải...</span>
          </div>
        ) : activeTab === 'deleted' ? (
          /* ── Deleted Tab ── */
          <div className={styles.tableWrapper}>
            {deletedEmployees.length === 0 && (
              <div className={styles.deletedEmpty}>
                <span className={styles.deletedEmptyIcon}>🗑️</span>
                <p>Không có nhân viên nào trong thùng rác</p>
              </div>
            )}
            {filteredDeleted.length > 0 && (
              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Mã NV</th>
                      <th>Họ tên</th>
                      <th>Tên đăng nhập</th>
                      <th>Vai trò</th>
                      <th style={{ textAlign: 'right' }}>Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDeleted.map((emp) => (
                      <tr key={emp.id} className={styles.deletedRow}>
                        <td className={styles.code}>{emp.faceId ?? '--'}</td>
                        <td className={styles.name}>
                          <AvatarCell emp={emp} />
                        </td>
                        <td className={styles.email}>{emp.username}</td>
                        <td>
                          <span className={styles.roleBadge}>{ROLE_LABELS[emp.role] || '?'}</span>
                        </td>
                        <td>
                          <div className={styles.rowActions}>
                            <button
                              className={styles.btnRollback}
                              onClick={(e) => { e.stopPropagation(); openConfirm('rollback', emp); }}
                              title="Khôi phục nhân viên"
                            >
                              ↩️ Khôi phục
                            </button>
                            <button
                              className={styles.btnHardDelete}
                              onClick={(e) => { e.stopPropagation(); openConfirm('hardDelete', emp); }}
                              title="Xóa vĩnh viễn"
                            >
                              🗑️ Xóa hẳn
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          /* ── Active / Resigned Tab ── */
          <div className={styles.tableWrapper}>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Mã NV</th>
                    <th>Họ tên</th>
                    <th>Tên đăng nhập</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.map((emp) => {
                    const st = STATUS_LABELS[emp.status] || { label: '?', class: '' };
                    return (
                      <tr key={emp.id} onClick={() => { setEditingId(emp.id); setShowForm(true); }}>
                        <td className={styles.code}>{emp.faceId ?? '--'}</td>
                        <td className={styles.name}>
                          <AvatarCell emp={emp} />
                        </td>
                        <td className={styles.email}>{emp.username}</td>
                        <td>
                          <span className={styles.roleBadge}>{ROLE_LABELS[emp.role] || '?'}</span>
                        </td>
                        <td>
                          <span className={`${styles.statusBadge} ${styles[st.class]}`}>{st.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredEmployees.length === 0 && (
                    <tr>
                      <td colSpan={5} className={styles.empty}>{search ? 'Không có kết quả' : 'Không tìm thấy nhân viên nào'}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Employee Form Modal */}
      <EmployeeFormModal
        isOpen={showForm}
        editingId={editingId}
        onClose={() => setShowForm(false)}
        onSaved={fetchEmployees}
      />

      {/* Confirm Dialog */}
      {confirmDialog && (
        <div className={styles.dialogOverlay} onClick={closeConfirm}>
          <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
            {confirmDialog.type === 'rollback' ? (
              <>
                <div className={styles.dialogIcon}>↩️</div>
                <h3 className={styles.dialogTitle}>Khôi phục nhân viên?</h3>
                <p className={styles.dialogDesc}>
                  Nhân viên <strong>{confirmDialog.employee.fullName}</strong> sẽ được khôi phục về trạng thái đang làm việc.
                </p>
                <div className={styles.dialogActions}>
                  <button className={styles.btnCancel} onClick={closeConfirm} disabled={actionLoading}>Hủy</button>
                  <button className={styles.btnConfirmRollback} onClick={handleConfirmAction} disabled={actionLoading}>
                    {actionLoading ? '⏳ Đang xử lý...' : '↩️ Khôi phục'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className={styles.dialogIcon}>⚠️</div>
                <h3 className={styles.dialogTitle}>Xóa vĩnh viễn?</h3>
                <p className={styles.dialogDesc}>
                  Nhân viên <strong>{confirmDialog.employee.fullName}</strong> sẽ bị <strong>xóa hoàn toàn</strong> khỏi hệ thống và không thể khôi phục.
                </p>
                <div className={styles.dialogActions}>
                  <button className={styles.btnCancel} onClick={closeConfirm} disabled={actionLoading}>Hủy</button>
                  <button className={styles.btnConfirmHardDelete} onClick={handleConfirmAction} disabled={actionLoading}>
                    {actionLoading ? '⏳ Đang xử lý...' : '🗑️ Xóa vĩnh viễn'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
