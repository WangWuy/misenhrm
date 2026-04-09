import express from "express";
import cors from "cors";
import path from "path";
import { getCorsOptions } from "./config/cors.config";
import { configureSecurityHeaders } from "./config/security.config";
import { apiLimiter } from "./middlewares/rate-limit.middleware";
import { requestLogger } from "./middlewares/logging.middleware";
import { errorHandler } from "./middlewares/error-handler.middleware";

// Routes
import AuthRoutes from "./routes/auth.route";
import VersionRoutes from "./routes/version.route";
import EmployeeRoutes from "./routes/employee.route";
import AttendanceRoutes from "./routes/attendance.route";
import DeviceRoutes from "./routes/device.route";
import WorkScheduleRoutes from "./routes/work-schedule.route";
import ExportRoutes from "./routes/export.route";
import NotificationRoutes from "./routes/notification.route";
import EmployeeShiftRoutes from "./routes/employee-shift.route";

const app = express();

// ============================================
// 0. Trust Proxy (behind Nginx reverse proxy)
// ============================================
app.set('trust proxy', 1);

// ============================================
// 1. CORS — must be before all other middleware
// ============================================
app.use(cors(getCorsOptions()));

// ============================================
// 2. Security Headers (Helmet.js)
// ============================================
configureSecurityHeaders(app);

// ============================================
// 3. Body Parser
// ============================================
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// ============================================
// 3b. Static Files (uploads)
// ============================================
app.use('/uploads', (_req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(path.join(process.cwd(), 'uploads')));

// ============================================
// 4. Rate Limiting
// ============================================
app.use('/api/', apiLimiter);

// ============================================
// 5. Request Logging
// ============================================
app.use(requestLogger);

// ============================================
// 6. Health Check
// ============================================
app.get("/api/health", (_req, res) => {
    res.status(200).json({
        status: "ok",
        message: "MisenHR API is running",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
    });
});

// ============================================
// 7. Routes
// ============================================
app.use("/api/auth", AuthRoutes);
app.use("/api/version", VersionRoutes);
app.use("/api/employees", EmployeeRoutes);
app.use("/api/attendance", AttendanceRoutes);
app.use("/api/devices", DeviceRoutes);
app.use("/api/work-schedule", WorkScheduleRoutes);
app.use("/api/export", ExportRoutes);
app.use("/api/notifications", NotificationRoutes);
app.use("/api/employees/:id/shifts", EmployeeShiftRoutes);

// ============================================
// 8. 404 Handler
// ============================================
app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

// ============================================
// 9. Error Handler (must be last)
// ============================================
app.use(errorHandler);

export default app;
