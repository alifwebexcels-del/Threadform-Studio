import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';

type Message = { id: string; recipient: string; subject: string; body: string; attempts: number };

@Injectable()
export class EmailDelivery implements OnModuleInit, OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  private readonly logger = new Logger(EmailDelivery.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;

  onModuleInit() {
    if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
      this.logger.warn('Email delivery is paused until RESEND_API_KEY and EMAIL_FROM are configured. Events remain in the outbox.');
      return;
    }
    const tick = () => {
      if (this.running) return;
      this.running = this.deliver().catch(error => this.logger.error('Email outbox processing failed', error))
        .finally(() => { this.running = undefined; });
    };
    tick();
    this.timer = setInterval(tick, 5000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.running;
    await this.pool.end();
  }

  private async deliver() {
    const token = randomUUID();
    await this.pool.query(`UPDATE notification_outbox SET status = 'FAILED', last_error = 'Delivery lease expired'
      WHERE status = 'PROCESSING' AND lease_until < now() AND attempts >= 5`);
    const result = await this.pool.query<Message>(`WITH selected AS (
      SELECT id FROM notification_outbox
      WHERE attempts < 5 AND ((status = 'PENDING' AND next_attempt_at <= now())
        OR (status = 'PROCESSING' AND lease_until < now()))
      ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 10
    ) UPDATE notification_outbox n SET status = 'PROCESSING', attempts = n.attempts + 1,
      lease_until = now() + interval '90 seconds', lease_token = $1
      FROM selected WHERE n.id = selected.id
      RETURNING n.id, n.recipient, n.subject, n.body, n.attempts`, [token]);
    await Promise.all(result.rows.map(message => this.send(message, token)));
  }

  private async send(message: Message, token: string) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json',
          'Idempotency-Key': `order-notification/${message.id}` },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [message.recipient], subject: message.subject, text: message.body }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`Email provider returned HTTP ${response.status}`);
      const result = await response.json() as { id?: string };
      await this.pool.query(`UPDATE notification_outbox SET status = 'SENT', provider_id = $3,
        sent_at = now(), lease_until = NULL, lease_token = NULL, last_error = NULL
        WHERE id = $1 AND lease_token = $2`, [message.id, token, result.id ?? null]);
    } catch (error) {
      const messageText = error instanceof Error ? error.message : 'Email delivery failed';
      const delay = Math.min(3600, 30 * 2 ** (message.attempts - 1));
      await this.pool.query(`UPDATE notification_outbox SET status = $3, last_error = $4,
        next_attempt_at = now() + ($5 * interval '1 second'), lease_until = NULL, lease_token = NULL
        WHERE id = $1 AND lease_token = $2`,
      [message.id, token, message.attempts >= 5 ? 'FAILED' : 'PENDING', messageText, delay]);
    }
  }
}
