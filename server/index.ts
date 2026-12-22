import http from 'http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { disconnectPrisma, prisma } from './config/prisma.js';
import { closeRedis, initRedis } from './config/redis.js';
import { createApp } from './app.js';
import { initSocketIO } from './sockets/index.js';
import { startExpiryScheduler, stopExpiryScheduler } from './services/expiryScheduler.js';

async function bootstrap() {
  await prisma.$connect();
  logger.info('PostgreSQL connected via Prisma');

  await initRedis();

  const app = createApp();
  const httpServer = http.createServer(app);

  await initSocketIO(httpServer);
  startExpiryScheduler(3000);

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Swiggy SmartMatch backend listening');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully...');
    stopExpiryScheduler();
    httpServer.close(async () => {
      await closeRedis();
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
