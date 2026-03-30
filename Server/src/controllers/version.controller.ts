import { Request, Response, NextFunction } from "express";
import { OK } from "../utils/response.helper";

/**
 * Version Controller
 * Simplified from OvalXanh (no Changelog model yet).
 * Returns hardcoded version from package.json.
 * Can be expanded later with Changelog model/DB.
 */

// Read version from package.json at startup
const APP_VERSION = process.env.APP_VERSION || "1.0.0";

export const VersionController = {
    /**
     * GET /api/version
     * Public endpoint — returns current application version
     */
    async getVersion(_req: Request, res: Response, next: NextFunction) {
        try {
            return OK.Result(res, {
                version: APP_VERSION,
                changelog: null,
            });
        } catch (error) {
            next(error);
        }
    },

    /**
     * GET /api/version/changelog
     * Public endpoint — returns changelog (empty until Changelog model is built)
     */
    async getChangelog(_req: Request, res: Response, next: NextFunction) {
        try {
            return OK.Result(res, {
                currentVersion: APP_VERSION,
                entries: [],
            });
        } catch (error) {
            next(error);
        }
    },
};
