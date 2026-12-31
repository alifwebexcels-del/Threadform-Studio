import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, type PoolClient } from 'pg';
import { CatalogError, parseTemplate, type TemplateInput } from './catalog-domain.js';
import { validateCatalogCsv, encodeCatalogCsv, type CsvTemplate } from './catalog-csv.js';

export type CatalogTemplate = TemplateInput & { id: string; archived: boolean };

@Injectable()
export class CatalogService implements OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  async onModuleDestroy() { await this.pool.end(); }

  private async read(db: Pool | PoolClient, id?: string): Promise<CatalogTemplate[]> {
    const result = await db.query<CatalogTemplate>(`
      SELECT t.id::text, t.sku, t.name, t.silhouette, t.fabric_gsm AS gsm,
        t.minimum_order_quantity AS moq, t.base_price_usd::float8 AS price, t.archived,
        t.fabric, t.lead_time_days AS "leadTimeDays",
        COALESCE((SELECT json_agg(json_build_object('code', s.size_code,
          'chestWidth', s.measurements_mm->'chest_width', 'length', s.measurements_mm->'length',
          'price', s.base_price_usd) ORDER BY s.sort_order, s.id)
          FROM template_sizes s WHERE s.template_id = t.id), '[]'::json) AS sizes,
        COALESCE((SELECT json_agg(json_build_object('code', a.code, 'name', a.name,
          'price', a.price_usd, 'active', a.active) ORDER BY a.id)
          FROM addons a WHERE a.template_id = t.id), '[]'::json) AS addons
      FROM apparel_templates t WHERE ($1::bigint IS NULL OR t.id = $1) ORDER BY t.name, t.id`, [id ?? null]);
    return result.rows;
  }
  list() { return this.read(this.pool); }
  async gallery() {
    const result = await this.pool.query(`SELECT t.id::text, t.sku, t.name, t.silhouette,
      t.fabric_gsm AS gsm, t.fabric, t.lead_time_days AS "leadTimeDays",
      t.minimum_order_quantity AS moq, t.base_price_usd::float8 AS price,
      COALESCE((SELECT json_agg(json_build_object('code', m.code, 'name', m.name) ORDER BY m.name)
        FROM template_print_methods m WHERE m.template_id=t.id), '[]'::json) AS methods
      FROM apparel_templates t WHERE NOT t.archived ORDER BY t.name, t.id`);
    return result.rows;
  }
  private id(value: string) {
    if (!/^[1-9]\d{0,17}$/.test(value)) throw new CatalogError('Template not found.', 404);
    return value;
  }
  private async write(client: PoolClient, input: TemplateInput, id?: string, archived?: boolean) {
      const values = [input.sku, input.name, input.silhouette, input.gsm, input.moq, input.price];
      const result = id
        ? await client.query<{ id: string }>(`UPDATE apparel_templates SET sku=$1, name=$2, silhouette=$3,
            fabric_gsm=$4, minimum_order_quantity=$5, base_price_usd=$6 WHERE id=$7 RETURNING id::text`, [...values, id])
        : await client.query<{ id: string }>(`INSERT INTO apparel_templates
            (sku,name,silhouette,fabric_gsm,minimum_order_quantity,base_price_usd)
            VALUES ($1,$2,$3,$4,$5,$6) RETURNING id::text`, values);
      if (!result.rows[0]) throw new CatalogError('Template not found.', 404);
      const savedId = result.rows[0].id;
      if (input.fabric !== undefined) await client.query('UPDATE apparel_templates SET fabric=$2 WHERE id=$1', [savedId, input.fabric]);
      if (input.leadTimeDays !== undefined) await client.query('UPDATE apparel_templates SET lead_time_days=$2 WHERE id=$1', [savedId, input.leadTimeDays]);
      if (archived !== undefined) await client.query('UPDATE apparel_templates SET archived=$2 WHERE id=$1', [savedId, archived]);
      if (!id) {
        await client.query(`INSERT INTO template_print_methods (template_id,code,name,max_colors,gradients) VALUES
          ($1,'SCREEN_PRINT','Screen Print',3,false),($1,'EMBROIDERY','Embroidery',6,false),
          ($1,'SUBLIMATION','Sublimation',NULL,true) ON CONFLICT (template_id,code) DO NOTHING`, [savedId]);
      }
      await client.query('DELETE FROM template_sizes WHERE template_id=$1', [savedId]);
      await client.query('DELETE FROM addons WHERE template_id=$1', [savedId]);
      for (const [index, size] of input.sizes.entries()) {
        await client.query(`INSERT INTO template_sizes
          (template_id,size_code,sort_order,measurements_mm,base_price_usd) VALUES ($1,$2,$3,$4::jsonb,$5)`,
          [savedId, size.code, index, JSON.stringify({ chest_width: size.chestWidth, length: size.length }), size.price]);
      }
      for (const addon of input.addons) {
        await client.query(`INSERT INTO addons (template_id,code,name,price_usd,active) VALUES ($1,$2,$3,$4,$5)`,
          [savedId, addon.code, addon.name, addon.price, addon.active]);
      }
      return savedId;
  }
  async save(body: unknown, templateId?: string) {
    const input = parseTemplate(body);
    const id = templateId === undefined ? undefined : this.id(templateId);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const savedId = await this.write(client, input, id);
      const [saved] = await this.read(client, savedId);
      await client.query('COMMIT');
      return saved;
    } catch (error) {
      await client.query('ROLLBACK');
      if ((error as { code?: string }).code === '23505') throw new CatalogError('This SKU already exists.', 409);
      throw error;
    } finally { client.release(); }
  }
  validateCsv(csv: unknown) {
    const { templates, errors } = validateCatalogCsv(csv);
    return { valid: errors.length === 0, templateCount: templates.length, errors };
  }
  async exportCsv() { return encodeCatalogCsv(await this.list()); }
  async importCsv(csv: unknown) {
    const { templates, errors } = validateCatalogCsv(csv);
    if (errors.length) return { valid: false, templateCount: templates.length, errors };
    return this.importTemplates(templates);
  }
  private async importTemplates(templates: CsvTemplate[]) {
    const client = await this.pool.connect();
    let created = 0, updated = 0;
    try {
      await client.query('BEGIN');
      for (const item of [...templates].sort((a, b) => a.sku.localeCompare(b.sku))) {
        const existing = await client.query<{ id: string }>('SELECT id::text FROM apparel_templates WHERE sku=$1 FOR UPDATE', [item.sku]);
        const id = existing.rows[0]?.id;
        await this.write(client, item, id, item.archived);
        if (id) updated++; else created++;
      }
      await client.query('COMMIT');
      return { valid: true, created, updated, errors: [] };
    } catch (error) {
      await client.query('ROLLBACK');
      if ((error as { code?: string }).code === '23505')
        throw new CatalogError('A SKU changed during import. No rows were saved. Validate and retry.', 409);
      throw error;
    } finally { client.release(); }
  }
  async archive(templateId: string, archived: unknown) {
    const id = this.id(templateId);
    if (typeof archived !== 'boolean') throw new CatalogError('Choose an archive state.');
    const result = await this.pool.query('UPDATE apparel_templates SET archived=$2 WHERE id=$1 RETURNING id', [id, archived]);
    if (!result.rowCount) throw new CatalogError('Template not found.', 404);
    return (await this.read(this.pool, id))[0];
  }
}
