import { DataTypes, Optional } from "sequelize";
import { BaseAttributes, BaseModel, baseModelAttributes, getBaseModelConfig } from "./baseModel/_base.model";

export type EmployeeShiftAssignmentType = "work" | "off";

// =====================================================
// ATTRIBUTES
// =====================================================

export interface EmployeeShiftAssignmentAttributes extends BaseAttributes {
  userId: number;
  workScheduleId: number | null;
  date: string; // DATEONLY: "2026-03-28"
  assignedBy: number;
  assignmentType: EmployeeShiftAssignmentType;
  overrideStartTime?: string | null;
  overrideEndTime?: string | null;
  overrideLunchStart?: string | null;
  overrideLunchEnd?: string | null;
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
  public workScheduleId!: number | null;
  public date!: string;
  public assignedBy!: number;
  public assignmentType!: EmployeeShiftAssignmentType;
  public overrideStartTime?: string | null;
  public overrideEndTime?: string | null;
  public overrideLunchStart?: string | null;
  public overrideLunchEnd?: string | null;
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
      allowNull: true,
      comment: "FK → WorkSchedules table (nullable when assignmentType = off)"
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

    assignmentType: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "work",
      comment: "Whether the day uses a work schedule or is marked as an off day",
      validate: {
        isIn: {
          args: [["work", "off"]],
          msg: "assignmentType phải là work hoặc off",
        },
      },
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

    overrideLunchStart: {
      type: DataTypes.STRING(5),
      allowNull: true,
      comment: "Optional per-day override for lunch start time (HH:mm)"
    },

    overrideLunchEnd: {
      type: DataTypes.STRING(5),
      allowNull: true,
      comment: "Optional per-day override for lunch end time (HH:mm)"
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
