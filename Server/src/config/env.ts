import * as dotenv from "dotenv";
import * as path from "path";
import * as fs from "fs";
import * as os from "os";

// Load .env.local first (local dev overrides), then .env as fallback
const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
    dotenv.config({ path: envLocalPath });
} else {
    dotenv.config();
}

// Auto-detect LAN IP for development (mobile testing)
if (process.env.NODE_ENV !== "production") {
    const currentUrl = process.env.SERVERFILE_URL || "";
    if (currentUrl.includes("localhost") || currentUrl.includes("127.0.0.1")) {
        const lanIp = getLanIp();
        if (lanIp) {
            process.env.SERVERFILE_URL = currentUrl
                .replace("localhost", lanIp)
                .replace("127.0.0.1", lanIp);
        }
    }
}

function getLanIp(): string | null {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name] || []) {
            if (iface.family === "IPv4" && !iface.internal) {
                return iface.address;
            }
        }
    }
    return null;
}

// =====================================================
// Typed Environment Config
// =====================================================

export const env = {
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: parseInt(process.env.PORT || '3000', 10),

    // Database
    DB_HOST: process.env.DB_HOST || 'localhost',
    DB_PORT: parseInt(process.env.DB_PORT || '5432', 10),
    DB_NAME: process.env.DB_NAME || 'misenhr',
    DB_USER: process.env.DB_USER || 'misenhr_user',
    DB_PASSWORD: process.env.DB_PASSWORD || '',

    // Redis
    REDIS_HOST: process.env.REDIS_HOST || 'localhost',
    REDIS_PORT: parseInt(process.env.REDIS_PORT || '6379', 10),
    REDIS_PASSWORD: process.env.REDIS_PASSWORD || '',

    // JWT
    JWT_SECRET: process.env.JWT_SECRET || 'dev-secret',
    JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'dev-secret',
    JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
    JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

    // CORS
    CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5300',

    // File Upload
    MAX_FILE_SIZE: parseInt(process.env.MAX_FILE_SIZE || '10485760', 10),
    UPLOAD_DIR: process.env.UPLOAD_DIR || './uploads',

    // Helpers
    get isDev() { return this.NODE_ENV === 'development'; },
    get isProd() { return this.NODE_ENV === 'production'; },
} as const;
