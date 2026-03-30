import { DataTypes, Optional } from "sequelize";
import { BaseAttributes, BaseModel, baseModelAttributes, getBaseModelConfig } from "./baseModel/_base.model";

// =====================================================
// ATTRIBUTES
// =====================================================

export interface WorkScheduleAttributes extends BaseAttributes {
  name: string;
  startTime: string;      // "08:00"
  endTime: string;        // "17:00"
  lunchStart?: string | null;  // "12:00"
  lunchEnd?: string | null;    // "13:00"
  lunchPaid: boolean;
  graceMinutes: number;
  checkoutGraceMinutes: number;
  missingCheckoutReminderEnabled: boolean;
  missingCheckoutReminderTime?: string | null;
  isDefault: boolean;
}

export interface WorkScheduleCreationAttributes extends Optional<
  WorkScheduleAttributes,
  "id" | "isDelete" | "createdAt" | "updatedAt" | "deletedAt"
  | "lunchStart" | "lunchEnd" | "lunchPaid" | "graceMinutes"
  | "checkoutGraceMinutes" | "missingCheckoutReminderEnabled"
  | "missingCheckoutReminderTime" | "isDefault"
> {}

// =====================================================
// MODEL
// =====================================================

export class WorkSchedule extends BaseModel<WorkScheduleAttributes, WorkScheduleCreationAttributes>
  implements WorkScheduleAttributes {
  public name!: string;
  public startTime!: string;
  public endTime!: string;
  public lunchStart?: string | null;
  public lunchEnd?: string | null;
  public lunchPaid!: boolean;
  public graceMinutes!: number;
  public checkoutGraceMinutes!: number;
  public missingCheckoutReminderEnabled!: boolean;
  public missingCheckoutReminderTime?: string | null;
  public isDefault!: boolean;

  get lunchDurationMinutes(): number {
    if (!this.lunchStart || !this.lunchEnd) return 0;
    const [lsH, lsM] = this.lunchStart.split(":").map(Number);
    const [leH, leM] = this.lunchEnd.split(":").map(Number);
    return (leH * 60 + leM) - (lsH * 60 + lsM);
  }
}

// =====================================================
// INIT
// =====================================================

WorkSchedule.init(
  {
    ...baseModelAttributes,

    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: "Default",
    },

    startTime: {
      type: DataTypes.STRING(5),
      allowNull: false,
      defaultValue: "08:00",
      comment: "Work start time (HH:mm)",
      validate: {
        is: { args: /^([01]\d|2[0-3]):[0-5]\d$/, msg: "Giờ bắt đầu không hợp lệ (HH:mm)" }
      }
    },

    endTime: {
      type: DataTypes.STRING(5),
      allowNull: false,
      defaultValue: "17:00",
      comment: "Work end time (HH:mm)",
      validate: {
        is: { args: /^([01]\d|2[0-3]):[0-5]\d$/, msg: "Giờ kết thúc không hợp lệ (HH:mm)" }
      }
    },

    lunchStart: {
      type: DataTypes.STRING(5),
      allowNull: true,
      defaultValue: "12:00",
      comment: "Lunch break start (HH:mm)",
    },

    lunchEnd: {
      type: DataTypes.STRING(5),
      allowNull: true,
      defaultValue: "13:00",
      comment: "Lunch break end (HH:mm)",
    },

    lunchPaid: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: "If true, lunch break is paid (not deducted from total hours)"
    },

    graceMinutes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 15,
      comment: "Grace period in minutes before marking as late"
    },

    checkoutGraceMinutes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "Grace period in minutes before marking as early leave"
    },

    missingCheckoutReminderEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      comment: "Enable daily reminder for employees missing checkout"
    },

    missingCheckoutReminderTime: {
      type: DataTypes.STRING(5),
      allowNull: true,
      defaultValue: "18:00",
      comment: "Reminder time in HH:mm format"
    },

    isDefault: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: "Only one schedule should be default"
    },
  },
  {
    ...getBaseModelConfig("WorkSchedules"),
    indexes: [
      { fields: ["isDefault"] },
    ],
  }
);
