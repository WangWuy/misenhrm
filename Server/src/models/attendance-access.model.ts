import { DataTypes, Optional } from "sequelize";
import {
  BaseAttributes,
  BaseModel,
  baseModelAttributes,
  getBaseModelConfig,
} from "./baseModel/_base.model";

export interface AttendanceAccessAttributes extends BaseAttributes {
  viewerUserId: number;
  employeeUserId: number;
}

export interface AttendanceAccessCreationAttributes extends Optional<
  AttendanceAccessAttributes,
  "id" | "isDelete" | "createdAt" | "updatedAt" | "deletedAt"
> {}

export class AttendanceAccess
  extends BaseModel<AttendanceAccessAttributes, AttendanceAccessCreationAttributes>
  implements AttendanceAccessAttributes
{
  public viewerUserId!: number;
  public employeeUserId!: number;
}

AttendanceAccess.init(
  {
    ...baseModelAttributes,
    viewerUserId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "User who can view and correct attendance",
    },
    employeeUserId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "Employee whose attendance is delegated",
    },
  },
  {
    ...getBaseModelConfig("AttendanceAccesses"),
    indexes: [
      {
        unique: true,
        fields: ["viewerUserId", "employeeUserId"],
        name: "unique_attendance_access_pair",
      },
      { fields: ["viewerUserId"] },
      { fields: ["employeeUserId"] },
    ],
  }
);
