import { Request, Response, NextFunction } from "express";
import { ValidationError as SequelizeValidationError } from "sequelize";
import { AppError, ValidationError } from "../errors";
import logger from "../utils/logger";

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  logger.error("Error occurred", {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    userId: (req as any).user?.id
  });

  // Custom AppError
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err instanceof ValidationError ? err.errors : undefined
    });
  }

  // Sequelize validation errors
  if (err instanceof SequelizeValidationError) {
    return res.status(400).json({
      success: false,
      message: "Dữ liệu không hợp lệ",
      errors: err.errors.map(e => ({
        field: e.path,
        message: e.message
      }))
    });
  }

  // JWT errors
  if (
    err.message === "jwt malformed" ||
    err.message === "jwt expired" ||
    err.message === "invalid signature" ||
    err.message === "invalid token"
  ) {
    return res.status(401).json({
      success: false,
      message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn"
    });
  }

  // Business logic errors (throw new Error("..."))
  if (err instanceof Error && err.message && !(err as any).statusCode) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }

  // Unexpected errors
  res.status(500).json({
    success: false,
    message: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau"
  });
};
