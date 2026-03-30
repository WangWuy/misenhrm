import { DataTypes, Optional, Model } from "sequelize";
import { getForceDeleteModelConfig } from "./baseModel/_base.model";

// =====================================================
// ATTRIBUTES
// =====================================================

export interface AttendanceLogAttributes {
  id: number;
  fingerprintId: number;
  deviceId: number;
  timestamp: Date;
  type: number;
  deviceSerialNumber?: string | null;
}

export interface AttendanceLogCreationAttributes extends Optional<
  AttendanceLogAttributes,
  "id" | "deviceSerialNumber"
> {}

// =====================================================
// MODEL
// =====================================================

export class AttendanceLog extends Model<AttendanceLogAttributes, AttendanceLogCreationAttributes>
  implements AttendanceLogAttributes {
  public id!: number;
  public fingerprintId!: number;
  public deviceId!: number;
  public timestamp!: Date;
  public type!: number;
  public deviceSerialNumber?: string | null;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

// =====================================================
// INIT
// =====================================================

AttendanceLog.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    fingerprintId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "User ID on the ZKTeco device (not DB user ID)"
    },

    deviceId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "FK to Devices table"
    },

    timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      comment: "Exact scan time from device"
    },

    type: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "ZKTeco attendance type (0=check-in, 1=check-out, etc.)"
    },

    deviceSerialNumber: {
      type: DataTypes.STRING(50),
      allowNull: true,
      comment: "Denormalized for quick reference"
    },
  },
  {
    ...getForceDeleteModelConfig("AttendanceLogs"),
    indexes: [
      { fields: ["fingerprintId", "timestamp"] },
      { fields: ["deviceId"] },
      { fields: ["timestamp"] },
      {
        unique: true,
        fields: ["fingerprintId", "deviceId", "timestamp"],
        name: "unique_scan_record",
      },
    ],
  }
);
