BEGIN;

CREATE TABLE IF NOT EXISTS template_print_methods (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  template_id bigint NOT NULL REFERENCES apparel_templates(id),
  code text NOT NULL,
  name text NOT NULL,
  max_colors integer CHECK (max_colors > 0),
  gradients boolean NOT NULL DEFAULT false,
  UNIQUE (template_id, code)
);

INSERT INTO template_print_methods (template_id, code, name, max_colors, gradients)
SELECT t.id, m.code, m.name, m.max_colors, m.gradients
FROM apparel_templates t CROSS JOIN (VALUES
  ('SCREEN_PRINT', 'Screen Print', 3, false),
  ('EMBROIDERY', 'Embroidery', 6, false),
  ('SUBLIMATION', 'Sublimation', NULL::integer, true)
) AS m(code, name, max_colors, gradients)
ON CONFLICT (template_id, code) DO NOTHING;

COMMIT;
