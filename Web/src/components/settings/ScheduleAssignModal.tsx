'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { employeeApi, shiftAssignmentApi } from '@/services/attendance.service';
import styles from './ScheduleAssignModal.module.scss';

export interface ScheduleAssignWorkSchedule {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  lunchStart: string | null;
  lunchEnd: string | null;
  lunchPaid: boolean;
  graceMinutes: number;
  checkoutGraceMinutes: number;
  missingCheckoutReminderEnabled: boolean;
  missingCheckoutReminderTime: string | null;
  isDefault: boolean;
}

interface EmployeeOption {
  id: number;
  fullName: string;
  email: string;
  employeeCode: string | null;
  position: string | null;
}

interface ScheduleAssignModalProps {
  isOpen: boolean;
  schedule: ScheduleAssignWorkSchedule | null;
  onClose: () => void;
  onAssigned: (message: string) => void;
}

function formatApiError(error: unknown): string {
  if (
    typeof error === 'object'
    && error !== null
    && 'response' in error
    && typeof (error as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
  ) {
    return (error as { response?: { data?: { message?: string } } }).response!.data!.message!;
  }

  return error instanceof Error ? error.message : 'Có lỗi xảy ra';
}

function getCurrentMonthValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function buildMonthMeta(monthValue: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const daysInMonth = new Date(year, month, 0).getDate();
  const dates = Array.from({ length: daysInMonth }, (_, index) => (
    `${monthValue}-${String(index + 1).padStart(2, '0')}`
  ));

  return {
    year,
    month,
    totalDays: daysInMonth,
    startDate: `${monthValue}-01`,
    endDate: `${monthValue}-${String(daysInMonth).padStart(2, '0')}`,
    label: `tháng ${String(month).padStart(2, '0')}/${year}`,
    dates,
  };
}

export function ScheduleAssignModal({
  isOpen,
  schedule,
  onClose,
  onAssigned,
}: ScheduleAssignModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [employeesError, setEmployeesError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthValue());
  const [assignedDayCount, setAssignedDayCount] = useState(0);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const monthMeta = useMemo(() => buildMonthMeta(selectedMonth), [selectedMonth]);
  const selectedEmployee = useMemo(
    () => employees.find((employee) => employee.id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId]
  );
  const filteredEmployees = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return employees;

    return employees.filter((employee) => (
      employee.fullName.toLowerCase().includes(keyword)
      || employee.email.toLowerCase().includes(keyword)
      || (employee.employeeCode || '').toLowerCase().includes(keyword)
    ));
  }, [employees, search]);

  useEffect(() => {
    if (!isOpen || !schedule) return;

    setEmployees([]);
    setEmployeesError(null);
    setEmployeesLoading(true);
    setSearch('');
    setSelectedEmployeeId(null);
    setSelectedMonth(getCurrentMonthValue());
    setAssignedDayCount(0);
    setSnapshotError(null);
    setSaveError(null);

    let ignore = false;

    employeeApi
      .getAll({ status: 1, limit: 200 })
      .then((response) => {
        if (ignore) return;
        setEmployees(response.data.data || []);
      })
      .catch((error: unknown) => {
        if (ignore) return;
        setEmployeesError(formatApiError(error));
      })
      .finally(() => {
        if (ignore) return;
        setEmployeesLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [isOpen, schedule]);

  useEffect(() => {
    if (isOpen) {
      modalRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !schedule || !selectedEmployeeId || !monthMeta) {
      setAssignedDayCount(0);
      setSnapshotError(null);
      setSnapshotLoading(false);
      return;
    }

    let ignore = false;

    setSnapshotLoading(true);
    setSnapshotError(null);

    shiftAssignmentApi
      .getAssignments(selectedEmployeeId, monthMeta.startDate, monthMeta.endDate)
      .then((response) => {
        if (ignore) return;
        setAssignedDayCount((response.data.data || []).length);
      })
      .catch((error: unknown) => {
        if (ignore) return;
        setSnapshotError(formatApiError(error));
      })
      .finally(() => {
        if (ignore) return;
        setSnapshotLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [isOpen, monthMeta, schedule, selectedEmployeeId]);

  if (!isOpen || !schedule) {
    return null;
  }

  const handleSave = async () => {
    if (!selectedEmployee || !monthMeta) return;

    setSaving(true);
    setSaveError(null);

    try {
      await shiftAssignmentApi.batch(selectedEmployee.id, {
        mode: 'apply',
        dates: monthMeta.dates,
        workScheduleId: schedule.id,
      });

      onAssigned(`Đã gán ca "${schedule.name}" cho ${selectedEmployee.fullName} trong ${monthMeta.label}.`);
      onClose();
    } catch (error: unknown) {
      setSaveError(formatApiError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose} aria-modal="true" role="dialog">
      <div
        ref={modalRef}
        className={styles.modal}
        onClick={(event) => event.stopPropagation()}
        tabIndex={-1}
      >
        <div className={styles.header}>
          <div className={styles.headerInfo}>
            <h2 className={styles.title}>Gán ca nhanh theo tháng</h2>
            <p className={styles.subtitle}>Chọn một nhân viên và một tháng để áp toàn bộ ngày trong tháng.</p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Đóng">
            <X />
          </button>
        </div>

        <div className={styles.body}>
          {saveError && <div className={styles.errorBox}>{saveError}</div>}
          {employeesError && <div className={styles.errorBox}>{employeesError}</div>}

          <section className={styles.scheduleCard}>
            <div className={styles.scheduleHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Ca đang chọn</p>
                <h3 className={styles.scheduleName}>
                  {schedule.name}
                  {schedule.isDefault && <span className={styles.defaultBadge}>Mặc định</span>}
                </h3>
              </div>
              <div className={styles.scheduleTime}>
                <strong>{schedule.startTime} - {schedule.endTime}</strong>
                <span>
                  {schedule.lunchStart && schedule.lunchEnd
                    ? `Nghỉ trưa ${schedule.lunchStart} - ${schedule.lunchEnd}`
                    : 'Không có nghỉ trưa'}
                </span>
              </div>
            </div>
          </section>

          <div className={styles.controls}>
            <label className={styles.field}>
              <span>Tháng áp dụng</span>
              <input
                id="assign-month"
                className={styles.input}
                type="month"
                value={selectedMonth}
                onClick={(event) => 'showPicker' in event.currentTarget && event.currentTarget.showPicker()}
                onChange={(event) => setSelectedMonth(event.target.value)}
              />
            </label>

            <label className={styles.field}>
              <span>Tìm nhân viên</span>
              <input
                id="assign-search-employee"
                className={styles.input}
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tên, email hoặc mã NV"
              />
            </label>
          </div>

          <section className={styles.employeeSection}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Nhân viên</p>
                <h3 className={styles.sectionTitle}>Chọn 1 nhân viên active</h3>
              </div>
              <span className={styles.sectionMeta}>{filteredEmployees.length} người</span>
            </div>

            {employeesLoading ? (
              <div className={styles.loadingState}>
                <div className={styles.spinner} />
                <span>Đang tải danh sách nhân viên...</span>
              </div>
            ) : filteredEmployees.length === 0 ? (
              <div className={styles.emptyState}>Không tìm thấy nhân viên phù hợp.</div>
            ) : (
              <div className={styles.employeeList}>
                {filteredEmployees.map((employee) => {
                  const isSelected = employee.id === selectedEmployeeId;
                  return (
                    <button
                      key={employee.id}
                      id={`assign-employee-${employee.id}`}
                      type="button"
                      className={`${styles.employeeOption} ${isSelected ? styles.employeeOptionActive : ''}`}
                      onClick={() => {
                        setSelectedEmployeeId(employee.id);
                        setSaveError(null);
                      }}
                    >
                      <div className={styles.employeeMain}>
                        <strong>{employee.fullName}</strong>
                        <span>{employee.email}</span>
                      </div>
                      <div className={styles.employeeMeta}>
                        <span>{employee.employeeCode || 'Chưa có mã NV'}</span>
                        <span>{employee.position || 'Chưa có chức vụ'}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className={styles.summaryCard}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Kiểm tra trước khi lưu</p>
                <h3 className={styles.sectionTitle}>Tóm tắt áp dụng</h3>
              </div>
            </div>

            {!selectedEmployee ? (
              <div className={styles.infoBox}>Chọn nhân viên để xem số ngày đang được gán riêng trong tháng.</div>
            ) : snapshotLoading ? (
              <div className={styles.loadingState}>
                <div className={styles.spinner} />
                <span>Đang kiểm tra lịch đã gán...</span>
              </div>
            ) : snapshotError ? (
              <div className={styles.errorBox}>{snapshotError}</div>
            ) : (
              <div className={styles.warningBox}>
                <p>
                  {monthMeta?.label} hiện có <strong>{assignedDayCount}</strong> ngày đã gán riêng cho <strong>{selectedEmployee.fullName}</strong>.
                </p>
                <p>
                  Khi lưu, hệ thống sẽ ghi đè toàn bộ <strong>{monthMeta?.totalDays || 0}</strong> ngày trong tháng sang ca <strong>{schedule.name}</strong>.
                </p>
              </div>
            )}
          </section>
        </div>

        <div className={styles.footer}>
          <button type="button" className={styles.btnCancel} onClick={onClose} disabled={saving}>
            Huỷ
          </button>
          <button
            id="btn-confirm-assign-month"
            type="button"
            className={styles.btnPrimary}
            onClick={handleSave}
            disabled={saving || !selectedEmployeeId || !monthMeta}
          >
            {saving ? 'Đang gán...' : 'Gán ca cho cả tháng'}
          </button>
        </div>
      </div>
    </div>
  );
}
