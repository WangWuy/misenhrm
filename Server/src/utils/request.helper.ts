import { Request } from 'express';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../constants/pagination.constant';

export class RequestHelper {
    static parseQueryPage(req: Request): number {
        const page = parseInt(req.query.page as string);
        return isNaN(page) || page < 1 ? DEFAULT_PAGE : page;
    }

    static parseQueryLimit(req: Request, defaultLimit = DEFAULT_PAGE_SIZE): number {
        const limit = parseInt(req.query.limit as string);
        if (isNaN(limit) || limit < 1) return defaultLimit;
        return Math.min(limit, MAX_PAGE_SIZE);
    }

    static parsePaginationParams(req: Request, defaultLimit = DEFAULT_PAGE_SIZE) {
        return {
            page: this.parseQueryPage(req),
            limit: this.parseQueryLimit(req, defaultLimit)
        };
    }
}
