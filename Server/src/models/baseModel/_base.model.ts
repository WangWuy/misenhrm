import { Model, DataTypes, Optional } from "sequelize";
import sequelize from "../../config/database";

// Base attributes all models have
export interface BaseAttributes {
  id: number;
  isDelete: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export interface BaseCreationAttributes extends Optional<BaseAttributes, "id" | "isDelete" | "createdAt" | "updatedAt" | "deletedAt"> { }

// Base Model class
export class BaseModel<
  TModelAttributes extends object = any,
  TCreationAttributes extends object = TModelAttributes
> extends Model<TModelAttributes, TCreationAttributes> {

  public id!: number;
  public isDelete!: boolean;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
  public readonly deletedAt?: Date;

  public toJSON(): any {
    const values = { ...this.get() };
    return values;
  }

  public isDeleted(): boolean {
    return this.deletedAt !== null && this.deletedAt !== undefined;
  }
}

/**
 * Force delete config — for junction tables, tokens, ephemeral data
 * Records are permanently deleted, no deletedAt tracking
 */
export const getForceDeleteModelConfig = (tableName: string) => ({
  sequelize,
  tableName,
  freezeTableName: true,
  timestamps: true,
  paranoid: false,
  underscored: false,
});

/**
 * Soft delete config — for business/core data
 * Records get deletedAt timestamp, can be restored
 */
export const getBaseModelConfig = (tableName: string) => ({
  sequelize,
  tableName,
  freezeTableName: true,
  timestamps: true,
  paranoid: true,
  underscored: false,
});

// Base attributes for Sequelize init
export const baseModelAttributes = {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
    comment: "Primary key"
  },
  isDelete: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  createdAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    comment: "Creation timestamp"
  },
  updatedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    comment: "Last update timestamp"
  },
  deletedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: "Soft delete timestamp"
  }
};
