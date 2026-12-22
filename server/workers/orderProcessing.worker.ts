import { Worker } from 'bullmq';
import { OrderStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { QUEUE_NAMES, getBullConnection } from '../queues/connection.js';
import { OrderProcessingJobData } from '../queues/orderProcessing.queue.js';
import { enqueueNotificationJob } from '../queues/notification.queue.js';
import { swiggyFoodService } from '../services/swiggyFoodService.js';

export async function processOrderJob(data: OrderProcessingJobData): Promise<{ status: string }> {
  const order = await prisma.order.findUnique({ where: { id: data.orderId } });
  if (!order) return { status: 'not_found' };

  if (order.mcpSource === 'swiggy-mcp' && order.mcpOrderId) {
    try {
      const tracked = await swiggyFoodService.trackOrder(order.userId, {
        orderId: order.mcpOrderId,
      });
      await prisma.order.update({
        where: { id: order.id },
        data: { mcpLastCheckedAt: new Date() },
      });
      logger.info(
        { orderCode: order.orderCode, mcpOrderId: order.mcpOrderId, tracked: tracked.textSummary },
        'Swiggy MCP order status polled'
      );
    } catch (err) {
      logger.warn(
        { orderCode: order.orderCode, err: (err as Error).message },
        'Failed to poll Swiggy MCP order tracking; retaining local order state'
      );
    }
  }

  if (order.status === OrderStatus.PLACED) {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: OrderStatus.PREPARING },
    });

    await enqueueNotificationJob({
      dedupeKey: `order-preparing-${order.id}`,
      type: 'ORDER_STATUS_CHANGED',
      title: `Order #${order.orderCode} is being prepared`,
      message: `Your order is now in the kitchen. Estimated arrival in ${order.etaMinutes} mins.`,
      campusSlug: data.campusSlug,
      sessionSlug: data.sessionSlug,
      userIds: [data.userId],
    });
  }

  logger.info({ orderCode: data.orderCode }, 'Order processing job completed');
  return { status: 'preparing' };
}

export function createOrderProcessingWorker(): Worker<OrderProcessingJobData> {
  const worker = new Worker<OrderProcessingJobData>(
    QUEUE_NAMES.ORDER_PROCESSING,
    async (job) => processOrderJob(job.data),
    { connection: getBullConnection(), concurrency: 4 }
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'order-processing worker job failed');
  });

  return worker;
}
