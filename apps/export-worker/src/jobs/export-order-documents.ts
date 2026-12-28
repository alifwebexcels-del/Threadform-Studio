import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function exportOrderDocuments(orderId: unknown, outputDir: string) {
  if (typeof orderId !== 'string' || !/^ORD-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId))
    throw new Error('A valid order ID is required.');
  const api = (process.env.ORDER_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
  const documents = await Promise.all(['quote', 'invoice', 'tech-pack'].map(async kind => {
    const response = await fetch(`${api}/orders/${orderId}/${kind}.pdf`);
    if (!response.ok) throw new Error(`Could not export ${kind}: HTTP ${response.status}`);
    return { filename: `${kind}.pdf`, bytes: Buffer.from(await response.arrayBuffer()) };
  }));
  await mkdir(outputDir, { recursive: true });
  await Promise.all(documents.map(doc => writeFile(join(outputDir, doc.filename), doc.bytes)));
  return { orderId, files: documents.map(doc => doc.filename) };
}
