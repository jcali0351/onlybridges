-- Only Bridges: visitors' bridge sounds and the "Bridge or not?" leaderboard (wow.js).
-- Apply: npx wrangler d1 execute onlybridges-wall --remote --file=wow.sql
CREATE TABLE IF NOT EXISTS sounds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  label TEXT NOT NULL DEFAULT '',    -- the bridge or place
  caption TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL,
  data BLOB NOT NULL,                -- up to 1 MB (about a minute of compressed audio)
  secs REAL NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  who TEXT NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sounds_recent ON sounds (hidden, created);
CREATE TABLE IF NOT EXISTS bornot (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,            -- correct answers out of 10
  ms INTEGER NOT NULL,               -- time taken
  created INTEGER NOT NULL,
  who TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bornot_rank ON bornot (created, score);
