import { DataTypes, Optional } from "sequelize";
import { BaseAttributes, BaseModel, baseModelAttributes, getBaseModelConfig } from "./baseModel/_base.model";

// =====================================================
// ATTRIBUTES
// =====================================================

export interface EmployeeShiftAssignmentAttributes extends BaseAttributes {
  userId: number;
  workScheduleId: number;
  date: string; // DATEONLY: "2026-03-28"
  assignedBy: number;
  overrideStartTime?: string | null;
  overrideEndTime?: string | null;
}

export interface EmployeeShiftAssignmentCreationAttributes extends Optional<
  EmployeeShiftAssignmentAttributes,
  "id" | "isDelete" | "createdAt" | "updatedAt" | "deletedAt"
> {}

// =====================================================
// MODEL
// =====================================================

export class EmployeeShiftAssignment extends BaseModel<
  EmployeeShiftAssignmentAttributes,
  EmployeeShiftAssignmentCreationAttributes
> implements EmployeeShiftAssignmentAttributes {
  public userId!: number;
  public workScheduleId!: number;
  public date!: string;
  public assignedBy!: number;
  public overrideStartTime?: string | null;
  public overrideEndTime?: string | null;
}

// =====================================================
// INIT
// =====================================================

EmployeeShiftAssignment.init(
  {
    ...baseModelAttributes,

    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "FK → Users table (employee)"
    },

    workScheduleId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "FK → WorkSchedules table"
    },

    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      comment: "The specific working date (YYYY-MM-DD)"
    },

    assignedBy: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "FK → Users table (who assigned this shift)"
    },

    overrideStartTime: {
      type: DataTypes.STRING(5),
      allowNull: true,
      comment: "Optional per-day override for start time (HH:mm)"
    },

    overrideEndTime: {
      type: DataTypes.STRING(5),
      allowNull: true,
      comment: "Optional per-day override for end time (HH:mm)"
    },
  },
  {
    ...getBaseModelConfig("EmployeeShiftAssignments"),
    indexes: [
      { unique: true, fields: ["userId", "date"], where: { deletedAt: null }, name: "unique_user_date_shift" },
      { fields: ["userId"] },
      { fields: ["date"] },
      { fields: ["workScheduleId"] },
    ],
  }
);
