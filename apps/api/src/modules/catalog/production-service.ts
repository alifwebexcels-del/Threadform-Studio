import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, type PoolClient } from 'pg';
import { CatalogError } from './catalog-domain.js';
import { parseProduction, type ProductionInput, type ZoneInput } from './production-domain.js';

export const defaultMethods = [
  { code: 'SCREEN_PRINT', name: 'Screen Print', maxColors: 3, gradients: false },
  { code: 'EMBROIDERY', name: 'Embroidery', maxColors: 6, gradients: false },
  { code: 'SUBLIMATION', name: 'Sublimation', maxColors: null, gradients: true },
];

@Injectable()
export class ProductionService implements OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  async onModuleDestroy() { await this.pool.end(); }
  private id(id: string) {
    if (!/^[1-9]\d{0,17}$/.test(id)) throw new CatalogError('Template not found.', 404);
    return id;
  }
  private async read(db: Pool | PoolClient, id: string): Promise<ProductionInput> {
    const template = await db.query('SELECT id FROM apparel_templates WHERE id=$1', [id]);
    if (!template.rowCount) throw new CatalogError('Template not found.', 404);
    const zones = await db.query<{
      code: string; name: string; width: string; height: string; bleed: string; geometry: Record<string, unknown>;
    }>(`SELECT code,name,max_width_mm AS width,max_height_mm AS height,bleed_mm AS bleed,geometry
        FROM placement_zones WHERE template_id=$1 ORDER BY code`, [id]);
    const methods = await db.query<ProductionInput['methods'][number]>(`
      SELECT code,name,max_colors AS "maxColors",gradients FROM template_print_methods
      WHERE template_id=$1 ORDER BY name`, [id]);
    const mapped = zones.rows.map((z): ZoneInput => {
      const width = Number(z.width), height = Number(z.height), bleed = Number(z.bleed);
      const g = z.geometry ?? {};
      const numeric = (key: string, fallback: number) =>
        typeof g[key] === 'number' && Number.isFinite(g[key]) ? g[key] as number : fallback;
      return { code: z.code, name: z.name, width, height, bleed,
        view: g.view === 'Back' ? 'Back' : 'Front', x: numeric('xMm', 0), y: numeric('yMm', 0),
        maxLogoWidth: numeric('maxLogoWidthMm', Math.max(.001, width - 2 * bleed)),
        maxLogoHeight: numeric('maxLogoHeightMm', Math.max(.001, height - 2 * bleed)) };
    });
    return { zones: mapped, methods: methods.rows };
  }
  get(id: string) { return this.read(this.pool, this.id(id)); }
  async save(rawId: string, body: unknown) {
    const id = this.id(rawId), input = parseProduction(body);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const locked = await client.query('SELECT id FROM apparel_templates WHERE id=$1 FOR UPDATE', [id]);
      if (!locked.rowCount) throw new CatalogError('Template not found.', 404);
      for (const z of input.zones) {
        const geometry = JSON.stringify({ view: z.view, xMm: z.x, yMm: z.y,
          maxLogoWidthMm: z.maxLogoWidth, maxLogoHeightMm: z.maxLogoHeight });
        await client.query(`INSERT INTO placement_zones
          (template_id,code,name,max_width_mm,max_height_mm,bleed_mm,geometry) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)
          ON CONFLICT (template_id,code) DO UPDATE SET name=EXCLUDED.name, max_width_mm=EXCLUDED.max_width_mm,
          max_height_mm=EXCLUDED.max_height_mm, bleed_mm=EXCLUDED.bleed_mm,
          geometry=placement_zones.geometry || EXCLUDED.geometry`, [id,z.code,z.name,z.width,z.height,z.bleed,geometry]);
      }
      await client.query('DELETE FROM placement_zones WHERE template_id=$1 AND NOT (code = ANY($2::text[]))',
        [id, input.zones.map(z => z.code)]);
      for (const m of input.methods) {
        await client.query(`INSERT INTO template_print_methods (template_id,code,name,max_colors,gradients)
          VALUES ($1,$2,$3,$4,$5) ON CONFLICT (template_id,code) DO UPDATE SET
          name=EXCLUDED.name,max_colors=EXCLUDED.max_colors,gradients=EXCLUDED.gradients`,
          [id,m.code,m.name,m.maxColors,m.gradients]);
      }
      await client.query('DELETE FROM template_print_methods WHERE template_id=$1 AND NOT (code = ANY($2::text[]))',
        [id, input.methods.map(m => m.code)]);
      const saved = await this.read(client, id);
      await client.query('COMMIT');
      return saved;
    } catch (error) {
      await client.query('ROLLBACK'); throw error;
    } finally { client.release(); }
  }
}
