import { Request, Response, NextFunction } from "express";
import { AuthService } from "../services/auth.service";

export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  try {
    const header = req.headers.authorization;
    if (!header) {
      throw new Error("Vui lòng đăng nhập để tiếp tục");
    }

    const [scheme, token] = header.split(" ");

    if (token === 'undefined' || token === 'null') {
      throw new Error("Vui lòng đăng nhập để tiếp tục");
    }

    if (scheme !== "Bearer" || !token) {
      throw new Error("Vui lòng đăng nhập để tiếp tục");
    }

    const { userId, role } = AuthService.verifyAccessToken(token);
    (req as any).user = { id: userId, role };

    next();
  } catch (error: any) {
    next(error as Error);
  }
};

export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;

    if (!user) {
      return res.status(401).json({ success: false, error: 'Vui lòng đăng nhập để tiếp tục' });
    }

    // Role 1 = Admin
    if (user.role !== 1) {
      return res.status(403).json({ success: false, error: 'Bạn cần quyền quản trị viên để truy cập' });
    }

    next();
  } catch (error: any) {
    next(error as Error);
  }
};
