import { Op, Sequelize } from "sequelize";
import path from "path";
import fs from "fs";
import https from "https";
import http from "http";
import { User, UserStatus } from "../models/user.model";
import { UserRole } from "../constants/permissions.constant";
import { removeVietnameseDiacritics } from "../utils/string.helper";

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
      const normalizedSearch = removeVietnameseDiacritics(search).toLowerCase();
      where[Op.or] = [
        Sequelize.where(
          Sequelize.fn("LOWER",
            Sequelize.fn("TRANSLATE",
              Sequelize.col("fullName"),
              "àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ",
              "aaaaaaaaaaaaaaaaaeeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydAAAAAAAAAAAAAAAAAEEEEEEEEEEEEIIIIIOOOOOOOOOOOOOOOOOUUUUUUUUUUUYYYYYD"
            )
          ),
          { [Op.like]: `%${normalizedSearch}%` }
        ),
        { username: { [Op.iLike]: `%${search}%` } },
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

  static async findAllDeleted(options: { page?: number; limit?: number; search?: string } = {}) {
    const { page = 1, limit = 50, search } = options;
    const offset = (page - 1) * limit;

    const where: any = { isDelete: true };
    if (search) {
      const normalizedSearch = removeVietnameseDiacritics(search).toLowerCase();
      where[Op.or] = [
        Sequelize.where(
          Sequelize.fn("LOWER",
            Sequelize.fn("TRANSLATE",
              Sequelize.col("fullName"),
              "àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ",
              "aaaaaaaaaaaaaaaaaeeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydAAAAAAAAAAAAAAAAAEEEEEEEEEEEEIIIIIOOOOOOOOOOOOOOOOOUUUUUUUUUUUYYYYYD"
            )
          ),
          { [Op.like]: `%${normalizedSearch}%` }
        ),
        { username: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { rows, count } = await User.findAndCountAll({
      where,
      attributes: { exclude: ["passwordHash", "refreshTokenHash", "password"] },
      order: [["deletedAt", "DESC"]],
      limit,
      offset,
    });

    return {
      employees: rows,
      pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
    };
  }

  static async hardDelete(id: number) {
    const user = await User.findOne({ where: { id, isDelete: true } });
    if (!user) throw new Error("Nhân viên không tồn tại trong thùng rác");

    // Delete avatar file if exists
    if (user.avatarUrl && !user.avatarUrl.startsWith("http")) {
      const oldPath = path.join(process.cwd(), user.avatarUrl.replace(/^\//, ""));
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    await user.destroy();
  }

  static async restoreDeleted(id: number) {
    const user = await User.findOne({ where: { id, isDelete: true } });
    if (!user) throw new Error("Nhân viên không tồn tại trong thùng rác");
    await user.update({ isDelete: false });
    return user;
  }

  static async findById(id: number) {
    return User.findOne({
      where: { id, isDelete: false },
      attributes: { exclude: ["passwordHash", "refreshTokenHash", "password"] },
    });
  }

  static async create(data: {
    username: string;
    fullName: string;
    password: string;
    phone?: string | null;
    role?: number;
    faceId?: number | null;
  }) {
    if (data.faceId !== null && data.faceId !== undefined) {
      const existing = await User.findOne({ where: { faceId: data.faceId }, paranoid: false });
      if (existing) {
        throw new Error(`Face ID ${data.faceId} đã được gán cho nhân viên: ${existing.fullName} (cả trong thùng rác)`);
      }
    }

    const payload = {
      ...data,
      role: data.role ?? UserRole.EMPLOYEE,
      // hireDate auto-set by beforeCreate hook in user.model.ts
    };

    return User.create(payload as any);
  }

  static async update(id: number, data: Partial<{
    username: string;
    password: string;
    fullName: string;
    phone: string | null;
    role: number;
    status: number;
    faceId: number | null;
    hireDate: string | null;
    resignDate: string | null;
  }>) {
    const user = await User.findByPk(id);
    if (!user) throw new Error("Nhân viên không tồn tại");

    if (data.faceId !== undefined && data.faceId !== null) {
      const existing = await User.findOne({ where: { faceId: data.faceId }, paranoid: false });
      if (existing && existing.id !== id) {
        throw new Error(`Face ID ${data.faceId} đã được gán cho nhân viên: ${existing.fullName}`);
      }
    }

    const payload = {
      ...data,
      hireDate: data.hireDate === undefined ? undefined : (data.hireDate ? new Date(`${data.hireDate}T00:00:00`) : null),
      resignDate: data.resignDate === undefined ? undefined : (data.resignDate ? new Date(`${data.resignDate}T00:00:00`) : null),
    };

    return user.update(payload);
  }

  static async assignFaceId(id: number, faceId: number) {
    const existing = await User.findOne({ where: { faceId }, paranoid: false });
    if (existing && existing.id !== id) {
      throw new Error(`Face ID ${faceId} đã được gán cho nhân viên: ${existing.fullName}`);
    }

    const user = await User.findByPk(id);
    if (!user) throw new Error("Nhân viên không tồn tại");
    return user.update({ faceId });
  }

  static async markResigned(id: number) {
    const user = await User.findByPk(id);
    if (!user) throw new Error("Nhân viên không tồn tại");
    return user.update({
      status: UserStatus.SUSPENDED,
      resignDate: new Date() as any,
    });
  }

  static async markActive(id: number) {
    const user = await User.findByPk(id);
    if (!user) throw new Error("Nhân viên không tồn tại");
    return user.update({
      status: UserStatus.ACTIVE,
      resignDate: null,
    });
  }

  /**
   * Download a remote image URL and save to uploads/avatars/
   * Returns the local path or null on failure
   */
  private static async downloadAvatar(remoteUrl: string, filename: string): Promise<string | null> {
    try {
      const uploadDir = path.join(process.cwd(), "uploads", "avatars");
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      const localPath = path.join(uploadDir, filename);
      const avatarUrl = `/uploads/avatars/${filename}`;

      await new Promise<void>((resolve, reject) => {
        const file = fs.createWriteStream(localPath);
        const protocol = remoteUrl.startsWith("https") ? https : http;
        protocol.get(remoteUrl, (response) => {
          if (response.statusCode !== 200) {
            reject(new Error(`HTTP ${response.statusCode}`));
            return;
          }
          response.pipe(file);
          file.on("finish", () => { file.close(); resolve(); });
        }).on("error", reject);
      });

      return avatarUrl;
    } catch {
      return null;
    }
  }

  static async syncYunatt() {
    const { YunAttCloudService } = await import("./yunatt-cloud.service");
    const cloudSvc = new YunAttCloudService();
    const staffs = await cloudSvc.getStaffs();

    let createdCount = 0;
    for (const staff of staffs) {
      if (!staff.staffNumber) continue;

      const fId = Number(staff.staffNumber);
      if (isNaN(fId)) continue;

      let user = await User.findOne({ where: { faceId: fId }, paranoid: false });
      if (!user) {
        const username = `NV${staff.staffNumber}`;
        const existingUsername = await User.findOne({ where: { username }, paranoid: false });
        const finalUsername = existingUsername ? `NV${staff.staffNumber}_${Date.now()}` : username;

        console.log(`[syncYunatt] Creating user: faceId=${fId}, staffNumber=${staff.staffNumber}, finalUsername=${finalUsername}`);

        try {
          user = await User.create({
            username: finalUsername,
            fullName: staff.name || finalUsername,
            password: "Misen@123",
            role: UserRole.EMPLOYEE,
            status: UserStatus.ACTIVE,
            faceId: fId,
            // hireDate auto-set by beforeCreate hook
          } as any);
          createdCount++;
        } catch (error: any) {
          console.error(`[syncYunatt] Failed to create user: faceId=${fId}, finalUsername=${finalUsername}`, error);
          throw error;
        }
      } else {
        // If user exists but is soft-deleted (either paranoid deletedAt or isDelete=true), restore them
        if ((user as any).isDeleted?.() || user.isDelete) {
          if ((user as any).isDeleted?.()) {
            await (user as any).restore();
          }
          await user.update({ isDelete: false, status: UserStatus.ACTIVE });
        }
      }

      // Fetch and save avatar from cloud punch photo if user has no avatar
      if (user && !user.avatarUrl) {
        try {
          const recentRecords = await cloudSvc.getPunchRecords(
            new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
            new Date().toISOString().split("T")[0]
          );
          const staffRecords = recentRecords.filter(
            (r) => r.staffNo === staff.staffNumber && (r as any).logimage
          );
          if (staffRecords.length > 0) {
            const latestRecord = staffRecords[staffRecords.length - 1];
            const logimage = (latestRecord as any).logimage as string;
            if (logimage && logimage.startsWith("http")) {
              const filename = `yunatt_${fId}_${Date.now()}.jpg`;
              const savedUrl = await this.downloadAvatar(logimage, filename);
              if (savedUrl) {
                await user.update({ avatarUrl: savedUrl });
              }
            }
          }
        } catch {
          // Avatar fetch is non-critical — ignore errors
        }
      }
    }

    return { totalCloud: staffs.length, created: createdCount };
  }

}
