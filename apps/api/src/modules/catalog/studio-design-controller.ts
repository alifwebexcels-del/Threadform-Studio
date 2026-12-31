import { Body, Controller, Get, HttpException, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { CatalogError } from './catalog-domain.js';
import { StudioDesignService } from './studio-design-service.js';

async function handle<T>(action: () => Promise<T>) {
  try { return await action(); }
  catch (error) {
    if (error instanceof CatalogError) throw new HttpException({ message: error.message }, error.status);
    throw error;
  }
}

@Controller('studio-designs')
export class StudioDesignController {
  constructor(private readonly designs: StudioDesignService) {}
  @Get() list(@Query('all') all?: string) { return handle(() => this.designs.list(all === 'true')); }
  @Post() create(@Body() body: unknown) { return handle(() => this.designs.save(body)); }
  @Put(':id') update(@Param('id') id: string, @Body() body: unknown) { return handle(() => this.designs.save(body, id)); }
  @Patch(':id/archive') archive(@Param('id') id: string, @Body() body: { archived?: unknown }) {
    return handle(() => this.designs.archive(id, body?.archived));
  }
}
