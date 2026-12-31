BEGIN;
CREATE TABLE IF NOT EXISTS studio_designs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  template_id bigint NOT NULL REFERENCES apparel_templates(id),
  name text NOT NULL,
  garment_color text NOT NULL,
  artwork jsonb NOT NULL,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS studio_designs_template_idx ON studio_designs(template_id);
COMMIT;
