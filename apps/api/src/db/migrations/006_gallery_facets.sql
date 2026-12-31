BEGIN;
ALTER TABLE apparel_templates ADD COLUMN IF NOT EXISTS fabric text;
ALTER TABLE apparel_templates ADD COLUMN IF NOT EXISTS lead_time_days integer;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'apparel_template_lead_time_positive') THEN
    ALTER TABLE apparel_templates ADD CONSTRAINT apparel_template_lead_time_positive
      CHECK (lead_time_days IS NULL OR lead_time_days > 0);
  END IF;
END $$;
COMMIT;
