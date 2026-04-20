import api from '@/lib/api';

export const attendanceApi = {
  getToday: () => api.get('/attendance/today'),
  getMyAttendance: (month: string) => api.get(`/attendance/my?month=${month}`),
  getEmployeeAttendance: (id: number, month: string) => api.get(`/attendance/employee/${id}?month=${month}`),
  getEmployeeLogs: (id: number, date: string) => api.get(`/attendance/employee/${id}/logs?date=${date}`),
  updateEmployeeRecord: (
    id: number,
    date: string,
    data: { checkInTime: string | null; checkOutTime: string | null; note: string }
  ) => api.patch(`/attendance/employee/${id}/records/${date}`, data),
  getTimesheet: (month: string, filters?: { name?: string; status?: number[]; role?: number }) => {
    const params = new URLSearchParams({ month });
    if (filters?.name?.trim()) params.set('name', filters.name.trim());
    if (filters?.status?.length) params.set('status', filters.status.join(','));
    if (filters?.role) params.set('role', String(filters.role));
    return api.get(`/attendance/timesheet?${params}`);
  },

  getDaySummary: (date: string, filters?: { role?: number }) => {
    const params = new URLSearchParams({ date });
    if (filters?.role) params.set('role', String(filters.role));
    return api.get(`/attendance/day-summary?${params}`);
  },
  syncAll: () => api.post('/attendance/sync'),
  syncCloud: (date?: string) => api.post(`/attendance/sync/cloud${date ? `?date=${date}` : ''}`),
  cloudStatus: () => api.get('/attendance/cloud-status'),
};

export const employeeApi = {
  getAll: (params?: Record<string, string | number>) => api.get('/employees', { params }),
  getDeleted: (params?: Record<string, string | number>) => api.get('/employees/deleted', { params }),
  getById: (id: number) => api.get(`/employees/${id}`),
  create: (data: Record<string, unknown>) => api.post('/employees', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/employees/${id}`, data),
  uploadAvatar: (id: number, file: File) => {
    const form = new FormData();
    form.append('avatar', file);
    return api.patch(`/employees/${id}/avatar`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  assignFingerprint: (id: number, fingerprintId: number) => api.patch(`/employees/${id}/fingerprint`, { fingerprintId }),
  markResigned: (id: number) => api.patch(`/employees/${id}/resign`),
  markActive: (id: number) => api.patch(`/employees/${id}/restore`),
  delete: (id: number) => api.delete(`/employees/${id}`),
  rollback: (id: number) => api.patch(`/employees/${id}/rollback`),
  hardDelete: (id: number) => api.delete(`/employees/${id}/hard-delete`),
  syncYunatt: () => api.post('/employees/sync-yunatt'),
};

export const deviceApi = {
  getAll: () => api.get('/devices'),
  create: (data: Record<string, unknown>) => api.post('/devices', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/devices/${id}`, data),
  getStats: (id: number) => api.get(`/devices/${id}/stats`),
  checkStatus: () => api.post('/devices/check-status'), // queries YunAtt Cloud for device status
  delete: (id: number) => api.delete(`/devices/${id}`),
};


export const exportApi = {
  downloadTimesheet: (month: string) => {
    const params = new URLSearchParams({ month });
    return api.get(`/export/timesheet?${params}`, { responseType: 'blob' });
  },
};

export const notificationApi = {
  getAll: (limit = 20, offset = 0) => api.get(`/notifications?limit=${limit}&offset=${offset}`),
  getUnreadCount: () => api.get('/notifications/unread-count'),
  markAsRead: (id: number) => api.patch(`/notifications/${id}/read`),
  markAllAsRead: () => api.patch('/notifications/read-all'),
};
