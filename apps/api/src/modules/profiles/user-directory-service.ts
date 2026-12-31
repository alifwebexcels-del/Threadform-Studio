import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { parseProfile, ProfileError } from './profile-domain.js';

@Injectable()
export class UserDirectoryService implements OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });

  async onModuleDestroy() {
    await this.pool.end();
  }

  private id(value: string) {
    if (!/^[1-9]\d{0,17}$/.test(value)) throw new ProfileError('Record not found.', 404);
    return value;
  }

  private readonly columns = `id::text, display_name AS "displayName", email,
    contact_email AS "contactEmail", contact_phone AS phone, company_name AS company,
    preferred_currency AS currency, profile_archived_at AS "archivedAt", created_at AS "createdAt"`;

  async list() {
    return (await this.pool.query(`SELECT ${this.columns} FROM users ORDER BY display_name, id`)).rows;
  }

  async update(raw: string, body: unknown) {
    const id = this.id(raw);
    const profile = parseProfile(body);
    const result = await this.pool.query(`UPDATE users SET display_name=$2, contact_email=$3,
      contact_phone=$4, company_name=$5, preferred_currency=$6, updated_at=now()
      WHERE id=$1 RETURNING ${this.columns}`,
    [id, profile.displayName, profile.contactEmail, profile.phone, profile.company, profile.currency]);
    if (!result.rows[0]) throw new ProfileError('Record not found.', 404);
    return result.rows[0];
  }

  async archive(raw: string, archived: unknown) {
    const id = this.id(raw);
    if (typeof archived !== 'boolean') throw new ProfileError('Choose an archive state.');
    const result = await this.pool.query(`UPDATE users SET
      profile_archived_at=CASE WHEN $2 THEN COALESCE(profile_archived_at, now()) ELSE NULL END,
      updated_at=now() WHERE id=$1 RETURNING ${this.columns}`, [id, archived]);
    if (!result.rows[0]) throw new ProfileError('Record not found.', 404);
    return result.rows[0];
  }
}
