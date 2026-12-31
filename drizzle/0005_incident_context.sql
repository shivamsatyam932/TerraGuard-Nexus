CREATE TABLE IF NOT EXISTS tg_incident_context (
 incident TEXT PRIMARY KEY REFERENCES tg_incidents(id) ON DELETE CASCADE,
 location_label TEXT,
 confirmed_at INTEGER,
 model_consent INTEGER NOT NULL DEFAULT 0,
 reported_facts TEXT NOT NULL
);
