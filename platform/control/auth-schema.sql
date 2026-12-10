-- 1.10.19: the console's own sign-in (username and password), next to Cloudflare Access until the owner removes it.
CREATE TABLE IF NOT EXISTS platform_console_owner (
 id INTEGER PRIMARY KEY CHECK (id=1), username TEXT NOT NULL, password_hash TEXT NOT NULL,
 salt TEXT NOT NULL, iterations INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS platform_console_sessions (
 token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS platform_console_sessions_expiry ON platform_console_sessions(expires_at);
CREATE TABLE IF NOT EXISTS platform_console_attempts (
 key TEXT PRIMARY KEY, failures INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
);
