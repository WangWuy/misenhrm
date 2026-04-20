// Model Registry — import all models to trigger init()
import './baseModel/_base.model';
import './user.model';
import './audit-log.model';
import './device.model';
import './attendance-log.model';
import './attendance-record.model';
import './notification.model';
import './attendance-access.model';

// =====================================================
// IMPORTS
// =====================================================

import { User } from './user.model';
import { AuditLog } from './audit-log.model';
import { Device } from './device.model';
import { AttendanceLog } from './attendance-log.model';
import { AttendanceRecord } from './attendance-record.model';
import { Notification } from './notification.model';
import { AttendanceAccess } from './attendance-access.model';

// =====================================================
// ASSOCIATIONS
// =====================================================

// AuditLog → User
AuditLog.belongsTo(User, { foreignKey: 'performedBy', as: 'performer' });

// AttendanceLog → Device
AttendanceLog.belongsTo(Device, { foreignKey: 'deviceId', as: 'device' });
Device.hasMany(AttendanceLog, { foreignKey: 'deviceId', as: 'logs' });

// AttendanceRecord → User
AttendanceRecord.belongsTo(User, { foreignKey: 'userId', as: 'user' });
User.hasMany(AttendanceRecord, { foreignKey: 'userId', as: 'attendanceRecords' });

// Notification → User
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });
User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications' });

// AttendanceAccess → User (viewer / employee)
AttendanceAccess.belongsTo(User, { foreignKey: 'viewerUserId', as: 'viewer' });
AttendanceAccess.belongsTo(User, { foreignKey: 'employeeUserId', as: 'employee' });
User.hasMany(AttendanceAccess, { foreignKey: 'viewerUserId', as: 'attendanceAccesses' });
User.hasMany(AttendanceAccess, { foreignKey: 'employeeUserId', as: 'attendanceViewers' });

// =====================================================
// EXPORTS
// =====================================================

export { User } from './user.model';
export { AuditLog } from './audit-log.model';
export { Device } from './device.model';
export { AttendanceLog } from './attendance-log.model';
export { AttendanceRecord } from './attendance-record.model';
export { Notification } from './notification.model';
export { AttendanceAccess } from './attendance-access.model';
