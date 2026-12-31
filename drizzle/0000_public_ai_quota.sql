CREATE TABLE IF NOT EXISTS tg_ai_quota (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tg_ai_quota_expiration ON tg_ai_quota(expires);
