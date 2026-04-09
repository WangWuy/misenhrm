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
  email: string;
  phone: string | null;
  employeeCode: string | null;
  fingerprintId: number | null;
  role: number;
  status: number;
  position: string | null;
  avatarUrl: string | null;
}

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

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'resigned'>('active');

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {};
      if (search) params.search = search;
      const res = await employeeApi.getAll(params);
      setEmployees(res.data.data || []);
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

  return (
    <>
      <TopBar
        title="Nhân viên"
        subtitle={`${employees.filter((e) => e.status === 1).length} hoạt động / ${employees.length} tổng`}
        actions={
          <button className={styles.btnCreate} onClick={() => { setEditingId(null); setShowForm(true); }}>
            ➕ Thêm nhân viên
          </button>
        }
      />
      <div className={styles.page}>
        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'active' ? styles.active : ''}`}
            onClick={() => setActiveTab('active')}
          >
            Đang làm việc ({employees.filter((e) => e.status === 1).length})
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'resigned' ? styles.active : ''}`}
            onClick={() => setActiveTab('resigned')}
          >
            Đã nghỉ việc ({employees.filter((e) => e.status === -1).length})
          </button>
        </div>

        {/* Search */}
        <div className={styles.searchBar}>
          <span className={styles.searchIcon}>🔍</span>
          <input
            type="text"
            placeholder="Tìm theo tên, email, mã NV..."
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
        ) : (
          <div className={styles.tableWrapper}>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Mã NV</th>
                    <th>Họ tên</th>
                    <th>Email</th>
                    <th>Chức vụ</th>
                    <th>Vân tay ID</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.map((emp) => {
                    const st = STATUS_LABELS[emp.status] || { label: '?', class: '' };
                    return (
                      <tr key={emp.id} onClick={() => { setEditingId(emp.id); setShowForm(true); }}>
                        <td className={styles.code}>{emp.employeeCode || '--'}</td>
                        <td className={styles.name}>
                          <div className={styles.nameCell}>
                            <div className={styles.avatarSmall}>
                              {getAvatarSrc(emp.avatarUrl) ? (
                                <img src={getAvatarSrc(emp.avatarUrl)!} alt="" className={styles.avatarImg} />
                              ) : (
                                <span className={styles.avatarFallback}>
                                  {emp.fullName.charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>
                            {emp.fullName}
                          </div>
                        </td>
                        <td className={styles.email}>{emp.email}</td>
                        <td>{emp.position || '--'}</td>
                        <td className={styles.fpId}>
                          {emp.fingerprintId !== null ? (
                            <span className={styles.fpBadge}>{emp.fingerprintId}</span>
                          ) : (
                            <span className={styles.fpEmpty}>Chưa gán</span>
                          )}
                        </td>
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
                      <td colSpan={7} className={styles.empty}>{search ? 'Không có kết quả' : 'Không tìm thấy nhân viên nào'}</td>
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
    </>
  );
}
