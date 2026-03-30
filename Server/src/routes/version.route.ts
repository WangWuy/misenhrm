import { Router } from "express";
import { VersionController } from "../controllers/version.controller";

const router = Router();

// Public routes (no auth — used by frontend UpdateBanner polling)
router.get("/", VersionController.getVersion);
router.get("/changelog", VersionController.getChangelog);

export default router;
