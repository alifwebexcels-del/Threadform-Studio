import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { renderCustomerDocument, renderTechPack } from './order-documents.js';
import { moneyUnits, parsePayment } from './payment-domain.js';
import { queueOrderNotification } from './order-notifications.js';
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
  quote_expires_on: string | Date;
  total_amount: string;
  currency: string;
  quote_snapshot: { submission: Submission; design: unknown; quote: unknown; template?: unknown; zones?: unknown } | null;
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
      minimum_order_quantity: number; archived: boolean; sku: string; template_name: string; fabric_gsm: number;
    }>(`SELECT d.id, d.template_id, d.name, d.vector_state, d.color_mode,
              t.minimum_order_quantity, t.archived, t.sku, t.name AS template_name, t.fabric_gsm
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
    const zones = await client.query<{ code: string; name: string; max_width_mm: string; max_height_mm: string; bleed_mm: string; geometry: unknown }>(
      'SELECT code, name, max_width_mm, max_height_mm, bleed_mm, geometry FROM placement_zones WHERE template_id = $1 ORDER BY code',
      [design.template_id]);
    const methods = await client.query(
      'SELECT code, name, max_colors, gradients FROM template_print_methods WHERE template_id = $1 ORDER BY code',
      [design.template_id]);
    if (!fx.rows[0]) throw new OrderError('No current FX rate for this currency.');
    const quote = calculateQuote(input, {
      moq: design.minimum_order_quantity, sizes: sizes.rows, addons: addons.rows,
      unitsPerUsd: fx.rows[0].units_per_usd,
    });
    return {
      submission: input,
      design: { id: design.id, templateId: design.template_id, name: design.name,
        vectorState: design.vector_state, colorMode: design.color_mode },
      template: { sku: design.sku, name: design.template_name, fabricGsm: design.fabric_gsm },
      zones: zones.rows,
      printMethods: methods.rows,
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
      await queueOrderNotification(client, result.rows[0].id, `Order ${orderId} received`,
        `Your order ${orderId} has been submitted. Status: PENDING.`);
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
      await queueOrderNotification(client, order.id, `Order ${orderId} status updated`,
        `Your order ${orderId} is now ${target}.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`);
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
        total_amount = $6, quote_snapshot = $7::jsonb, rejection_reason = NULL,
        quote_expires_on = CURRENT_DATE + 14, updated_at = now()
        WHERE id = $1 RETURNING *`, [order.id, input.designId, JSON.stringify(input.sizeQuantities),
        input.currency, snapshot.quote.unitsPerUsd, snapshot.quote.total, JSON.stringify(snapshot)]);
      await queueOrderNotification(client, order.id, `Order ${orderId} resubmitted`,
        `Your order ${orderId} has been resubmitted. Status: PENDING.`);
      return this.response(result.rows[0]);
    });
  }

  async confirmPayment(orderId: string, body: unknown) {
    const payment = parsePayment(body);
    return this.transaction(async client => {
      const order = await this.lockOrder(client, orderId);
      if (order.status === 'REJECTED' || order.status === 'COMPLETED')
        throw new OrderError('Payments cannot be recorded for this order status.', 409);
      const existing = await client.query('SELECT id FROM order_payments WHERE order_id = $1 AND reference = $2',
        [order.id, payment.reference]);
      if (existing.rowCount) throw new OrderError('This payment reference is already recorded.', 409);
      const sum = await client.query<{ paid: string }>(
        'SELECT COALESCE(SUM(amount), 0)::text AS paid FROM order_payments WHERE order_id = $1', [order.id]);
      const paid = moneyUnits(sum.rows[0].paid) + moneyUnits(payment.amount);
      if (paid > moneyUnits(order.total_amount)) throw new OrderError('Payment exceeds the outstanding balance.');
      const result = await client.query<{ id: string }>(`INSERT INTO order_payments
        (order_id, amount, currency, reference, recorded_by) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [order.id, payment.amount, order.currency, payment.reference, payment.recordedBy]);
      const paymentId = result.rows[0].id;
      await client.query(`INSERT INTO payment_audit_log (payment_id, order_id, event, details)
        VALUES ($1, $2, 'PAYMENT_CONFIRMED', $3::jsonb)`,
      [paymentId, order.id, JSON.stringify({ ...payment, currency: order.currency })]);
      // Update the locked order row so concurrent repeatable-read confirmations retry.
      await client.query('UPDATE orders SET updated_at = now() WHERE id = $1', [order.id]);
      await queueOrderNotification(client, order.id, `Payment confirmed for ${orderId}`,
        `A payment of ${order.currency} ${payment.amount} was recorded for order ${orderId}. Reference: ${payment.reference}.`);
      const remaining = moneyUnits(order.total_amount) - paid;
      return { paymentId, orderId, amount: payment.amount, currency: order.currency,
        paid: `${paid / 10000n}.${((paid % 10000n) / 100n).toString().padStart(2, '0')}`,
        outstanding: `${remaining / 10000n}.${((remaining % 10000n) / 100n).toString().padStart(2, '0')}` };
    });
  }

  async orderDetails(orderId: string) {
    const result = await this.pool.query<{ order_number: string; status: OrderStatus; currency: string; total_amount: string }>(
      'SELECT order_number, status, currency, total_amount FROM orders WHERE order_number = $1', [orderId]);
    const order = result.rows[0];
    if (!order) throw new OrderError('Order not found.', 404);
    return { orderId: order.order_number, status: order.status, currency: order.currency, total: order.total_amount };
  }

  async setQuoteExpiration(orderId: string, expiresOn: unknown) {
    if (typeof expiresOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ||
        !Number.isFinite(Date.parse(expiresOn)) || new Date(expiresOn).toISOString().slice(0, 10) !== expiresOn)
      throw new OrderError('expiresOn must be a valid YYYY-MM-DD date.');
    const result = await this.pool.query('UPDATE orders SET quote_expires_on = $2::date, updated_at = now() WHERE order_number = $1 RETURNING order_number',
      [orderId, expiresOn]);
    if (!result.rowCount) throw new OrderError('Order not found.', 404);
    return { orderId, expiresOn };
  }

  async document(orderId: string, kind: 'quote' | 'invoice' | 'tech-pack') {
    const result = await this.pool.query<OrderRow & { created_at: Date; total_amount: string; currency: string; fx_units_per_usd: string }>(
      'SELECT *, quote_expires_on::text AS quote_expires_on FROM orders WHERE order_number = $1', [orderId]);
    const order = result.rows[0];
    if (!order) throw new OrderError('Order not found.', 404);
    if (!order.quote_snapshot) throw new OrderError('The recorded quote snapshot is unavailable.', 409);
    const data = { orderId: order.order_number, createdAt: order.created_at.toISOString(),
      expiresOn: String(order.quote_expires_on), snapshot: order.quote_snapshot };
    return kind === 'tech-pack' ? renderTechPack(data) : renderCustomerDocument(data, kind);
  }

  async exportCsv(status?: string) {
    const { orderStatuses } = await import('./order-domain.js');
    if (status && !(orderStatuses as readonly string[]).includes(status)) throw new OrderError('Unknown order status.');
    const result = await this.pool.query(`SELECT order_number, user_id, design_id, status, size_quantities,
      currency, fx_units_per_usd, total_amount, quote_expires_on::text, created_at
      FROM orders WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at, order_number`, [status || null]);
    const columns = ['order_number', 'user_id', 'design_id', 'status', 'size_quantities', 'currency',
      'fx_units_per_usd', 'total_amount', 'quote_expires_on', 'created_at'];
    const cell = (value: unknown) => {
      const text = value instanceof Date ? value.toISOString() :
        value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
      return '"' + text.replace(/"/g, '""') + '"';
    };
    return '\uFEFF' + [columns.join(','), ...result.rows.map(row => columns.map(key => cell(row[key])).join(','))].join('\r\n') + '\r\n';
  }

  private response(order: OrderRow) {
    return { orderId: order.order_number, status: order.status,
      rejectionReason: order.rejection_reason, quote: order.quote_snapshot?.quote };
  }
}
