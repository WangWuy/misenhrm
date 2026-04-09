import api from '@/lib/api';

export const attendanceApi = {
  getToday: () => api.get('/attendance/today'),
  getMyAttendance: (month: string) => api.get(`/attendance/my?month=${month}`),
  getMyScheduleBoard: (month: string) => api.get(`/attendance/my/schedule-board?month=${month}`),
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
  getScheduleBoard: (month: string, filters?: { name?: string; role?: number }) => {
    const params = new URLSearchParams({ month });
    if (filters?.name?.trim()) params.set('name', filters.name.trim());
    if (filters?.role) params.set('role', String(filters.role));
    return api.get(`/attendance/schedule-board?${params}`);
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
};

export const deviceApi = {
  getAll: () => api.get('/devices'),
  create: (data: Record<string, unknown>) => api.post('/devices', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/devices/${id}`, data),
  getStats: (id: number) => api.get(`/devices/${id}/stats`),
  ping: (id: number) => api.post(`/devices/${id}/ping`),
  sync: (id: number, date?: string) => api.post(`/devices/${id}/sync${date ? `?date=${date}` : ''}`),
  checkStatus: () => api.post('/devices/check-status'),
  delete: (id: number) => api.delete(`/devices/${id}`),
};

export const workScheduleApi = {
  getAll: () => api.get('/work-schedule'),
  create: (data: Record<string, unknown>) => api.post('/work-schedule', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/work-schedule/${id}`, data),
  delete: (id: number) => api.delete(`/work-schedule/${id}`),
};

export const shiftAssignmentApi = {
  getAssignments: (employeeId: number, start: string, end: string) =>
    api.get(`/employees/${employeeId}/shifts?start=${start}&end=${end}`),
  assign: (employeeId: number, data: {
    assignmentType?: 'work' | 'off';
    workScheduleId?: number | null;
    date: string;
    overrideStartTime?: string | null;
    overrideEndTime?: string | null;
    overrideLunchStart?: string | null;
    overrideLunchEnd?: string | null;
  }) =>
    api.post(`/employees/${employeeId}/shifts`, data),
  bulkAssign: (employeeId: number, data: {
    assignmentType?: 'work' | 'off';
    workScheduleId?: number | null;
    dates: string[];
    overrideStartTime?: string | null;
    overrideEndTime?: string | null;
    overrideLunchStart?: string | null;
    overrideLunchEnd?: string | null;
  }) =>
    api.post(`/employees/${employeeId}/shifts/bulk`, data),
  batch: (
    employeeId: number,
    data:
      | {
          mode: 'apply';
          dates: string[];
          assignmentType?: 'work' | 'off';
          workScheduleId?: number | null;
          overrideStartTime?: string | null;
          overrideEndTime?: string | null;
          overrideLunchStart?: string | null;
          overrideLunchEnd?: string | null;
        }
      | {
          mode: 'reset';
          dates: string[];
        }
  ) => api.post(`/employees/${employeeId}/shifts/batch`, data),
  remove: (employeeId: number, date: string) =>
    api.delete(`/employees/${employeeId}/shifts/${date}`),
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
