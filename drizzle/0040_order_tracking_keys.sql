CREATE TABLE IF NOT EXISTS order_tracking_keys (
  order_id INTEGER PRIMARY KEY,
  tracking_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
