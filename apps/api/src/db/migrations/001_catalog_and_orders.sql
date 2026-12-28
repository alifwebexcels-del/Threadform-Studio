BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  role text NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  account_status text NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'DEACTIVATED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS apparel_templates (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku text NOT NULL UNIQUE,
  name text NOT NULL,
  silhouette text NOT NULL,
  fabric_gsm integer NOT NULL CHECK (fabric_gsm > 0),
  minimum_order_quantity integer NOT NULL CHECK (minimum_order_quantity > 0),
  base_price_usd numeric(14, 4) NOT NULL CHECK (base_price_usd >= 0),
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS placement_zones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  template_id bigint NOT NULL REFERENCES apparel_templates(id),
  code text NOT NULL,
  name text NOT NULL,
  max_width_mm numeric(10, 3) NOT NULL CHECK (max_width_mm > 0),
  max_height_mm numeric(10, 3) NOT NULL CHECK (max_height_mm > 0),
  bleed_mm numeric(10, 3) NOT NULL DEFAULT 0 CHECK (bleed_mm >= 0),
  geometry jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (template_id, code)
);

CREATE TABLE IF NOT EXISTS template_sizes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  template_id bigint NOT NULL REFERENCES apparel_templates(id),
  size_code text NOT NULL,
  sort_order integer NOT NULL,
  measurements_mm jsonb NOT NULL DEFAULT '{}'::jsonb,
  base_price_usd numeric(14, 4) NOT NULL CHECK (base_price_usd >= 0),
  UNIQUE (template_id, size_code)
);

CREATE TABLE IF NOT EXISTS addons (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  template_id bigint NOT NULL REFERENCES apparel_templates(id),
  code text NOT NULL,
  name text NOT NULL,
  price_usd numeric(14, 4) NOT NULL CHECK (price_usd >= 0),
  active boolean NOT NULL DEFAULT true,
  UNIQUE (template_id, code)
);

CREATE TABLE IF NOT EXISTS fx_rates (
  currency text PRIMARY KEY CHECK (currency IN ('USD', 'GBP', 'EUR', 'PKR')),
  units_per_usd numeric(20, 8) NOT NULL CHECK (units_per_usd > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS designs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users(id),
  template_id bigint NOT NULL REFERENCES apparel_templates(id),
  name text NOT NULL,
  vector_state jsonb NOT NULL,
  cloned_from_id bigint REFERENCES designs(id),
  color_mode text NOT NULL CHECK (color_mode IN ('PANTONE_SOLID_COATED', 'CMYK', 'RGB')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_number text NOT NULL UNIQUE,
  user_id bigint NOT NULL REFERENCES users(id),
  design_id bigint NOT NULL REFERENCES designs(id),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN (
    'PENDING', 'AWAITING_PAYMENT_CONFIRMATION', 'PROOF_SENT', 'CUTTING',
    'PRINTING_STITCHING', 'QUALITY_CHECK', 'SHIPPED', 'COMPLETED', 'REJECTED'
  )),
  size_quantities jsonb NOT NULL,
  currency text NOT NULL REFERENCES fx_rates(currency),
  fx_units_per_usd numeric(20, 8) NOT NULL CHECK (fx_units_per_usd > 0),
  total_amount numeric(16, 4) NOT NULL CHECK (total_amount >= 0),
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'REJECTED' OR nullif(btrim(rejection_reason), '') IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS order_snapshots (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES orders(id),
  revision integer NOT NULL CHECK (revision > 0),
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, revision)
);

CREATE INDEX IF NOT EXISTS designs_user_id_idx ON designs(user_id);
CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders(user_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status);

COMMIT;
