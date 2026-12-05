-- Only Bridges: Adopt a Bridge (adopt.js). Apply: npx wrangler d1 execute onlybridges-wall --remote --file=adopt.sql
CREATE TABLE IF NOT EXISTS adoptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bridge TEXT NOT NULL,              -- bridge key: "Q…", "nbi:ST-…", "osm:w…"
  uid INTEGER NOT NULL,              -- the guardian (users.id)
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  lat REAL, lon REAL,
  place TEXT NOT NULL DEFAULT '',    -- state code for U.S. bridges, "@" + country code elsewhere
  kind TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL DEFAULT 0,
  cond TEXT NOT NULL DEFAULT '',     -- G, F or P when the bridge was adopted (U.S. inventory)
  nickname TEXT NOT NULL DEFAULT '', -- the guardian's own name for the bridge
  pledge TEXT NOT NULL DEFAULT '',   -- why they adopted it
  created INTEGER NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  UNIQUE (bridge, uid)
);
CREATE INDEX IF NOT EXISTS adoptions_uid ON adoptions (uid, created);
CREATE INDEX IF NOT EXISTS adoptions_created ON adoptions (created);
CREATE INDEX IF NOT EXISTS adoptions_place ON adoptions (place);
-- the guardians' logbook: visits, condition checks, clean-ups, stories and pictures
CREATE TABLE IF NOT EXISTS adopt_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bridge TEXT NOT NULL,
  uid INTEGER NOT NULL,
  kind TEXT NOT NULL,                -- visit, check, cleanup, story
  status TEXT NOT NULL DEFAULT '',   -- for checks: good, worn, attention, danger
  note TEXT NOT NULL DEFAULT '',
  pic INTEGER NOT NULL DEFAULT 0,    -- a forum picture (forum_pics.id) of the guardian's
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  thanks INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  who TEXT NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS adopt_log_bridge ON adopt_log (bridge, hidden, created);
CREATE INDEX IF NOT EXISTS adopt_log_uid ON adopt_log (uid, created);
CREATE INDEX IF NOT EXISTS adopt_log_created ON adopt_log (hidden, created);
CREATE TABLE IF NOT EXISTS adopt_thanks (
  log INTEGER NOT NULL,
  who TEXT NOT NULL,                 -- the visitor's hashed address
  PRIMARY KEY (log, who)
);
-- several photos per logbook entry (applied 2026-12-05)
ALTER TABLE adopt_log ADD COLUMN pics TEXT NOT NULL DEFAULT '';   -- comma-separated forum picture ids
