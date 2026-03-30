import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../errors';

export const validateBody = (schema: z.ZodSchema) => {
    return (req: Request, _res: Response, next: NextFunction) => {
        try {
            const validated = schema.parse(req.body);
            req.body = validated;
            next();
        } catch (error) {
            if (error instanceof z.ZodError) {
                const errors = error.issues.map(err => ({
                    field: err.path.join('.'),
                    message: err.message
                }));
                next(new ValidationError('Validation failed', errors));
            } else {
                next(error);
            }
        }
    };
};

export const validateQuery = (schema: z.ZodSchema) => {
    return (req: Request, _res: Response, next: NextFunction) => {
        try {
            const validated = schema.parse(req.query);
            req.query = validated as any;
            next();
        } catch (error) {
            if (error instanceof z.ZodError) {
                const errors = error.issues.map(err => ({
                    field: err.path.join('.'),
                    message: err.message
                }));
                next(new ValidationError('Query validation failed', errors));
            } else {
                next(error);
            }
        }
    };
};

export const validateParams = (schema: z.ZodSchema) => {
    return (req: Request, _res: Response, next: NextFunction) => {
        try {
            const validated = schema.parse(req.params);
            req.params = validated as any;
            next();
        } catch (error) {
            if (error instanceof z.ZodError) {
                const errors = error.issues.map(err => ({
                    field: err.path.join('.'),
                    message: err.message
                }));
                next(new ValidationError('Parameter validation failed', errors));
            } else {
                next(error);
            }
        }
    };
};
