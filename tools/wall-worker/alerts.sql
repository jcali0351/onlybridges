-- Only Bridges: email alerts (Cloudflare D1, same database). Apply: npx wrangler d1 execute onlybridges-wall --remote --file=alerts.sql
CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  token TEXT NOT NULL UNIQUE,        -- in every link: confirm, manage, unsubscribe
  confirmed INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  last_sent INTEGER NOT NULL DEFAULT 0,
  who TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS follows (
  sub INTEGER NOT NULL,
  target TEXT NOT NULL,              -- a bridge key ("Q…", "nbi:ST-…", "osm:w…") or a county ("county:ST-001")
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL,
  PRIMARY KEY (sub, target)
);
CREATE INDEX IF NOT EXISTS follows_target ON follows (target);
-- what happened, for the weekly digest: new photos, forum threads and graffiti, and changed inspection ratings
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target TEXT NOT NULL,
  county TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL,                -- photo, thread, tag, condition
  text TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS events_target ON events (target, created);
CREATE INDEX IF NOT EXISTS events_county ON events (county, created);
CREATE INDEX IF NOT EXISTS events_created ON events (created);

-- follows.ok: 1 once the follow is confirmed (ALTER TABLE follows ADD COLUMN ok INTEGER NOT NULL DEFAULT 0, applied)
CREATE TABLE IF NOT EXISTS mail_log (created INTEGER NOT NULL, ok INTEGER NOT NULL);        -- every email sent, for the daily cap
CREATE INDEX IF NOT EXISTS mail_log_created ON mail_log (created);
CREATE TABLE IF NOT EXISTS mail_log_to (sub INTEGER NOT NULL, created INTEGER NOT NULL);    -- confirmation emails per address
CREATE INDEX IF NOT EXISTS mail_log_to_sub ON mail_log_to (sub, created);
