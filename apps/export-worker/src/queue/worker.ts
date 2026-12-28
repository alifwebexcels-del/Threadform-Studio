import { resolve } from 'node:path';
import { Job, Worker } from 'bullmq';
import { exportSample } from '../jobs/export-sample';
import { queueConnection, queueName } from './connection';

const worker = new Worker(queueName, async (job: Job) => {
  if (job.name !== 'sample-export') throw new Error(`Unknown job: ${job.name}`);
  if (!job.id || !/^[a-zA-Z0-9_-]+$/.test(job.id)) throw new Error('Invalid job ID');
  const root = resolve(process.env.EXPORT_OUTPUT_DIR ?? 'exports');
  return exportSample(resolve(root, job.id));
}, { connection: { ...queueConnection(), maxRetriesPerRequest: null } });

worker.on('completed', (job) => console.log(`Export ${job.id} completed`));
worker.on('failed', (job, error) => console.error(`Export ${job?.id} failed:`, error.message));
worker.on('error', (error) => console.error('Worker error:', error.message));

async function close() {
  await worker.close();
}
process.once('SIGINT', () => { void close(); });
process.once('SIGTERM', () => { void close(); });
