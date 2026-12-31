CREATE TABLE IF NOT EXISTS tg_rooms (id TEXT PRIMARY KEY, creator TEXT NOT NULL, citizen TEXT NOT NULL, rescue TEXT NOT NULL, expires INTEGER NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS tg_incidents (id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES tg_rooms(id) ON DELETE CASCADE, request_id TEXT NOT NULL, city TEXT NOT NULL, hazard TEXT NOT NULL, people INTEGER NOT NULL, severity INTEGER NOT NULL, state TEXT NOT NULL, team TEXT, version INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL, last_event TEXT NOT NULL, UNIQUE(room,request_id));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tg_incident_room ON tg_incidents(room, state);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS tg_events (id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES tg_rooms(id) ON DELETE CASCADE, incident TEXT NOT NULL REFERENCES tg_incidents(id) ON DELETE CASCADE, role TEXT NOT NULL, action TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tg_event_room ON tg_events(room, created);
