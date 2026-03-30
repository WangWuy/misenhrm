import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();

    res.on('finish', () => {
        const duration = Date.now() - start;
        const user = (req as any).user;

        logger.info('HTTP Request', {
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
            userId: user?.id,
            userRole: user?.role,
            ip: req.ip || req.socket.remoteAddress
        });
    });

    next();
};

export const errorLogger = (err: Error, req: Request, _res: Response, next: NextFunction) => {
    logger.error('Request Error', {
        error: err.message,
        stack: err.stack,
        method: req.method,
        path: req.path,
        userId: (req as any).user?.id
    });

    next(err);
};
