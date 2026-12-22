import { disconnectPrisma, prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { closeSocketEmitter } from '../sockets/emitter.js';
import { createGroupExpiryWorker } from './groupExpiry.worker.js';
import { createGroupRescueWorker } from './groupRescue.worker.js';
import { createNotificationWorker } from './notification.worker.js';
import { createRestaurantSyncWorker } from './restaurantSync.worker.js';
import { createOrderProcessingWorker } from './orderProcessing.worker.js';

async function startWorkers() {
  await prisma.$connect();
  logger.info('BullMQ Worker process connected to PostgreSQL');

  const workers = [
    createGroupExpiryWorker(),
    createGroupRescueWorker(),
    createNotificationWorker(),
    createRestaurantSyncWorker(),
    createOrderProcessingWorker(),
  ];

  logger.info({ count: workers.length }, 'All BullMQ workers started independently');

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down BullMQ workers gracefully...');
    await Promise.all(workers.map((w) => w.close()));
    await closeSocketEmitter();
    await disconnectPrisma();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startWorkers().catch((err) => {
  logger.error({ err }, 'Fatal BullMQ worker startup error');
  process.exit(1);
});
