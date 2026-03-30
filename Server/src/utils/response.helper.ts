import { Response } from "express";

/**
 * Standard API Response Helper
 */
export class OK {
    static Result(res: Response, data?: any, message?: string): Response {
        return res.json({
            success: true,
            message: message || "Thành công",
            data: data ?? null
        });
    }

    static Created(res: Response, data?: any, message?: string): Response {
        return res.status(201).json({
            success: true,
            message: message || "Tạo thành công",
            data: data ?? null
        });
    }

    static Paginated(
        res: Response,
        data: any[],
        pagination: { page: number; limit: number; total: number; totalPages: number }
    ): Response {
        return res.json({
            success: true,
            data,
            pagination
        });
    }
}

/**
 * Error Response Helper
 */
export class Err {
    static Result(res: Response, status: number, message: string, errors?: any): Response {
        return res.status(status).json({
            success: false,
            message,
            errors: errors ?? null
        });
    }

    static BadRequest(res: Response, message: string = "Yêu cầu không hợp lệ", errors?: any): Response {
        return Err.Result(res, 400, message, errors);
    }

    static Unauthorized(res: Response, message: string = "Vui lòng đăng nhập để tiếp tục"): Response {
        return Err.Result(res, 401, message);
    }

    static Forbidden(res: Response, message: string = "Bạn không có quyền truy cập"): Response {
        return Err.Result(res, 403, message);
    }

    static NotFound(res: Response, message: string = "Không tìm thấy tài nguyên"): Response {
        return Err.Result(res, 404, message);
    }

    static Conflict(res: Response, message: string = "Tài nguyên bị trùng lặp", errors?: any): Response {
        return Err.Result(res, 409, message, errors);
    }

    static InternalServerError(res: Response, message: string = "Đã xảy ra lỗi hệ thống"): Response {
        return Err.Result(res, 500, message);
    }
}
