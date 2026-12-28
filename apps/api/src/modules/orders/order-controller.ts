import { Body, Controller, Get, HttpException, Param, Patch, Post, Query, StreamableFile } from '@nestjs/common';
import { OrderError } from './order-domain.js';
import { OrderService } from './order-service.js';

async function handleOrder(action: () => Promise<unknown>) {
  try { return await action(); }
  catch (error) {
    if (error instanceof OrderError) throw new HttpException({ message: error.message }, error.status);
    throw error;
  }
}

@Controller('orders')
export class OrderController {
  constructor(private readonly orders: OrderService) {}

  @Get('export.csv')
  exportCsv(@Query('status') status?: string) {
    return handleOrder(async () => new StreamableFile(Buffer.from(await this.orders.exportCsv(status), 'utf8'), {
      type: 'text/csv; charset=utf-8', disposition: 'attachment; filename="orders.csv"',
    }));
  }

  @Get(':orderId/quote.pdf')
  quote(@Param('orderId') id: string) { return this.pdf(id, 'quote'); }

  @Get(':orderId/invoice.pdf')
  invoice(@Param('orderId') id: string) { return this.pdf(id, 'invoice'); }

  @Get(':orderId/tech-pack.pdf')
  techPack(@Param('orderId') id: string) { return this.pdf(id, 'tech-pack'); }

  @Get(':orderId')
  details(@Param('orderId') id: string) {
    return handleOrder(() => this.orders.orderDetails(id));
  }

  @Post(':orderId/payments')
  confirmPayment(@Param('orderId') id: string, @Body() body: unknown) {
    return handleOrder(() => this.orders.confirmPayment(id, body));
  }

  private pdf(id: string, kind: 'quote' | 'invoice' | 'tech-pack') {
    return handleOrder(async () => new StreamableFile(await this.orders.document(id, kind), {
      type: 'application/pdf', disposition: `attachment; filename="${kind}.pdf"`,
    }));
  }

  @Patch(':orderId/quote-expiration')
  expiration(@Param('orderId') id: string, @Body() body: unknown) {
    const data = body && typeof body === 'object' ? body as Record<string, unknown> : {};
    return handleOrder(() => this.orders.setQuoteExpiration(id, data.expiresOn));
  }

  @Post()
  submit(@Body() body: unknown) {
    return handleOrder(() => this.orders.submit(body));
  }

  @Patch(':orderId/status')
  transition(@Param('orderId') orderId: string, @Body() body: unknown) {
    const data = body && typeof body === 'object' ? body as Record<string, unknown> : {};
    return handleOrder(() => this.orders.transition(orderId, data.status, data.reason));
  }

  @Post(':orderId/resubmit')
  resubmit(@Param('orderId') orderId: string, @Body() body: unknown) {
    return handleOrder(() => this.orders.resubmit(orderId, body ?? {}));
  }
}
