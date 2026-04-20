import "./config/env";

import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import app from "./app";
import sequelize, { connectDatabase } from "./config/database";
import logger from "./utils/logger";
import "./models";
import { startSyncAttendanceJob, setSocketInstance } from "./jobs";
import { AuthService } from "./services/auth.service";

const PORT = process.env.PORT || 3000;

// Retry wrapper for database connection (Docker containers may start before DB is ready)
const retryConnect = async (maxRetries = 10, delayMs = 3000): Promise<void> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await connectDatabase();
      return;
    } catch (error) {
      if (attempt === maxRetries) throw error;
      console.log(`[Database] Connection attempt ${attempt}/${maxRetries} failed, retrying in ${delayMs / 1000}s...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
};

const startServer = async () => {
  try {
    // 1. Connect to database (with retry for Docker startup ordering)
    await retryConnect();

    // 2. Sync schema (alter in dev — creates/updates tables without dropping)
    await sequelize.sync({ alter: process.env.NODE_ENV !== "production" });
    console.log("[Database] Schema synced");


    // 3b. Seed default admin user if none exists
    const { User } = require("./models/user.model");
    const adminCount = await User.count({ where: { role: 1 } });
    if (adminCount === 0) {
      await User.create({
        username: "admin",
        fullName: "Admin",
        password: "Admin@123",
        role: 1,
        status: 1,
      });
      console.log("[Database] Default admin seeded (admin / Admin@123)");
    }

    // 4. Create HTTP server
    const httpServer = createServer(app);

    // 5. Initialize Socket.IO
    const io = new SocketServer(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"],
      },
    });

    io.use((socket, next) => {
      const authToken = typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : null;
      const authHeader = typeof socket.handshake.headers.authorization === "string"
        ? socket.handshake.headers.authorization
        : null;
      const headerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
      const token = authToken || headerToken;

      if (!token) {
        return next(new Error("Unauthorized"));
      }

      try {
        const user = AuthService.verifyAccessToken(token);
        socket.data.user = user;
        next();
      } catch {
        next(new Error("Unauthorized"));
      }
    });

    io.on("connection", (socket) => {
      const user = socket.data.user as { userId: number; role: number };
      socket.join(`user:${user.userId}`);
      socket.join(`role:${user.role}`);
      logger.info(`Socket connected: ${socket.id}`, { userId: user.userId, role: user.role });
      socket.on("disconnect", () => {
        logger.info(`Socket disconnected: ${socket.id}`);
      });
    });

    // 6. Start cron jobs
    setSocketInstance(io);
    startSyncAttendanceJob();

    // 7. Start server
    httpServer.listen(PORT as number, "0.0.0.0", () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || "development"}`);

      console.log("\n" + "=".repeat(50));
      console.log("✅ Database connected successfully");
      console.log(`🚀 MisenHR API running on port ${PORT}`);
      console.log(`📝 Environment: ${process.env.NODE_ENV || "development"}`);
      console.log(`🌐 API: http://localhost:${PORT}/api`);
      console.log(`❤️  Health: http://localhost:${PORT}/api/health`);
      console.log(`🔌 Socket.IO: ws://localhost:${PORT}`);
      console.log(`⏰ Cron jobs: attendance sync (5min), checkout reminder (per-employee endTime + 15min grace)`);
      console.log("=".repeat(50) + "\n");
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
