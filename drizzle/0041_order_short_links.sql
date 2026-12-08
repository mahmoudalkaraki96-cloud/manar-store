CREATE TABLE IF NOT EXISTS order_short_links (
  order_id INTEGER PRIMARY KEY,
  short_code TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
