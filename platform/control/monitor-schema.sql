-- 1.13.0: one row ('latest') with the newest monitoring snapshot written by scripts/platform-monitor.mjs.
CREATE TABLE IF NOT EXISTS platform_monitor (
 id TEXT PRIMARY KEY, collected_at INTEGER NOT NULL, snapshot_json TEXT NOT NULL
);
