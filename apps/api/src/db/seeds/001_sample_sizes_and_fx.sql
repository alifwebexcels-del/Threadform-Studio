BEGIN;

-- Illustrative catalog and rates for local development. Replace with approved values.
INSERT INTO apparel_templates (sku, name, silhouette, fabric_gsm, minimum_order_quantity, base_price_usd)
VALUES ('SAMPLE-TEE', 'Sample T-shirt', 'T_SHIRT', 180, 10, 5.00)
ON CONFLICT (sku) DO NOTHING;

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

INSERT INTO fx_rates (currency, units_per_usd)
VALUES ('USD', 1), ('GBP', 0.80), ('EUR', 0.92), ('PKR', 280)
ON CONFLICT (currency) DO NOTHING;

COMMIT;
