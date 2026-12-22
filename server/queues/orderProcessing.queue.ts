import { Queue } from 'bullmq';
import { DEFAULT_JOB_OPTIONS, QUEUE_NAMES, getBullConnection } from './connection.js';
import { logger } from '../config/logger.js';

export interface OrderProcessingJobData {
  orderId: string;
  orderCode: string;
  userId: string;
  sessionSlug?: string;
  campusSlug: string;
}

let queue: Queue<OrderProcessingJobData> | null = null;

export function getOrderProcessingQueue(): Queue<OrderProcessingJobData> {
  if (!queue) {
    queue = new Queue<OrderProcessingJobData>(QUEUE_NAMES.ORDER_PROCESSING, {
      connection: getBullConnection(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
  }
  return queue;
}

export async function enqueueOrderProcessingJob(data: OrderProcessingJobData): Promise<void> {
  try {
    const q = getOrderProcessingQueue();
    await q.add('process-order', data, {
      jobId: `order-${data.orderId}`,
    });
  } catch (err) {
    logger.warn({ err, orderCode: data.orderCode }, 'Failed to enqueue order-processing job');
  }
}
