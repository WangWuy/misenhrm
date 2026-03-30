import { Op } from "sequelize";
import { User, UserStatus } from "../models/user.model";
import { UserRole } from "../constants/permissions.constant";
import { AttendanceAccessService } from "./attendance-access.service";

interface EmployeeListOptions {
  page?: number;
  limit?: number;
  search?: string;
  status?: number;
}

export class EmployeeService {

  static async findAll(options: EmployeeListOptions = {}) {
    const { page = 1, limit = 50, search, status } = options;
    const offset = (page - 1) * limit;

    const where: any = { isDelete: false };
    if (status) where.status = status;
    if (search) {
      where[Op.or] = [
        { fullName: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
        { employeeCode: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { rows, count } = await User.findAndCountAll({
      where,
      attributes: { exclude: ["passwordHash", "refreshTokenHash", "password"] },
      order: [["fullName", "ASC"]],
      limit,
      offset,
    });

    return {
      employees: rows,
      pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
    };
  }

  static async findById(id: number) {
    return User.findOne({
      where: { id, isDelete: false },
      attributes: { exclude: ["passwordHash", "refreshTokenHash", "password"] },
    });
  }

  static async create(data: {
    email: string;
    fullName: string;
    password: string;
    phone?: string | null;
    role?: number;
    position?: string | null;
    employeeCode?: string | null;
    fingerprintId?: number | null;
    hireDate?: string | null;
  }) {
    if (data.fingerprintId !== null && data.fingerprintId !== undefined) {
      const existing = await User.findOne({ where: { fingerprintId: data.fingerprintId, isDelete: false } });
      if (existing) {
        throw new Error(`Fingerprint ID ${data.fingerprintId} đã được gán cho ${existing.fullName}`);
      }
    }

    const payload = {
      ...data,
      role: data.role ?? UserRole.EMPLOYEE,
    };

    return User.create(payload as any);
  }

  static async update(id: number, data: Partial<{
    email: string;
    password: string;
    fullName: string;
    phone: string | null;
    role: number;
    status: number;
    position: string | null;
    employeeCode: string | null;
    fingerprintId: number | null;
    hireDate: string | null;
    resignDate: string | null;
  }>) {
    const user = await User.findByPk(id);
    if (!user) throw new Error("Nhân viên không tồn tại");

    if (data.fingerprintId !== undefined && data.fingerprintId !== null) {
      const existing = await User.findOne({ where: { fingerprintId: data.fingerprintId, isDelete: false } });
      if (existing && existing.id !== id) {
        throw new Error(`Fingerprint ID ${data.fingerprintId} đã được gán cho ${existing.fullName}`);
      }
    }

    const payload = {
      ...data,
      hireDate: data.hireDate === undefined ? undefined : (data.hireDate ? new Date(`${data.hireDate}T00:00:00`) : null),
      resignDate: data.resignDate === undefined ? undefined : (data.resignDate ? new Date(`${data.resignDate}T00:00:00`) : null),
    };

    return user.update(payload);
  }

  static async assignFingerprint(id: number, fingerprintId: number) {
    const existing = await User.findOne({ where: { fingerprintId, isDelete: false } });
    if (existing && existing.id !== id) {
      throw new Error(`Fingerprint ID ${fingerprintId} đã được gán cho ${existing.fullName}`);
    }

    const user = await User.findByPk(id);
    if (!user) throw new Error("Nhân viên không tồn tại");
    return user.update({ fingerprintId });
  }

  static async markResigned(id: number) {
    const user = await User.findByPk(id);
    if (!user) throw new Error("Nhân viên không tồn tại");
    return user.update({
      status: UserStatus.SUSPENDED,
      resignDate: new Date() as any,
    });
  }

  static async getAttendanceViewers(id: number) {
    const user = await User.findByPk(id);
    if (!user || user.isDelete) throw new Error("Nhân viên không tồn tại");
    return AttendanceAccessService.getEmployeeViewers(id);
  }

  static async updateAttendanceViewers(id: number, viewerUserIds: number[]) {
    const user = await User.findByPk(id);
    if (!user || user.isDelete) throw new Error("Nhân viên không tồn tại");

    const uniqueViewerIds = [...new Set(viewerUserIds)].filter((viewerUserId) => viewerUserId !== id);
    if (!uniqueViewerIds.length) {
      return AttendanceAccessService.replaceEmployeeViewers(id, []);
    }

    const viewers = await User.findAll({
      where: {
        id: { [Op.in]: uniqueViewerIds },
        isDelete: false,
        status: UserStatus.ACTIVE,
      },
      attributes: ["id"],
    });

    if (viewers.length !== uniqueViewerIds.length) {
      throw new Error("Danh sách người được xem/sửa công không hợp lệ");
    }

    return AttendanceAccessService.replaceEmployeeViewers(id, uniqueViewerIds);
  }
}
