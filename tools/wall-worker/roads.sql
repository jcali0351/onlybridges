-- Only Bridges: bridge strikes reported by visitors, and drawbridge up/down reports (roads.js).
-- Apply: npx wrangler d1 execute onlybridges-wall --remote --file=roads.sql
CREATE TABLE IF NOT EXISTS strikes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bridge TEXT NOT NULL DEFAULT '',   -- "ST-structure", "osm:way/123" or "" (a spot on the map)
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  kind TEXT NOT NULL,                -- truck, bus, rv, boat, flood, fire, other
  happened TEXT NOT NULL DEFAULT '', -- YYYY-MM-DD
  note TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL,
  who TEXT NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS strikes_recent ON strikes (hidden, created);
CREATE INDEX IF NOT EXISTS strikes_bridge ON strikes (bridge, hidden);
CREATE TABLE IF NOT EXISTS lifts (
  bridge TEXT NOT NULL,              -- "ST-structure"
  up INTEGER NOT NULL,               -- 1 up (open to boats), 0 down (open to traffic)
  created INTEGER NOT NULL,
  who TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lifts_bridge ON lifts (bridge, created);
