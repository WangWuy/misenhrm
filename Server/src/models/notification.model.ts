import { DataTypes } from "sequelize";
import { BaseModel, baseModelAttributes, getBaseModelConfig } from "./baseModel/_base.model";

export enum NotificationType {
  CHECKOUT_MISSING = "checkout_missing",
  ATTENDANCE_SYNC = "attendance_sync",
  DEVICE_OFFLINE = "device_offline",
  SYSTEM = "system",
}

export class Notification extends BaseModel {
  declare userId: number;
  declare type: string;
  declare title: string;
  declare message: string;
  declare isRead: boolean;
  declare metadata: Record<string, unknown> | null;
}

Notification.init(
  {
    ...baseModelAttributes,
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: NotificationType.SYSTEM,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    isRead: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
  },
  getBaseModelConfig("Notifications")
);
