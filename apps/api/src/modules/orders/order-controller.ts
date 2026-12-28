import { Body, Controller, HttpException, Param, Patch, Post } from '@nestjs/common';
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
