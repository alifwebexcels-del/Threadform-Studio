import { Queue } from 'bullmq';
import { queueConnection, queueName } from './connection';

async function enqueue() {
  const orderId = process.argv[2];
  if (!orderId) throw new Error('Usage: enqueue-order <orderId>');
  const queue = new Queue(queueName, { connection: queueConnection() });
  try {
    const job = await queue.add('order-documents', { orderId }, {
      attempts: 3, backoff: { type: 'exponential', delay: 1000 },
    });
    console.log(`Queued order document export ${job.id}`);
  } finally { await queue.close(); }
}
enqueue().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
