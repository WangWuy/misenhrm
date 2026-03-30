import { Request } from 'express';

export interface RequestAuditInfo {
    ipAddress: string | null;
    userAgent: string | null;
}

export function extractAuditInfo(req: Request): RequestAuditInfo {
    let ipAddress: string | null = null;

    const xForwardedFor = req.headers['x-forwarded-for'];
    if (xForwardedFor) {
        ipAddress = Array.isArray(xForwardedFor)
            ? xForwardedFor[0].split(',')[0].trim()
            : xForwardedFor.split(',')[0].trim();
    } else if (req.headers['x-real-ip']) {
        ipAddress = req.headers['x-real-ip'] as string;
    } else if (req.socket?.remoteAddress) {
        ipAddress = req.socket.remoteAddress;
        if (ipAddress?.startsWith('::ffff:')) {
            ipAddress = ipAddress.substring(7);
        }
    }

    const userAgent = req.headers['user-agent'] || null;

    return {
        ipAddress,
        userAgent: userAgent ? userAgent.substring(0, 500) : null
    };
}

declare global {
    namespace Express {
        interface Request {
            auditInfo?: RequestAuditInfo;
        }
    }
}
