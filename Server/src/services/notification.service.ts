import { Op } from "sequelize";
import { Notification, NotificationType } from "../models/notification.model";
import { User, UserStatus } from "../models/user.model";
import { UserRole } from "../constants/permissions.constant";

function formatTimeOnly(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export const NotificationService = {
  async getForUser(userId: number, limit = 20, offset = 0) {
    const { rows, count } = await Notification.findAndCountAll({
      where: { userId, isDelete: false },
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });
    return { notifications: rows, total: count };
  },

  async getUnreadCount(userId: number): Promise<number> {
    return Notification.count({
      where: { userId, isRead: false, isDelete: false },
    });
  },

  async markAsRead(notificationId: number, userId: number): Promise<boolean> {
    const [updated] = await Notification.update(
      { isRead: true },
      { where: { id: notificationId, userId } }
    );
    return updated > 0;
  },

  async markAllAsRead(userId: number): Promise<number> {
    const [updated] = await Notification.update(
      { isRead: true },
      { where: { userId, isRead: false } }
    );
    return updated;
  },

  async create(data: {
    userId: number;
    type: NotificationType;
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
  }) {
    return Notification.create(data);
  },

  async notifyCheckoutMissing(employees: {
    userId: number;
    fullName: string;
    checkIn: Date | string;
    date: string;
  }[]) {
    const recipientUserIds = new Set<number>();
    const notificationsToCreate: Array<{
      userId: number;
      type: NotificationType;
      title: string;
      message: string;
      metadata: Record<string, unknown>;
    }> = [];

    const notificationDate = employees[0]?.date || new Date().toISOString().split("T")[0];
    const startOfDay = new Date(`${notificationDate}T00:00:00`);
    const endOfDay = new Date(`${notificationDate}T23:59:59`);
    const managers = await User.findAll({
      where: {
        role: UserRole.MANAGER,
        status: UserStatus.ACTIVE,
        isDelete: false,
      },
      attributes: ["id"],
    });
    const managerIds = managers.map((manager) => manager.id);

    for (const employee of employees) {
      const checkInTime = formatTimeOnly(employee.checkIn);
      if (!managerIds.length) {
        continue;
      }

      const existing = await Notification.findAll({
        where: {
          userId: { [Op.in]: managerIds },
          type: NotificationType.CHECKOUT_MISSING,
          createdAt: { [Op.between]: [startOfDay, endOfDay] },
          isDelete: false,
        },
        attributes: ["id", "userId", "metadata"],
      });

      const alreadyNotified = new Set(
        existing
          .filter((notification) => {
            const metadata = notification.metadata as Record<string, unknown> | null;
            return metadata?.userId === employee.userId && metadata?.date === employee.date;
          })
          .map((notification) => notification.userId)
      );

      for (const targetUserId of managerIds) {
        recipientUserIds.add(targetUserId);
        if (alreadyNotified.has(targetUserId)) {
          continue;
        }

        notificationsToCreate.push({
          userId: targetUserId,
          type: NotificationType.CHECKOUT_MISSING,
          title: `Thiếu checkout: ${employee.fullName}`,
          message: `Check-in ${checkInTime} ngày ${employee.date.split("-").reverse().join("/")}. Cần bổ sung giờ ra.`,
          metadata: {
            userId: employee.userId,
            employeeName: employee.fullName,
            date: employee.date,
            checkInTime,
          },
        });
      }
    }

    if (notificationsToCreate.length > 0) {
      await Notification.bulkCreate(notificationsToCreate);
    }

    return {
      recipientUserIds: [...recipientUserIds],
      createdCount: notificationsToCreate.length,
    };
  },
};
