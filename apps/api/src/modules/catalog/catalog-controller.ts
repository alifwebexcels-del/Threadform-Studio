import { Body, Controller, Get, HttpException, Param, Patch, Post, Put, StreamableFile } from '@nestjs/common';
import { CatalogError } from './catalog-domain.js';
import { CatalogService } from './catalog-service.js';
import { ProductionService } from './production-service.js';

async function handleCatalog<T>(action: () => Promise<T>) {
  try { return await action(); }
  catch (error) {
    if (error instanceof CatalogError) throw new HttpException({ message: error.message }, error.status);
    throw error;
  }
}

@Controller('catalog/templates')
export class CatalogController {
  constructor(private readonly catalog: CatalogService, private readonly production: ProductionService) {}
  @Get('gallery') gallery() { return handleCatalog(() => this.catalog.gallery()); }
  @Get('export.csv') exportCsv() {
    return handleCatalog(async () => new StreamableFile(Buffer.from(await this.catalog.exportCsv(), 'utf8'), {
      type: 'text/csv; charset=utf-8', disposition: 'attachment; filename="apparel-catalog.csv"',
    }));
  }
  @Post('import/validate') validateCsv(@Body() body: { csv?: unknown }) {
    return this.catalog.validateCsv(body?.csv);
  }
  @Post('import') importCsv(@Body() body: { csv?: unknown }) {
    return handleCatalog(() => this.catalog.importCsv(body?.csv));
  }
  @Get(':id/production') productionSettings(@Param('id') id: string) {
    return handleCatalog(() => this.production.get(id));
  }
  @Put(':id/production') saveProduction(@Param('id') id: string, @Body() body: unknown) {
    return handleCatalog(() => this.production.save(id, body));
  }
  @Get() list() { return handleCatalog(() => this.catalog.list()); }
  @Post() create(@Body() body: unknown) { return handleCatalog(() => this.catalog.save(body)); }
  @Put(':id') update(@Param('id') id: string, @Body() body: unknown) {
    return handleCatalog(() => this.catalog.save(body, id));
  }
  @Patch(':id/archive') archive(@Param('id') id: string, @Body() body: { archived?: unknown }) {
    return handleCatalog(() => this.catalog.archive(id, body?.archived));
  }
}
