import 'dotenv/config';
import { env } from './config/env';

const validateEnv = (): void => {
  const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'JWT_SECRET'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
};

const startServer = async (): Promise<void> => {
  validateEnv();

  const { createApp } = await import('./app');
  const { createServer } = await import('http');
  const { Server: SocketServer } = await import('socket.io');

  const app = createApp();
  const httpServer = createServer(app);

  const io = new SocketServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`[Socket] Client disconnected: ${socket.id}`);
    });
  });

  httpServer.listen(env.PORT, () => {
    console.log(`
╔══════════════════════════════════════════╗
║         MisenHR API Server               ║
║──────────────────────────────────────────║
║  Port:     ${String(env.PORT).padEnd(28)}║
║  Env:      ${env.NODE_ENV.padEnd(28)}║
║  Database: ${env.DB_NAME.padEnd(28)}║
╚══════════════════════════════════════════╝
    `);
  });
};

startServer().catch((error) => {
  console.error('[Server] Failed to start:', error);
  process.exit(1);
});
