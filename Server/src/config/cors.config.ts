import { CorsOptions } from "cors";
import logger from "../utils/logger";

export const getCorsOptions = (): CorsOptions => {
  const nodeEnv = (process.env.NODE_ENV || "development").toLowerCase();
  const isDevelopment = nodeEnv === "development";
  const isProduction = nodeEnv === "production";

  if (isDevelopment) {
    logger.info('CORS: Development mode - allowing all origins');
    return {
      origin: true,
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
      exposedHeaders: ["Content-Range", "X-Content-Range"],
      maxAge: 600
    };
  }

  if (isProduction) {
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",").map(o => o.trim()).filter(Boolean) || [];
    logger.info('CORS: Production mode', { allowedOrigins });

    const isOriginAllowed = (origin: string): boolean => {
      if (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:")) return true;
      if (origin.endsWith(".netlify.app") || origin.endsWith(".onrender.com") || origin.endsWith(".vercel.app")) return true;
      if (allowedOrigins.includes(origin)) return true;
      for (const allowed of allowedOrigins) {
        if (allowed.startsWith("*.") && origin.endsWith(allowed.slice(1))) return true;
      }
      return false;
    };

    return {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          logger.warn('CORS blocked origin', { origin });
          callback(new Error(`Origin ${origin} is not allowed by CORS policy`));
        }
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
      exposedHeaders: ["Content-Range", "X-Content-Range"],
      maxAge: 86400,
      preflightContinue: false,
      optionsSuccessStatus: 204
    };
  }

  // Default: staging
  return {
    origin: process.env.CORS_ORIGIN || "http://localhost:5300",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]
  };
};
