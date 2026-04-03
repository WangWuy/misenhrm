'use client';

import { useEffect, useState } from 'react';
import TopBar from '@/components/layout/TopBar';
import { ScheduleAssignModal, type ScheduleAssignWorkSchedule } from '@/components/settings/ScheduleAssignModal';
import { workScheduleApi } from '@/services/attendance.service';
import styles from './page.module.scss';

type WorkSchedule = ScheduleAssignWorkSchedule;

const EMPTY_SCHEDULE: Omit<WorkSchedule, 'id' | 'isDefault'> = {
  name: '',
  startTime: '08:00',
  endTime: '17:00',
  lunchStart: '12:00',
  lunchEnd: '13:00',
  lunchPaid: false,
  graceMinutes: 15,
  checkoutGraceMinutes: 0,
  missingCheckoutReminderEnabled: true,
  missingCheckoutReminderTime: '18:00',
};

export default function SettingsPage() {
  const [schedules, setSchedules] = useState<WorkSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Partial<WorkSchedule>>({});
  const [saving, setSaving] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newSchedule, setNewSchedule] = useState({ ...EMPTY_SCHEDULE });
  const [creating, setCreating] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [assigningSchedule, setAssigningSchedule] = useState<WorkSchedule | null>(null);

  const fetchSchedules = async () => {
    setLoading(true);
    try {
      const res = await workScheduleApi.getAll();
      setSchedules(res.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSchedules(); }, []);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const showError = (msg: string) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(null), 5000);
  };

  const startEdit = (s: WorkSchedule) => {
    setEditingId(s.id);
    setEditData({ ...s });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditData({});
  };

  const handleSave = async () => {
    if (!editingId || !editData) return;
    setSaving(true);
    try {
      await workScheduleApi.update(editingId, {
        name: editData.name,
        startTime: editData.startTime,
        endTime: editData.endTime,
        lunchStart: editData.lunchStart || null,
        lunchEnd: editData.lunchEnd || null,
        lunchPaid: editData.lunchPaid,
        graceMinutes: editData.graceMinutes,
        checkoutGraceMinutes: editData.checkoutGraceMinutes,
        missingCheckoutReminderEnabled: editData.missingCheckoutReminderEnabled,
        missingCheckoutReminderTime: editData.missingCheckoutReminderTime || null,
      });
      setEditingId(null);
      setEditData({});
      await fetchSchedules();
      showSuccess('Đã cập nhật ca làm việc!');
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      showError(err?.response?.data?.message || 'Lỗi khi lưu ca làm việc');
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      await workScheduleApi.create({
        ...newSchedule,
        lunchStart: newSchedule.lunchStart || null,
        lunchEnd: newSchedule.lunchEnd || null,
        missingCheckoutReminderTime: newSchedule.missingCheckoutReminderTime || null,
      });
      setShowCreateForm(false);
      setNewSchedule({ ...EMPTY_SCHEDULE });
      await fetchSchedules();
      showSuccess('Đã tạo ca làm việc mới!');
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      showError(err?.response?.data?.message || 'Lỗi khi tạo ca');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Xoá ca làm việc này?')) return;
    try {
      await workScheduleApi.delete(id);
      await fetchSchedules();
      showSuccess('Đã xoá ca làm việc!');
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      showError(err?.response?.data?.message || 'Không thể xoá ca này');
    }
  };

  const update = (
    setter: React.Dispatch<React.SetStateAction<Partial<WorkSchedule>>> | React.Dispatch<React.SetStateAction<typeof EMPTY_SCHEDULE>>,
    field: string,
    value: string | number | boolean
  ) => {
    (setter as React.Dispatch<React.SetStateAction<Record<string, unknown>>>)((prev: Record<string, unknown>) => ({ ...prev, [field]: value }));
  };

  const renderScheduleFields = (
    data: Partial<WorkSchedule>,
    setter: React.Dispatch<React.SetStateAction<Partial<WorkSchedule>>> | React.Dispatch<React.SetStateAction<typeof EMPTY_SCHEDULE>>
  ) => (
    <div className={styles.formGrid}>
      <div className={styles.field}>
        <label>Tên ca</label>
        <input id={`sch-name-${(data as WorkSchedule).id || 'new'}`} type="text" value={data.name || ''} onChange={(e) => update(setter, 'name', e.target.value)} />
      </div>
      <div className={styles.field}>
        <label>Giờ bắt đầu</label>
        <input type="time" value={data.startTime || ''} onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()} onChange={(e) => update(setter, 'startTime', e.target.value)} />
      </div>
      <div className={styles.field}>
        <label>Giờ kết thúc</label>
        <input type="time" value={data.endTime || ''} onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()} onChange={(e) => update(setter, 'endTime', e.target.value)} />
      </div>
      <div className={styles.field}>
        <label>Nghỉ trưa bắt đầu</label>
        <input type="time" value={data.lunchStart || ''} onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()} onChange={(e) => update(setter, 'lunchStart', e.target.value)} />
      </div>
      <div className={styles.field}>
        <label>Nghỉ trưa kết thúc</label>
        <input type="time" value={data.lunchEnd || ''} onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()} onChange={(e) => update(setter, 'lunchEnd', e.target.value)} />
      </div>
      <div className={styles.field}>
        <label>Linh động vào (phút)</label>
        <input type="number" value={data.graceMinutes ?? 15} onChange={(e) => update(setter, 'graceMinutes', Number(e.target.value))} min={0} max={180} />
      </div>
      <div className={styles.field}>
        <label>Linh động ra (phút)</label>
        <input type="number" value={data.checkoutGraceMinutes ?? 0} onChange={(e) => update(setter, 'checkoutGraceMinutes', Number(e.target.value))} min={0} max={180} />
      </div>
      <div className={styles.fieldCheckbox}>
        <label>
          <input type="checkbox" checked={data.lunchPaid ?? false} onChange={(e) => update(setter, 'lunchPaid', e.target.checked)} />
          <span>Nghỉ trưa có lương</span>
        </label>
      </div>
      <div className={styles.fieldCheckbox}>
        <label>
          <input type="checkbox" checked={data.missingCheckoutReminderEnabled ?? true} onChange={(e) => update(setter, 'missingCheckoutReminderEnabled', e.target.checked)} />
          <span>Bật nhắc nhân viên thiếu checkout</span>
        </label>
      </div>
      <div className={styles.field}>
        <label>Giờ nhắc thiếu checkout</label>
        <input type="time" value={data.missingCheckoutReminderTime || ''} onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()} onChange={(e) => update(setter, 'missingCheckoutReminderTime', e.target.value)} disabled={!data.missingCheckoutReminderEnabled} />
      </div>
    </div>
  );

  return (
    <>
      <TopBar
        title="Cài đặt"
        subtitle="Cấu hình hệ thống"
        actions={
          <button id="btn-add-schedule" className={styles.btnCreate} onClick={() => setShowCreateForm(true)}>
            ➕ Thêm ca
          </button>
        }
      />
      <div className={styles.page}>
        {(successMsg || errorMsg) && (
          <div className={successMsg ? styles.successMsg : styles.errorMsg}>
            {successMsg || errorMsg}
          </div>
        )}

        {loading ? (
          <div className={styles.loading}><div className={styles.spinner} /></div>
        ) : (
          <div className={styles.scheduleList}>
            {/* Create form */}
            {showCreateForm && (
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3 className={styles.cardTitle}>✨ Ca làm việc mới</h3>
                </div>
                {renderScheduleFields(newSchedule, setNewSchedule as React.Dispatch<React.SetStateAction<Partial<WorkSchedule>>>)}
                <div className={styles.formActions}>
                  <button id="btn-create-schedule" className={styles.btnSave} onClick={handleCreate} disabled={creating}>
                    {creating ? 'Đang tạo...' : '💾 Tạo ca'}
                  </button>
                  <button className={styles.btnCancel} onClick={() => { setShowCreateForm(false); setNewSchedule({ ...EMPTY_SCHEDULE }); }}>
                    Huỷ
                  </button>
                </div>
              </div>
            )}

            {schedules.map((s) => (
              <div key={s.id} className={styles.card}>
                <div className={styles.cardHeader}>
                  {editingId === s.id ? (
                    <h3 className={styles.cardTitle}>✏️ Đang chỉnh sửa</h3>
                  ) : (
                    <div className={styles.cardMeta}>
                      <h3 className={styles.cardTitle}>
                        ⏰ {s.name}
                        {s.isDefault && <span className={styles.badgeDefault}>Mặc định</span>}
                      </h3>
                      <p className={styles.schedulePreview}>{s.startTime} — {s.endTime} &nbsp;|&nbsp; Linh động vào: {s.graceMinutes}p</p>
                    </div>
                  )}
                  <div className={styles.cardActions}>
                    {editingId === s.id ? (
                      <>
                        <button id={`btn-save-${s.id}`} className={styles.btnSave} onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : '💾 Lưu'}</button>
                        <button className={styles.btnCancel} onClick={cancelEdit}>Huỷ</button>
                      </>
                    ) : (
                      <>
                        <button id={`btn-edit-${s.id}`} className={styles.btnEdit} onClick={() => startEdit(s)}>✏️ Sửa</button>
                        <button id={`btn-assign-${s.id}`} className={styles.btnAssign} onClick={() => setAssigningSchedule(s)}>📅 Gán ca</button>
                        {!s.isDefault && (
                          <button id={`btn-delete-${s.id}`} className={styles.btnDelete} onClick={() => handleDelete(s.id)}>🗑</button>
                        )}
                      </>
                    )}
                  </div>
                </div>
                {editingId === s.id && renderScheduleFields(editData, setEditData)}
              </div>
            ))}

            {schedules.length === 0 && !showCreateForm && (
              <div className={styles.empty}>Chưa có ca làm việc nào</div>
            )}
          </div>
        )}
      </div>

      <ScheduleAssignModal
        isOpen={!!assigningSchedule}
        schedule={assigningSchedule}
        onClose={() => setAssigningSchedule(null)}
        onAssigned={(message) => {
          setAssigningSchedule(null);
          showSuccess(message);
        }}
      />
    </>
  );
}
