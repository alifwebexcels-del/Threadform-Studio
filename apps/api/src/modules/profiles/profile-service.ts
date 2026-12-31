import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, type PoolClient } from 'pg';
import { parseArtwork, parseKit, parseProfile, ProfileError } from './profile-domain.js';

@Injectable()
export class ProfileService implements OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  async onModuleDestroy() { await this.pool.end(); }
  private id(value: string) {
    if (!/^[1-9]\d{0,17}$/.test(value)) throw new ProfileError('Record not found.', 404);
    return value;
  }
  private kind(value: string) {
    if (value !== 'LOGO' && value !== 'NECK_LABEL') throw new ProfileError('Unknown artwork type.');
    return value;
  }
  async list() {
    return (await this.pool.query(`SELECT id::text, display_name AS "displayName"
      FROM users WHERE account_status='ACTIVE' ORDER BY display_name,id`)).rows;
  }
  private async profile(db: Pool | PoolClient, id: string) {
    const result = await db.query(`SELECT id::text, display_name AS "displayName", email,
      contact_email AS "contactEmail", contact_phone AS phone, company_name AS company,
      preferred_currency AS currency FROM users WHERE id=$1 AND account_status='ACTIVE'`, [id]);
    if (!result.rows[0]) throw new ProfileError('Profile not found.', 404);
    return result.rows[0];
  }
  async get(raw: string) {
    const id = this.id(raw), profile = await this.profile(this.pool, id);
    const kits = await this.pool.query(`SELECT k.id::text, k.name, k.swatches, k.is_default AS "isDefault", k.archived,
      COALESCE((SELECT json_agg(json_build_object('kind', a.kind, 'filename', a.filename, 'mime', a.mime_type, 'versionId', a.version_id::text))
        FROM brand_kit_artwork a WHERE a.kit_id=k.id), '[]'::json) AS artwork
      FROM brand_kits k WHERE k.user_id=$1 ORDER BY k.archived,k.is_default DESC,k.name`, [id]);
    return { ...profile, kits: kits.rows };
  }
  async update(raw: string, body: unknown) {
    const id = this.id(raw), p = parseProfile(body);
    const result = await this.pool.query(`UPDATE users SET display_name=$2, contact_email=$3, contact_phone=$4,
      company_name=$5, preferred_currency=$6, updated_at=now() WHERE id=$1 AND account_status='ACTIVE' RETURNING id`,
      [id,p.displayName,p.contactEmail,p.phone,p.company,p.currency]);
    if (!result.rowCount) throw new ProfileError('Profile not found.', 404);
    return this.get(id);
  }
  private async lock(client: PoolClient, id: string) {
    const result = await client.query("SELECT id FROM users WHERE id=$1 AND account_status='ACTIVE' FOR UPDATE", [id]);
    if (!result.rowCount) throw new ProfileError('Profile not found.', 404);
  }
  async saveKit(raw: string, body: unknown, rawKit?: string) {
    const id = this.id(raw), kitId = rawKit === undefined ? undefined : this.id(rawKit), kit = parseKit(body);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN'); await this.lock(client, id);
      if (kitId) {
        const current = await client.query<{ archived: boolean }>('SELECT archived FROM brand_kits WHERE id=$1 AND user_id=$2', [kitId,id]);
        if (!current.rows[0]) throw new ProfileError('Brand kit not found.', 404);
        if (current.rows[0].archived) throw new ProfileError('Restore the kit before editing.', 409);
      }
      if (kit.isDefault) await client.query('UPDATE brand_kits SET is_default=false WHERE user_id=$1 AND is_default', [id]);
      const result = kitId
        ? await client.query<{ id: string }>(`UPDATE brand_kits SET name=$3,swatches=$4::jsonb,is_default=$5,updated_at=now()
            WHERE id=$1 AND user_id=$2 RETURNING id::text`, [kitId,id,kit.name,JSON.stringify(kit.swatches),kit.isDefault])
        : await client.query<{ id: string }>(`INSERT INTO brand_kits (user_id,name,swatches,is_default)
            VALUES ($1,$2,$3::jsonb,$4) RETURNING id::text`, [id,kit.name,JSON.stringify(kit.swatches),kit.isDefault]);
      await client.query('COMMIT');
      return { id: result.rows[0].id };
    } catch (e) { await client.query('ROLLBACK'); throw e; }
    finally { client.release(); }
  }
  async archive(raw: string, rawKit: string, archived: unknown) {
    const id = this.id(raw), kit = this.id(rawKit);
    if (typeof archived !== 'boolean') throw new ProfileError('Choose an archive state.');
    const result = await this.pool.query(`UPDATE brand_kits SET archived=$3,
      is_default=CASE WHEN $3 THEN false ELSE is_default END, updated_at=now()
      WHERE id=$2 AND user_id=$1 RETURNING id`, [id,kit,archived]);
    if (!result.rowCount) throw new ProfileError('Brand kit not found.', 404);
    return this.get(id);
  }
  async artwork(raw: string, rawKit: string, rawKind: string, body?: unknown, remove = false) {
    const id = this.id(raw), kit = this.id(rawKit), kind = this.kind(rawKind);
    if (remove) {
      await this.pool.query(`DELETE FROM brand_kit_artwork a USING brand_kits k
        WHERE a.kit_id=k.id AND k.user_id=$1 AND k.id=$2 AND a.kind=$3`, [id,kit,kind]);
      return;
    }
    if (body === undefined) {
      const result = await this.pool.query<{ filename: string; mime_type: string; content: Buffer }>(`
        SELECT a.filename,a.mime_type,a.content FROM brand_kit_artwork a JOIN brand_kits k ON k.id=a.kit_id
        WHERE k.user_id=$1 AND k.id=$2 AND a.kind=$3`, [id,kit,kind]);
      if (!result.rows[0]) throw new ProfileError('Artwork not found.', 404);
      return result.rows[0];
    }
    const art = parseArtwork(body);
    const result = await this.pool.query(`WITH version AS (
      INSERT INTO brand_kit_artwork_versions (kit_id,kind,filename,mime_type,content)
      SELECT id,$3,$4,$5,$6 FROM brand_kits WHERE user_id=$1 AND id=$2 AND NOT archived
      RETURNING id,kit_id,kind,filename,mime_type,content
      ) INSERT INTO brand_kit_artwork (kit_id,kind,filename,mime_type,content,version_id)
      SELECT kit_id,kind,filename,mime_type,content,id FROM version
      ON CONFLICT (kit_id,kind) DO UPDATE SET filename=EXCLUDED.filename,mime_type=EXCLUDED.mime_type,
      content=EXCLUDED.content,version_id=EXCLUDED.version_id,updated_at=now() RETURNING kit_id`, [id,kit,kind,art.filename,art.mime,art.content]);
    if (!result.rowCount) throw new ProfileError('Active brand kit not found.', 404);
  }
  async artworkVersion(raw: string, rawKit: string, rawKind: string, rawVersion: string) {
    const id = this.id(raw), kit = this.id(rawKit), kind = this.kind(rawKind), version = this.id(rawVersion);
    const result = await this.pool.query<{ filename: string; mime_type: string; content: Buffer }>(`
      SELECT a.filename,a.mime_type,a.content FROM brand_kit_artwork_versions a JOIN brand_kits k ON k.id=a.kit_id
      WHERE k.user_id=$1 AND k.id=$2 AND a.kind=$3 AND a.id=$4`, [id,kit,kind,version]);
    if (!result.rows[0]) throw new ProfileError('Artwork version not found.', 404);
    return result.rows[0];
  }
}
