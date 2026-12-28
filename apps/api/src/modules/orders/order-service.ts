import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import {
  calculateQuote, OrderError, parseSubmission, validateTransition,
  type OrderStatus, type Submission,
} from './order-domain.js';

type OrderRow = {
  id: string;
  order_number: string;
  user_id: string;
  design_id: string;
  status: OrderStatus;
  rejection_reason: string | null;
  quote_snapshot: { submission: Submission; design: unknown; quote: unknown } | null;
};

@Injectable()
export class OrderService implements OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });

  async onModuleDestroy() { await this.pool.end(); }

  private async transaction<T>(action: (client: PoolClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
        const result = await action(client);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        const pgError = error as { code?: string; constraint?: string };
        const retry = pgError.code === '40001' || pgError.code === '40P01' ||
          (pgError.code === '23505' && pgError.constraint === 'orders_order_number_key');
        if (!retry || attempt >= 3) throw error;
      } finally {
        client.release();
      }
    }
  }

  private async buildSnapshot(client: PoolClient, input: Submission) {
    const designResult = await client.query<{
      id: string; template_id: string; name: string; vector_state: unknown; color_mode: string;
      minimum_order_quantity: number; archived: boolean;
    }>(`SELECT d.id, d.template_id, d.name, d.vector_state, d.color_mode,
              t.minimum_order_quantity, t.archived
       FROM designs d JOIN apparel_templates t ON t.id = d.template_id
       WHERE d.id = $1 AND d.user_id = $2`, [input.designId, input.userId]);
    const design = designResult.rows[0];
    if (!design) throw new OrderError('Design not found for this customer.', 404);
    if (design.archived) throw new OrderError('The garment template is archived.', 409);
    const sizes = await client.query<{ code: string; priceUsd: string }>(
      'SELECT size_code AS code, base_price_usd AS "priceUsd" FROM template_sizes WHERE template_id = $1',
      [design.template_id]);
    const addons = await client.query<{ code: string; priceUsd: string }>(
      'SELECT code, price_usd AS "priceUsd" FROM addons WHERE template_id = $1 AND active = true',
      [design.template_id]);
    const fx = await client.query<{ units_per_usd: string }>(
      'SELECT units_per_usd FROM fx_rates WHERE currency = $1', [input.currency]);
    if (!fx.rows[0]) throw new OrderError('No current FX rate for this currency.');
    const quote = calculateQuote(input, {
      moq: design.minimum_order_quantity, sizes: sizes.rows, addons: addons.rows,
      unitsPerUsd: fx.rows[0].units_per_usd,
    });
    return {
      submission: input,
      design: { id: design.id, templateId: design.template_id, name: design.name,
        vectorState: design.vector_state, colorMode: design.color_mode },
      quote,
    };
  }

  async submit(body: unknown) {
    const input = parseSubmission(body);
    return this.transaction(async client => {
      const snapshot = await this.buildSnapshot(client, input);
      const orderId = `ORD-${randomUUID()}`;
      const result = await client.query<OrderRow>(`INSERT INTO orders
        (order_number, user_id, design_id, status, size_quantities, currency,
         fx_units_per_usd, total_amount, quote_snapshot)
        VALUES ($1, $2, $3, 'PENDING', $4::jsonb, $5, $6, $7, $8::jsonb)
        RETURNING *`, [orderId, input.userId, input.designId, JSON.stringify(input.sizeQuantities),
        input.currency, snapshot.quote.unitsPerUsd, snapshot.quote.total, JSON.stringify(snapshot)]);
      return this.response(result.rows[0]);
    });
  }

  private async lockOrder(client: PoolClient, orderId: string) {
    const result = await client.query<OrderRow>('SELECT * FROM orders WHERE order_number = $1 FOR UPDATE', [orderId]);
    if (!result.rows[0]) throw new OrderError('Order not found.', 404);
    return result.rows[0];
  }

  async transition(orderId: string, target: unknown, reason?: unknown) {
    return this.transaction(async client => {
      const order = await this.lockOrder(client, orderId);
      validateTransition(order.status, target, reason);
      const rejectionReason = target === 'REJECTED' ? (reason as string).trim() : null;
      const result = await client.query<OrderRow>(`UPDATE orders SET status = $2,
        rejection_reason = $3, updated_at = now() WHERE id = $1 RETURNING *`, [order.id, target, rejectionReason]);
      return this.response(result.rows[0]);
    });
  }

  async resubmit(orderId: string, changes: unknown) {
    if (!changes || typeof changes !== 'object' || Array.isArray(changes))
      throw new OrderError('Expected resubmission changes.');
    return this.transaction(async client => {
      const order = await this.lockOrder(client, orderId);
      if (order.status !== 'REJECTED') throw new OrderError('Only rejected orders can be resubmitted.', 409);
      if (!order.quote_snapshot) throw new OrderError('The original quote snapshot is unavailable.', 409);
      const input = parseSubmission({
        ...order.quote_snapshot.submission, ...changes, userId: order.user_id,
      });
      const snapshot = await this.buildSnapshot(client, input);
      await client.query(`INSERT INTO order_snapshots (order_id, revision, snapshot)
        SELECT $1, COALESCE(MAX(revision), 0) + 1, $2::jsonb FROM order_snapshots WHERE order_id = $1`,
      [order.id, JSON.stringify({ status: order.status, rejectionReason: order.rejection_reason,
        quoteAndDesign: order.quote_snapshot })]);
      const result = await client.query<OrderRow>(`UPDATE orders SET design_id = $2, status = 'PENDING',
        size_quantities = $3::jsonb, currency = $4, fx_units_per_usd = $5,
        total_amount = $6, quote_snapshot = $7::jsonb, rejection_reason = NULL, updated_at = now()
        WHERE id = $1 RETURNING *`, [order.id, input.designId, JSON.stringify(input.sizeQuantities),
        input.currency, snapshot.quote.unitsPerUsd, snapshot.quote.total, JSON.stringify(snapshot)]);
      return this.response(result.rows[0]);
    });
  }

  private response(order: OrderRow) {
    return { orderId: order.order_number, status: order.status,
      rejectionReason: order.rejection_reason, quote: order.quote_snapshot?.quote };
  }
}
