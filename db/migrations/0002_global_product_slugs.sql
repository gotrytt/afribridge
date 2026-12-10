-- Public product detail routes use a globally unique slug.
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_organization_id_slug_key;
CREATE UNIQUE INDEX IF NOT EXISTS products_slug_unique_idx ON products(slug);
