import { DataTypes, Optional } from "sequelize";
import { BaseAttributes, BaseModel, baseModelAttributes, getBaseModelConfig } from "./baseModel/_base.model";

// =====================================================
// ENUMS
// =====================================================

export enum DeviceStatus {
  ONLINE = 1,
  OFFLINE = 0,
  ERROR = -1,
}

// =====================================================
// ATTRIBUTES
// =====================================================

export interface DeviceAttributes extends BaseAttributes {
  name: string;
  serialNumber: string;
  ipAddress: string;
  port: number;
  status: DeviceStatus;
  model?: string | null;
  location?: string | null;
  lastSyncAt?: Date | null;
  lastOnlineAt?: Date | null;
}

export interface DeviceCreationAttributes extends Optional<
  DeviceAttributes,
  "id" | "isDelete" | "createdAt" | "updatedAt" | "deletedAt"
  | "status" | "model" | "location" | "lastSyncAt" | "lastOnlineAt"
> {}

// =====================================================
// MODEL
// =====================================================

export class Device extends BaseModel<DeviceAttributes, DeviceCreationAttributes>
  implements DeviceAttributes {
  public name!: string;
  public serialNumber!: string;
  public ipAddress!: string;
  public port!: number;
  public status!: DeviceStatus;
  public model?: string | null;
  public location?: string | null;
  public lastSyncAt?: Date | null;
  public lastOnlineAt?: Date | null;
}

// =====================================================
// INIT
// =====================================================

Device.init(
  {
    ...baseModelAttributes,

    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        len: { args: [1, 100], msg: "Tên thiết bị phải từ 1-100 ký tự" }
      }
    },

    serialNumber: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },

    ipAddress: {
      type: DataTypes.STRING(45),
      allowNull: false,
      defaultValue: "0.0.0.0",
      comment: "IP address — use 0.0.0.0 for cloud-only devices"
    },

    port: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 4370,
      validate: {
        min: { args: [1], msg: "Port phải lớn hơn 0" },
        max: { args: [65535], msg: "Port phải nhỏ hơn 65536" },
      }
    },

    status: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: DeviceStatus.OFFLINE,
    },

    model: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: "Device model name, e.g. SUNBEAM PARADISE 8"
    },

    location: {
      type: DataTypes.STRING(255),
      allowNull: true,
      comment: "Physical location of the device"
    },

    lastSyncAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "Last successful attendance sync"
    },

    lastOnlineAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "Last time device responded to ping"
    },
  },
  {
    ...getBaseModelConfig("Devices"),
    indexes: [
      { unique: true, fields: ["serialNumber"] },
      { fields: ["ipAddress"] },
      { fields: ["status"] },
    ],
  }
);
