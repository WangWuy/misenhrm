import { AuditLog, AuditAction } from '../models/audit-log.model';
import { User } from '../models/user.model';
import { Op, WhereOptions } from 'sequelize';

// =====================================================
// TYPES
// =====================================================

export interface AuditOptions {
    ipAddress?: string | null;
    userAgent?: string | null;
    reason?: string | null;
}

export interface AuditLogFilter {
    entityType?: string;
    entityId?: number;
    action?: AuditAction;
    performedBy?: number;
    fromDate?: Date;
    toDate?: Date;
}

// =====================================================
// SERVICE
// =====================================================

export const AuditLogService = {
    getActionName(action: AuditAction): string {
        switch (action) {
            case AuditAction.CREATE: return 'CREATE';
            case AuditAction.UPDATE: return 'UPDATE';
            case AuditAction.DELETE: return 'DELETE';
            case AuditAction.RESTORE: return 'RESTORE';
            default: return 'UNKNOWN';
        }
    },

    formatLog(log: any) {
        return {
            id: log.id,
            entityType: log.entityType,
            entityId: log.entityId,
            action: this.getActionName(log.action),
            actionCode: log.action,
            oldValue: log.oldValue,
            newValue: log.newValue,
            changedFields: log.changedFields,
            performedBy: log.performedBy,
            performer: log.performer ? {
                id: log.performer.id,
                username: log.performer.username,
                fullName: log.performer.fullName,
                avatarUrl: log.performer.avatarUrl
            } : null,
            ipAddress: log.ipAddress,
            userAgent: log.userAgent,
            reason: log.reason,
            createdAt: log.createdAt
        };
    },

    async logCreate(
        entityType: string,
        entityId: number,
        performedBy: number,
        newValue: Record<string, any>,
        options?: AuditOptions
    ) {
        return AuditLog.create({
            entityType,
            entityId,
            action: AuditAction.CREATE,
            performedBy,
            oldValue: null,
            newValue,
            changedFields: Object.keys(newValue),
            ipAddress: options?.ipAddress ?? null,
            userAgent: options?.userAgent ?? null,
            reason: options?.reason ?? null,
        });
    },

    async logUpdate(
        entityType: string,
        entityId: number,
        performedBy: number,
        oldValue: Record<string, any>,
        newValue: Record<string, any>,
        options?: AuditOptions
    ) {
        const changedFields = Object.keys(newValue).filter(
            key => JSON.stringify(oldValue[key]) !== JSON.stringify(newValue[key])
        );

        return AuditLog.create({
            entityType,
            entityId,
            action: AuditAction.UPDATE,
            performedBy,
            oldValue,
            newValue,
            changedFields,
            ipAddress: options?.ipAddress ?? null,
            userAgent: options?.userAgent ?? null,
            reason: options?.reason ?? null,
        });
    },

    async logDelete(
        entityType: string,
        entityId: number,
        performedBy: number,
        oldValue: Record<string, any>,
        options?: AuditOptions
    ) {
        return AuditLog.create({
            entityType,
            entityId,
            action: AuditAction.DELETE,
            performedBy,
            oldValue,
            newValue: null,
            changedFields: null,
            ipAddress: options?.ipAddress ?? null,
            userAgent: options?.userAgent ?? null,
            reason: options?.reason ?? null,
        });
    },

    async getEntityHistory(entityType: string, entityId: number) {
        const logs = await AuditLog.findAll({
            where: { entityType, entityId },
            include: [{ model: User, as: 'performer', attributes: ['id', 'fullName', 'username', 'avatarUrl'] }],
            order: [['createdAt', 'DESC']],
        });
        return logs.map(log => this.formatLog(log));
    },

    async getUserActivity(userId: number, limit: number = 50) {
        const logs = await AuditLog.findAll({
            where: { performedBy: userId },
            include: [{ model: User, as: 'performer', attributes: ['id', 'fullName', 'username', 'avatarUrl'] }],
            order: [['createdAt', 'DESC']],
            limit,
        });
        return logs.map(log => this.formatLog(log));
    },

    async searchLogs(filters: AuditLogFilter, page: number = 1, limit: number = 20) {
        const where: WhereOptions = {};
        if (filters.entityType) (where as any).entityType = filters.entityType;
        if (filters.entityId) (where as any).entityId = filters.entityId;
        if (filters.action) (where as any).action = filters.action;
        if (filters.performedBy) (where as any).performedBy = filters.performedBy;
        if (filters.fromDate || filters.toDate) {
            (where as any).createdAt = {};
            if (filters.fromDate) (where as any).createdAt[Op.gte] = filters.fromDate;
            if (filters.toDate) (where as any).createdAt[Op.lte] = filters.toDate;
        }

        const offset = (page - 1) * limit;
        const { rows, count } = await AuditLog.findAndCountAll({
            where,
            include: [{ model: User, as: 'performer', attributes: ['id', 'fullName', 'username', 'avatarUrl'] }],
            order: [['createdAt', 'DESC']],
            limit,
            offset,
        });

        return {
            data: rows.map(log => this.formatLog(log)),
            total: count,
            page,
            totalPages: Math.ceil(count / limit),
        };
    },

    async getRecentActivity(limit: number = 10) {
        const logs = await AuditLog.findAll({
            include: [{ model: User, as: 'performer', attributes: ['id', 'fullName', 'username', 'avatarUrl'] }],
            order: [['createdAt', 'DESC']],
            limit,
        });
        return logs.map(log => this.formatLog(log));
    },
};
