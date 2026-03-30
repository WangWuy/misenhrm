/**
 * Base Application Error Class
 * All custom errors should extend this class
 */
export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;

    constructor(
        statusCode: number,
        message: string,
        isOperational: boolean = true
    ) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        Error.captureStackTrace(this, this.constructor);
        Object.setPrototypeOf(this, AppError.prototype);
    }
}

/** 400 Bad Request */
export class BadRequestError extends AppError {
    public readonly errors?: any;
    constructor(message: string = 'Bad Request', errors?: any) {
        super(400, message);
        this.errors = errors;
        Object.setPrototypeOf(this, BadRequestError.prototype);
    }
}

/** 401 Unauthorized */
export class UnauthorizedError extends AppError {
    constructor(message: string = 'Unauthorized') {
        super(401, message);
        Object.setPrototypeOf(this, UnauthorizedError.prototype);
    }
}

/** 403 Forbidden */
export class ForbiddenError extends AppError {
    constructor(message: string = 'Forbidden') {
        super(403, message);
        Object.setPrototypeOf(this, ForbiddenError.prototype);
    }
}

/** 404 Not Found */
export class NotFoundError extends AppError {
    constructor(message: string = 'Resource not found') {
        super(404, message);
        Object.setPrototypeOf(this, NotFoundError.prototype);
    }
}

/** 409 Conflict */
export class ConflictError extends AppError {
    constructor(message: string = 'Resource already exists') {
        super(409, message);
        Object.setPrototypeOf(this, ConflictError.prototype);
    }
}

/** 422 Unprocessable Entity */
export class ValidationError extends AppError {
    public readonly errors?: any;
    constructor(message: string = 'Validation failed', errors?: any) {
        super(422, message);
        this.errors = errors;
        Object.setPrototypeOf(this, ValidationError.prototype);
    }
}

/** 500 Internal Server Error */
export class InternalServerError extends AppError {
    constructor(message: string = 'Internal Server Error') {
        super(500, message, false);
        Object.setPrototypeOf(this, InternalServerError.prototype);
    }
}
