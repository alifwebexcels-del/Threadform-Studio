import { resolve } from 'node:path';
import { dirname } from 'node:path';
import { appendFile, mkdir } from 'node:fs/promises';
import { Job, Queue, Worker } from 'bullmq';
import { exportSample } from '../jobs/export-sample';
import { exportOrderDocuments } from '../jobs/export-order-documents';
import { queueConnection, queueName } from './connection';

const worker = new Worker(queueName, async (job: Job) => {
  if (!job.id || !/^[a-zA-Z0-9_-]+$/.test(job.id)) throw new Error('Invalid job ID');
  const root = resolve(process.env.EXPORT_OUTPUT_DIR ?? 'exports');
  const output = resolve(root, job.id);
  if (job.name === 'sample-export') return exportSample(output);
  if (job.name === 'order-documents') return exportOrderDocuments(job.data?.orderId, output);
  throw new Error(`Unknown job: ${job.name}`);
}, { connection: { ...queueConnection(), maxRetriesPerRequest: null } });

const deadLetters = new Queue(`${queueName}-dead-letter`, { connection: queueConnection() });
const pendingLogs = new Set<Promise<void>>();
async function recordDeadLetter(job: Job, error: Error) {
  const entry = { jobId: job.id, name: job.name, attemptsMade: job.attemptsMade,
    failedAt: new Date().toISOString(), error: error.message };
  const path = resolve(process.env.EXPORT_DEAD_LETTER_LOG ?? 'exports/dead-letter.jsonl');
  const results = await Promise.allSettled([
    (async () => { await mkdir(dirname(path), { recursive: true }); await appendFile(path, JSON.stringify(entry) + '\n', 'utf8'); })(),
    deadLetters.add('failed-export', entry, { jobId: `failed-${job.id}` }).then(() => undefined),
  ]);
  for (const result of results) if (result.status === 'rejected')
    console.error('Dead-letter logging failed:', result.reason);
}

worker.on('completed', (job) => console.log(`Export ${job.id} completed`));
worker.on('failed', (job, error) => {
  console.error(`Export ${job?.id} failed:`, error.message);
  if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) return;
  const logging = recordDeadLetter(job, error);
  pendingLogs.add(logging);
  void logging.finally(() => pendingLogs.delete(logging));
});
worker.on('error', (error) => console.error('Worker error:', error.message));

async function close() {
  await worker.close();
  await Promise.allSettled([...pendingLogs]);
  await deadLetters.close();
}
process.once('SIGINT', () => { void close(); });
process.once('SIGTERM', () => { void close(); });
