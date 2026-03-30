import { Op } from "sequelize";
import { AttendanceAccess } from "../models/attendance-access.model";
import { User, UserStatus } from "../models/user.model";
import { UserRole } from "../constants/permissions.constant";

type AttendanceAccessType = "self" | "assigned" | "all";

export interface AttendanceAccessResult {
  canView: boolean;
  canEdit: boolean;
  accessType: AttendanceAccessType | null;
}

export class AttendanceAccessService {
  static async getAccessForUser(viewerUserId: number, employeeUserId: number): Promise<AttendanceAccessResult> {
    if (viewerUserId === employeeUserId) {
      return { canView: true, canEdit: false, accessType: "self" };
    }

    const viewer = await User.findOne({
      where: { id: viewerUserId, isDelete: false },
      attributes: ["id", "role"],
    });

    if (!viewer) {
      return { canView: false, canEdit: false, accessType: null };
    }

    if (viewer.role === UserRole.MANAGER) {
      return { canView: true, canEdit: true, accessType: "all" };
    }

    const relation = await AttendanceAccess.findOne({
      where: { viewerUserId, employeeUserId, isDelete: false },
      attributes: ["id"],
    });

    if (!relation) {
      return { canView: false, canEdit: false, accessType: null };
    }

    return { canView: true, canEdit: true, accessType: "assigned" };
  }

  static async getAccessibleEmployees(viewerUserId: number) {
    const selfUser = await User.findOne({
      where: { id: viewerUserId, isDelete: false },
      attributes: ["id", "fullName", "employeeCode"],
    });

    const self = selfUser
      ? [{
          id: selfUser.id,
          fullName: selfUser.fullName,
          employeeCode: selfUser.employeeCode || null,
          accessType: "self" as const,
          canEdit: false,
        }]
      : [];

    const relations = await AttendanceAccess.findAll({
      where: { viewerUserId, isDelete: false },
      attributes: ["employeeUserId"],
    });

    const employeeIds = relations.map((relation) => relation.employeeUserId);
    if (!employeeIds.length) {
      return self;
    }

    const assignedEmployees = await User.findAll({
      where: {
        id: { [Op.in]: employeeIds },
        isDelete: false,
        status: UserStatus.ACTIVE,
      },
      attributes: ["id", "fullName", "employeeCode"],
      order: [["fullName", "ASC"]],
    });

    return [
      ...self,
      ...assignedEmployees
        .filter((employee) => employee.id !== viewerUserId)
        .map((employee) => ({
          id: employee.id,
          fullName: employee.fullName,
          employeeCode: employee.employeeCode || null,
          accessType: "assigned" as const,
          canEdit: true,
        })),
    ];
  }

  static async getViewerIdsForEmployee(employeeUserId: number): Promise<number[]> {
    const relations = await AttendanceAccess.findAll({
      where: { employeeUserId, isDelete: false },
      attributes: ["viewerUserId"],
      order: [["viewerUserId", "ASC"]],
    });
    return relations.map((relation) => relation.viewerUserId);
  }

  static async getNotificationRecipientIds(employeeUserId: number): Promise<number[]> {
    const viewerIds = await this.getViewerIdsForEmployee(employeeUserId);
    if (viewerIds.length > 0) {
      return [...new Set(viewerIds)];
    }

    const fallbackRecipients = await User.findAll({
      where: {
        role: UserRole.MANAGER,
        status: UserStatus.ACTIVE,
        isDelete: false,
      },
      attributes: ["id"],
    });

    return fallbackRecipients.map((recipient) => recipient.id);
  }

  static async getEmployeeViewers(employeeUserId: number) {
    const relations = await AttendanceAccess.findAll({
      where: { employeeUserId, isDelete: false },
      attributes: ["viewerUserId"],
      order: [["viewerUserId", "ASC"]],
    });

    const viewerIds = relations.map((relation) => relation.viewerUserId);
    if (!viewerIds.length) {
      return [];
    }

    return User.findAll({
      where: {
        id: { [Op.in]: viewerIds },
        isDelete: false,
      },
      attributes: ["id", "fullName", "email", "employeeCode", "role", "status"],
      order: [["fullName", "ASC"]],
    });
  }

  static async replaceEmployeeViewers(employeeUserId: number, viewerUserIds: number[]) {
    const uniqueViewerIds = [...new Set(viewerUserIds)]
      .filter((viewerId) => viewerId !== employeeUserId);

    const existingRelations = await AttendanceAccess.findAll({
      where: { employeeUserId },
      paranoid: false,
    });

    const activeRelations = existingRelations.filter((relation) => !relation.deletedAt);
    const existingViewerIds = new Set(activeRelations.map((relation) => relation.viewerUserId));
    const nextViewerIds = new Set(uniqueViewerIds);

    const toDelete = activeRelations.filter((relation) => !nextViewerIds.has(relation.viewerUserId));
    if (toDelete.length > 0) {
      await AttendanceAccess.destroy({
        where: { id: { [Op.in]: toDelete.map((relation) => relation.id) } },
      });
    }

    const deletedByViewer = new Map(
      existingRelations
        .filter((relation) => !!relation.deletedAt)
        .map((relation) => [relation.viewerUserId, relation])
    );

    const toCreate: number[] = [];
    for (const viewerUserId of uniqueViewerIds) {
      if (existingViewerIds.has(viewerUserId)) continue;
      const deletedRelation = deletedByViewer.get(viewerUserId);
      if (deletedRelation) {
        await deletedRelation.restore();
        await deletedRelation.update({ isDelete: false });
      } else {
        toCreate.push(viewerUserId);
      }
    }

    if (toCreate.length > 0) {
      await AttendanceAccess.bulkCreate(
        toCreate.map((viewerUserId) => ({ viewerUserId, employeeUserId })),
        { ignoreDuplicates: true }
      );
    }

    return this.getEmployeeViewers(employeeUserId);
  }
}
