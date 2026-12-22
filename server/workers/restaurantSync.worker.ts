import { Worker } from 'bullmq';
import { prisma } from '../config/prisma.js';
import { cacheDelete } from '../config/redis.js';
import { logger } from '../config/logger.js';
import { swiggyMcpAdapter } from '../adapters/swiggyMcpAdapter.js';
import { QUEUE_NAMES, getBullConnection } from '../queues/connection.js';
import { RestaurantSyncJobData } from '../queues/restaurantSync.queue.js';

export async function processRestaurantSync(
  data: RestaurantSyncJobData
): Promise<{ syncedCount: number }> {
  const restaurants = await prisma.restaurant.findMany({
    where: data.restaurantSlug ? { slug: data.restaurantSlug } : undefined,
    include: { menuItems: true },
  });

  let syncedCount = 0;
  for (const rest of restaurants) {
    const availability = await swiggyMcpAdapter.checkRestaurantAvailability(
      rest.slug,
      rest.menuItems.map((m) => m.slug)
    );

    await prisma.restaurant.update({
      where: { id: rest.id },
      data: {
        isAvailable: availability.isAvailable,
        deliveryMinutes: availability.estimatedDeliveryMinutes || rest.deliveryMinutes,
      },
    });
    syncedCount += 1;
  }

  await cacheDelete('smartmatch:restaurants:all');
  logger.info({ syncedCount }, 'Restaurant sync job completed');
  return { syncedCount };
}

export function createRestaurantSyncWorker(): Worker<RestaurantSyncJobData> {
  const worker = new Worker<RestaurantSyncJobData>(
    QUEUE_NAMES.RESTAURANT_SYNC,
    async (job) => processRestaurantSync(job.data),
    {
      connection: getBullConnection(),
      concurrency: 1,
      limiter: { max: 5, duration: 10000 },
    }
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'restaurant-sync worker job failed');
  });

  return worker;
}
