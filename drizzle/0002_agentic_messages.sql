CREATE TABLE IF NOT EXISTS tg_messages (id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES tg_rooms(id) ON DELETE CASCADE, incident TEXT NOT NULL REFERENCES tg_incidents(id) ON DELETE CASCADE, role TEXT NOT NULL, text TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(room,id));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tg_message_room ON tg_messages(room,incident,created);
