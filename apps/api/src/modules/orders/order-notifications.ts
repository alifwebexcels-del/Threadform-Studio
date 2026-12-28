import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';

export async function queueOrderNotification(client: PoolClient, orderId: string, subject: string, message: string) {
  await client.query(`INSERT INTO notification_outbox (id, recipient, subject, body)
    SELECT $1::uuid, u.email, $3, $4 FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = $2`,
  [randomUUID(), orderId, subject, message]);
}
