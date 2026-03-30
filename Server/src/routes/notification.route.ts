import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { NotificationService } from "../services/notification.service";
import { OK } from "../utils/response.helper";

const router = Router();

/** GET /api/notifications — list my notifications */
router.get("/", requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const data = await NotificationService.getForUser(userId, limit, offset);
    OK.Result(res, data);
  } catch (error) {
    next(error);
  }
});

/** GET /api/notifications/unread-count */
router.get("/unread-count", requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const count = await NotificationService.getUnreadCount(userId);
    OK.Result(res, { count });
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/notifications/:id/read */
router.patch("/:id/read", requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    await NotificationService.markAsRead(Number(req.params.id), userId);
    OK.Result(res, null, "Đã đánh dấu đã đọc");
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/notifications/read-all */
router.patch("/read-all", requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const updated = await NotificationService.markAllAsRead(userId);
    OK.Result(res, { updated }, `Đã đọc ${updated} thông báo`);
  } catch (error) {
    next(error);
  }
});

export default router;
