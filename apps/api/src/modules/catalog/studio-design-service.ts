import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { CatalogError } from './catalog-domain.js';

@Injectable()
export class StudioDesignService implements OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  async onModuleDestroy() { await this.pool.end(); }

  private id(value: string) {
    if (!/^[1-9]\d{0,17}$/.test(value)) throw new CatalogError('Design not found.', 404);
    return value;
  }

  private parse(body: unknown) {
    if (!body || typeof body !== 'object') throw new CatalogError('Enter design details.');
    const value = body as Record<string, unknown>;
    const name = typeof value.name === 'string' ? value.name.trim() : '';
    const text = typeof value.text === 'string' ? value.text.trim() : '';
    const color = (input: unknown) => typeof input === 'string' && /^#[\da-f]{6}$/i.test(input);
    if (!name || name.length > 120 || text.length > 80 || !color(value.garmentColor) ||
      !color(value.inkColor) || typeof value.emblem !== 'boolean' || typeof value.templateId !== 'string')
      throw new CatalogError('Enter a name, template, valid colors and up to 80 text characters.');
    return { name, text, templateId: this.id(value.templateId), garmentColor: value.garmentColor as string,
      artwork: { text, inkColor: value.inkColor as string, emblem: value.emblem } };
  }

  async list(includeArchived = false) {
    return (await this.pool.query(`SELECT d.id::text, d.name, d.template_id::text AS "templateId",
      d.garment_color AS "garmentColor", d.artwork, d.archived, t.name AS "templateName", t.sku AS "templateSku"
      FROM studio_designs d JOIN apparel_templates t ON t.id=d.template_id
      WHERE ($1 OR (NOT d.archived AND NOT t.archived)) ORDER BY d.name,d.id`, [includeArchived])).rows;
  }

  async save(body: unknown, raw?: string) {
    const data = this.parse(body);
    const template = await this.pool.query('SELECT id FROM apparel_templates WHERE id=$1 AND NOT archived', [data.templateId]);
    if (!template.rowCount) throw new CatalogError('Choose an active apparel template.');
    const params = [data.templateId, data.name, data.garmentColor, JSON.stringify(data.artwork)];
    const result = raw
      ? await this.pool.query(`UPDATE studio_designs SET template_id=$1,name=$2,garment_color=$3,
          artwork=$4::jsonb,updated_at=now() WHERE id=$5 RETURNING id::text`, [...params, this.id(raw)])
      : await this.pool.query(`INSERT INTO studio_designs (template_id,name,garment_color,artwork)
          VALUES ($1,$2,$3,$4::jsonb) RETURNING id::text`, params);
    if (!result.rowCount) throw new CatalogError('Design not found.', 404);
    return { id: result.rows[0].id };
  }

  async archive(raw: string, archived: unknown) {
    if (typeof archived !== 'boolean') throw new CatalogError('Choose an archive state.');
    const result = await this.pool.query('UPDATE studio_designs SET archived=$2,updated_at=now() WHERE id=$1 RETURNING id::text',
      [this.id(raw), archived]);
    if (!result.rowCount) throw new CatalogError('Design not found.', 404);
    return { id: result.rows[0].id };
  }
}
