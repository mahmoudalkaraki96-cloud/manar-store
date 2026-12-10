-- 1.11.0: licenses that the stores enforce, manual closing, and the history of both.
CREATE TABLE IF NOT EXISTS platform_store_control (
 store_id TEXT PRIMARY KEY REFERENCES platform_stores(id),
 closed INTEGER NOT NULL DEFAULT 0 CHECK(closed IN (0,1)),
 closed_note TEXT, closed_at INTEGER, closed_by TEXT,
 changed_at INTEGER NOT NULL,
 synced_hash TEXT, synced_at INTEGER, sync_error TEXT
);
CREATE TABLE IF NOT EXISTS platform_license_history (
 id TEXT PRIMARY KEY, store_id TEXT NOT NULL REFERENCES platform_stores(id),
 starts_on TEXT NOT NULL, expires_on TEXT NOT NULL, kind TEXT NOT NULL,
 actor TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS platform_license_history_store ON platform_license_history(store_id,created_at);
-- Stores that run without a license get one year from the day this version is installed.
INSERT OR IGNORE INTO platform_store_licenses(store_id,starts_on,expires_on,updated_at)
 SELECT id,date('now'),date('now','+1 year'),CAST(unixepoch()*1000 AS INTEGER) FROM platform_stores WHERE status='active';
INSERT OR IGNORE INTO platform_license_history(id,store_id,starts_on,expires_on,kind,actor,created_at)
 SELECT 'initial-'||store_id,store_id,starts_on,expires_on,'initial','platform',updated_at FROM platform_store_licenses;
INSERT OR IGNORE INTO platform_store_control(store_id,changed_at)
 SELECT id,CAST(unixepoch()*1000 AS INTEGER) FROM platform_stores;
