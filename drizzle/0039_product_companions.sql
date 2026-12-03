CREATE TABLE IF NOT EXISTS product_companions (
  product_id INTEGER NOT NULL,
  companion_id INTEGER NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, companion_id)
);
