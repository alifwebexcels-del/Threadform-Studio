BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS contact_email text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS contact_phone text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS company_name text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_currency text NOT NULL DEFAULT 'USD';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_preferred_currency_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_preferred_currency_check CHECK (preferred_currency IN ('USD','GBP','EUR','PKR'));
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS brand_kits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users(id),
  name text NOT NULL,
  swatches jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_default boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS brand_kits_one_default ON brand_kits(user_id) WHERE is_default AND NOT archived;
CREATE INDEX IF NOT EXISTS brand_kits_user_idx ON brand_kits(user_id);
CREATE TABLE IF NOT EXISTS brand_kit_artwork_versions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kit_id bigint NOT NULL REFERENCES brand_kits(id),
  kind text NOT NULL CHECK (kind IN ('LOGO','NECK_LABEL')),
  filename text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/png','image/svg+xml')),
  content bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS brand_kit_artwork (
  kit_id bigint NOT NULL REFERENCES brand_kits(id),
  kind text NOT NULL CHECK (kind IN ('LOGO','NECK_LABEL')),
  filename text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/png','image/svg+xml')),
  content bytea NOT NULL,
  version_id bigint REFERENCES brand_kit_artwork_versions(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kit_id, kind)
);
ALTER TABLE brand_kit_artwork ADD COLUMN IF NOT EXISTS version_id bigint REFERENCES brand_kit_artwork_versions(id);
COMMIT;
