BEGIN;

-- Illustrative catalog and rates for local development. Replace with approved values.
INSERT INTO apparel_templates (sku, name, silhouette, fabric_gsm, minimum_order_quantity, base_price_usd)
VALUES ('SAMPLE-TEE', 'Sample T-shirt', 'T_SHIRT', 180, 10, 5.00)
ON CONFLICT (sku) DO NOTHING;

UPDATE apparel_templates SET fabric = COALESCE(fabric, 'Cotton jersey'),
  lead_time_days = COALESCE(lead_time_days, 14) WHERE sku = 'SAMPLE-TEE';

INSERT INTO template_sizes (template_id, size_code, sort_order, measurements_mm, base_price_usd)
SELECT t.id, s.size_code, s.sort_order, s.measurements_mm::jsonb, s.price
FROM apparel_templates t
CROSS JOIN (VALUES
  ('S',   1, '{"chest_width": 460, "length": 660}', 5.00),
  ('M',   2, '{"chest_width": 510, "length": 710}', 5.25),
  ('L',   3, '{"chest_width": 560, "length": 740}', 5.50),
  ('XL',  4, '{"chest_width": 610, "length": 760}', 5.75),
  ('XXL', 5, '{"chest_width": 660, "length": 790}', 6.00)
) AS s(size_code, sort_order, measurements_mm, price)
WHERE t.sku = 'SAMPLE-TEE'
ON CONFLICT (template_id, size_code) DO NOTHING;

-- Sample production boundaries, in millimeters.
INSERT INTO placement_zones (template_id, code, name, max_width_mm, max_height_mm, bleed_mm, geometry)
SELECT t.id, z.code, z.name, z.width, z.height, z.bleed,
  jsonb_build_object('view', z.view_name, 'xMm', z.x, 'yMm', z.y,
    'maxLogoWidthMm', z.width - 2 * z.bleed, 'maxLogoHeightMm', z.height - 2 * z.bleed)
FROM apparel_templates t CROSS JOIN (VALUES
  ('FRONT_CHEST', 'Front Chest', 'Front', 140, 110, 3, 190, 145),
  ('BACK', 'Back', 'Back', 190, 210, 4, 165, 145),
  ('LEFT_SLEEVE', 'Left Sleeve', 'Front', 52, 48, 3, 385, 120),
  ('RIGHT_SLEEVE', 'Right Sleeve', 'Front', 52, 48, 3, 83, 120),
  ('NECK_LABEL', 'Neck Label', 'Back', 74, 37, 2, 223, 85)
) AS z(code, name, view_name, width, height, bleed, x, y)
WHERE t.sku = 'SAMPLE-TEE'
ON CONFLICT (template_id, code) DO NOTHING;

INSERT INTO template_print_methods (template_id, code, name, max_colors, gradients)
SELECT t.id, m.code, m.name, m.max_colors, m.gradients
FROM apparel_templates t CROSS JOIN (VALUES
  ('SCREEN_PRINT', 'Screen Print', 3, false),
  ('EMBROIDERY', 'Embroidery', 6, false),
  ('SUBLIMATION', 'Sublimation', NULL::integer, true)
) AS m(code, name, max_colors, gradients)
WHERE t.sku = 'SAMPLE-TEE'
ON CONFLICT (template_id, code) DO NOTHING;

INSERT INTO fx_rates (currency, units_per_usd)
VALUES ('USD', 1), ('GBP', 0.80), ('EUR', 0.92), ('PKR', 280)
ON CONFLICT (currency) DO NOTHING;

COMMIT;
