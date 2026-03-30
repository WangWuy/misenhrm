import { DataTypes, Optional } from 'sequelize';
import { BaseAttributes, BaseModel, baseModelAttributes, getForceDeleteModelConfig } from './baseModel/_base.model';

// =====================================================
// ENUMS
// =====================================================

export enum AuditAction {
    CREATE = 1,
    UPDATE = 2,
    DELETE = 3,
    RESTORE = 4
}

// =====================================================
// ATTRIBUTES
// =====================================================

export interface AuditLogAttributes extends BaseAttributes {
    entityType: string;
    entityId: number;
    action: AuditAction;
    oldValue: Record<string, any> | null;
    newValue: Record<string, any> | null;
    changedFields: string[] | null;
    performedBy: number;
    ipAddress: string | null;
    userAgent: string | null;
    reason: string | null;
}

export interface AuditLogCreationAttributes extends Optional<
    AuditLogAttributes,
    'id' | 'isDelete' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'oldValue' | 'newValue' | 'changedFields' | 'ipAddress' | 'userAgent' | 'reason'
> { }

// =====================================================
// MODEL
// =====================================================

export class AuditLog extends BaseModel<AuditLogAttributes, AuditLogCreationAttributes>
    implements AuditLogAttributes {
    public entityType!: string;
    public entityId!: number;
    public action!: AuditAction;
    public oldValue!: Record<string, any> | null;
    public newValue!: Record<string, any> | null;
    public changedFields!: string[] | null;
    public performedBy!: number;
    public ipAddress!: string | null;
    public userAgent!: string | null;
    public reason!: string | null;

    // Helper methods
    public getActionName(): string {
        switch (this.action) {
            case AuditAction.CREATE: return 'CREATE';
            case AuditAction.UPDATE: return 'UPDATE';
            case AuditAction.DELETE: return 'DELETE';
            case AuditAction.RESTORE: return 'RESTORE';
            default: return 'UNKNOWN';
        }
    }

    /**
     * Static helper — create audit log entry directly
     */
    public static async logChange(
        entityType: string,
        entityId: number,
        action: AuditAction,
        performedBy: number,
        options?: {
            oldValue?: Record<string, any> | null;
            newValue?: Record<string, any> | null;
            changedFields?: string[] | null;
            ipAddress?: string | null;
            userAgent?: string | null;
            reason?: string | null;
        }
    ): Promise<AuditLog> {
        return AuditLog.create({
            entityType,
            entityId,
            action,
            performedBy,
            oldValue: options?.oldValue ?? null,
            newValue: options?.newValue ?? null,
            changedFields: options?.changedFields ?? null,
            ipAddress: options?.ipAddress ?? null,
            userAgent: options?.userAgent ?? null,
            reason: options?.reason ?? null,
        });
    }

    // Association placeholder
    public readonly performer?: any;

    public static associate(models: any): void {
        AuditLog.belongsTo(models.User, {
            foreignKey: 'performedBy',
            as: 'performer'
        });
    }
}

// =====================================================
// INIT
// =====================================================

AuditLog.init(
    {
        ...baseModelAttributes,

        entityType: {
            type: DataTypes.STRING(50),
            allowNull: false,
            comment: 'Entity type: User, Employee, Attendance, Leave, etc.'
        },

        entityId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            comment: 'ID of the entity'
        },

        action: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: {
                isIn: {
                    args: [[AuditAction.CREATE, AuditAction.UPDATE, AuditAction.DELETE, AuditAction.RESTORE]],
                    msg: 'Invalid audit action'
                }
            },
            comment: '1=CREATE, 2=UPDATE, 3=DELETE, 4=RESTORE'
        },

        oldValue: {
            type: DataTypes.JSONB,
            allowNull: true,
            comment: 'Snapshot before change'
        },

        newValue: {
            type: DataTypes.JSONB,
            allowNull: true,
            comment: 'Snapshot after change'
        },

        changedFields: {
            type: DataTypes.JSONB,
            allowNull: true,
            comment: 'List of changed fields'
        },

        performedBy: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: { model: 'Users', key: 'id' },
            comment: 'User who performed the action'
        },

        ipAddress: {
            type: DataTypes.STRING(45),
            allowNull: true,
            comment: 'IP address of the requester'
        },

        userAgent: {
            type: DataTypes.TEXT,
            allowNull: true,
            comment: 'Browser/Client info'
        },

        reason: {
            type: DataTypes.TEXT,
            allowNull: true,
            comment: 'Reason for change (if provided)'
        }
    },
    {
        ...getForceDeleteModelConfig('AuditLogs'),
        indexes: [
            { fields: ['entityType'] },
            { fields: ['entityId'] },
            { fields: ['action'] },
            { fields: ['performedBy'] },
            { fields: ['createdAt'] },
            { fields: ['entityType', 'entityId'] },
            { fields: ['entityType', 'createdAt'] },
        ]
    }
);
