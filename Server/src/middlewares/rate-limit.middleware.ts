import rateLimit from 'express-rate-limit';
import logger from '../utils/logger';

/** General API: 10000 req / 15 min */
export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10000,
    message: { success: false, message: 'Too many requests, please try again later' },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        logger.warn('Rate limit exceeded', { ip: req.ip, path: req.path, method: req.method });
        res.status(429).json({ success: false, message: 'Too many requests, please try again later' });
    }
});

/** Auth routes: 5 req / 15 min (brute force protection) */
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { success: false, message: 'Too many login attempts, please try again later' },
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        logger.warn('Auth rate limit exceeded', { ip: req.ip, path: req.path });
        res.status(429).json({ success: false, message: 'Too many login attempts, please try again in 15 minutes' });
    }
});

/** Write operations: 30 req / 15 min */
export const writeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { success: false, message: 'Too many write operations, please slow down' },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => ['GET', 'HEAD', 'OPTIONS'].includes(req.method),
    handler: (req, res) => {
        logger.warn('Write rate limit exceeded', { ip: req.ip, path: req.path, method: req.method });
        res.status(429).json({ success: false, message: 'Too many write operations, please try again later' });
    }
});
