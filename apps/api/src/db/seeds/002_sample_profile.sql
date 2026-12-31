BEGIN;
INSERT INTO users (email, display_name, contact_email, company_name, preferred_currency)
VALUES ('sample.customer@example.test', 'Sample Customer', 'sample.customer@example.test', 'Sample Studio', 'USD')
ON CONFLICT (email) DO NOTHING;
INSERT INTO brand_kits (user_id, name, swatches, is_default)
SELECT u.id, 'Sample Studio', '[{"name":"Forest","pantone":"PANTONE 343 C","hex":"#006341"}]'::jsonb, true
FROM users u WHERE u.email='sample.customer@example.test'
  AND NOT EXISTS (SELECT 1 FROM brand_kits k WHERE k.user_id=u.id)
ON CONFLICT DO NOTHING;
COMMIT;
