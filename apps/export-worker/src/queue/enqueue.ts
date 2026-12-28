import { Queue } from 'bullmq';
import { queueConnection, queueName } from './connection';

async function enqueue() {
  const queue = new Queue(queueName, { connection: queueConnection() });
  try {
    const job = await queue.add('sample-export', {}, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
    });
    console.log(`Queued export ${job.id}`);
  } finally {
    await queue.close();
  }
}
enqueue().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
