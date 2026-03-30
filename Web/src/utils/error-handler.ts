/**
 * Centralized error handling utilities
 */

// API Error interface
export interface ApiError {
    response?: {
        status: number;
        data?: {
            message?: string;
            error?: string;
            errors?: Record<string, string[]>;
        };
    };
    message?: string;
    code?: string;
}

/**
 * Extract a readable error message from various error types
 */
export const getErrorMessage = (err: unknown, defaultMessage = 'Đã có lỗi xảy ra'): string => {
    if (!err) return defaultMessage;

    if (err instanceof Error) {
        return err.message || defaultMessage;
    }

    if (typeof err === 'object') {
        const apiErr = err as ApiError;

        if (apiErr.response?.data?.message) {
            return apiErr.response.data.message;
        }

        if (apiErr.response?.data?.error) {
            return apiErr.response.data.error;
        }

        if (apiErr.response?.data?.errors) {
            const errors = apiErr.response.data.errors;
            const firstError = Object.values(errors)[0];
            if (firstError && firstError.length > 0) {
                return firstError[0];
            }
        }

        if (apiErr.message) {
            return apiErr.message;
        }
    }

    if (typeof err === 'string') {
        return err;
    }

    return defaultMessage;
};

/** Check if error is an authentication error (401) */
export const isAuthError = (err: unknown): boolean => {
    if (!err || typeof err !== 'object') return false;
    return (err as ApiError).response?.status === 401;
};

/** Check if error is a forbidden error (403) */
export const isForbiddenError = (err: unknown): boolean => {
    if (!err || typeof err !== 'object') return false;
    return (err as ApiError).response?.status === 403;
};

/** Check if error is a not found error (404) */
export const isNotFoundError = (err: unknown): boolean => {
    if (!err || typeof err !== 'object') return false;
    return (err as ApiError).response?.status === 404;
};

/** Check if error is a validation error (400) */
export const isValidationError = (err: unknown): boolean => {
    if (!err || typeof err !== 'object') return false;
    return (err as ApiError).response?.status === 400;
};

/** Check if error is a server error (5xx) */
export const isServerError = (err: unknown): boolean => {
    if (!err || typeof err !== 'object') return false;
    const status = (err as ApiError).response?.status;
    return status !== undefined && status >= 500 && status < 600;
};

/** Log error with consistent format */
export const logError = (context: string, err: unknown): void => {
    console.error(`[${context}]`, {
        message: getErrorMessage(err),
        error: err
    });
};
