import { DataTypes, Optional } from "sequelize";
import { createHash } from "crypto";
import bcrypt from "bcryptjs";
import { BaseAttributes, BaseModel, baseModelAttributes, getBaseModelConfig } from "./baseModel/_base.model";
import { UserRole } from "../constants/permissions.constant";

// =====================================================
// ENUMS
// =====================================================

export { UserRole } from "../constants/permissions.constant";

export enum UserStatus {
  ACTIVE = 1,
  SUSPENDED = -1,
}

// =====================================================
// ATTRIBUTES
// =====================================================

export interface UserAttributes extends BaseAttributes {
  email: string;
  fullName: string;
  phone?: string | null;

  passwordHash: string;
  password?: string; // Virtual field

  role: UserRole;
  status: UserStatus;

  position?: string | null;
  avatarUrl?: string | null;

  // Employee-specific fields
  employeeCode?: string | null;
  fingerprintId?: number | null;
  hireDate?: Date | null;
  resignDate?: Date | null;

  emailVerifiedAt?: Date | null;
  lastLoginAt?: Date | null;
  passwordChangedAt?: Date | null;

  tokenVersion: number;
  refreshTokenHash?: string | null;
}

export interface UserCreationAttributes extends Optional<
  UserAttributes,
  | "id" | "isDelete" | "createdAt" | "updatedAt" | "deletedAt"
  | "phone" | "position" | "avatarUrl"
  | "employeeCode" | "fingerprintId" | "hireDate" | "resignDate"
  | "emailVerifiedAt" | "lastLoginAt" | "passwordChangedAt"
  | "tokenVersion" | "refreshTokenHash"
  | "role" | "status"
> {
  password?: string;
}

// =====================================================
// MODEL
// =====================================================

export class User extends BaseModel<UserAttributes, UserCreationAttributes>
  implements UserAttributes {
  public email!: string;
  public fullName!: string;
  public phone?: string | null;

  public passwordHash!: string;
  public password?: string;

  public role!: UserRole;
  public status!: UserStatus;

  public position?: string | null;
  public avatarUrl?: string | null;

  // Employee-specific
  public employeeCode?: string | null;
  public fingerprintId?: number | null;
  public hireDate?: Date | null;
  public resignDate?: Date | null;

  public emailVerifiedAt?: Date | null;
  public lastLoginAt?: Date | null;
  public passwordChangedAt?: Date | null;

  public tokenVersion!: number;
  public refreshTokenHash?: string | null;

  public async verifyPassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.passwordHash);
  }

  public toSafeJSON(): any {
    const values = { ...this.get() } as any;
    delete values.password;
    delete values.passwordHash;
    delete values.refreshTokenHash;
    return values;
  }

  public static hashToken(rawToken: string): string {
    return createHash("sha256").update(rawToken).digest("hex");
  }
}

// =====================================================
// INIT
// =====================================================

User.init(
  {
    ...baseModelAttributes,

    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        isEmail: { msg: "Email không hợp lệ" }
      }
    },

    fullName: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        len: { args: [1, 255], msg: "Họ tên phải từ 1-255 ký tự" }
      }
    },

    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },

    password: {
      type: DataTypes.VIRTUAL,
      allowNull: true,
      validate: {
        len: { args: [8, 72], msg: "Mật khẩu phải từ 8-72 ký tự" }
      }
    },

    passwordHash: {
      type: DataTypes.STRING(100),
      allowNull: false
    },

    role: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: UserRole.EMPLOYEE,
      validate: {
        isIn: {
          args: [[UserRole.MANAGER, UserRole.EMPLOYEE]],
          msg: "Role không hợp lệ"
        }
      }
    },

    status: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: UserStatus.ACTIVE,
      validate: {
        isIn: {
          args: [[UserStatus.ACTIVE, UserStatus.SUSPENDED]],
          msg: "Status không hợp lệ"
        }
      }
    },

    position: {
      type: DataTypes.STRING(255),
      allowNull: true,
      comment: "Job title"
    },

    avatarUrl: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },

    employeeCode: {
      type: DataTypes.STRING(20),
      allowNull: true,
      comment: "Unique employee code, e.g. NV001"
    },

    fingerprintId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "User ID on ZKTeco device — maps device scans to this user"
    },

    hireDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },

    resignDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      comment: "Set when employee resigns"
    },

    emailVerifiedAt: {
      type: DataTypes.DATE,
      allowNull: true
    },

    lastLoginAt: {
      type: DataTypes.DATE,
      allowNull: true
    },

    passwordChangedAt: {
      type: DataTypes.DATE,
      allowNull: true
    },

    tokenVersion: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },

    refreshTokenHash: {
      type: DataTypes.STRING(64),
      allowNull: true
    }
  },
  {
    ...getBaseModelConfig("Users"),
    indexes: [
      { unique: true, fields: ["email"] },
      { fields: ["role"] },
      { fields: ["status"] },
      { unique: true, fields: ["employeeCode"] },
      { unique: true, fields: ["fingerprintId"] },
    ],
    hooks: {
      async beforeValidate(user) {
        const u = user as any;
        if (u.password && !u.passwordHash) {
          u.passwordHash = "PENDING_HASH";
        }
      },
      async beforeSave(user) {
        const u = user as any;
        const rawPassword = u.password as string | undefined;

        if (rawPassword) {
          const salt = await bcrypt.genSalt(10);
          user.passwordHash = await bcrypt.hash(rawPassword, salt);
          user.passwordChangedAt = new Date();
        }
      }
    }
  }
);
