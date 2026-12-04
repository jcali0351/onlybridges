-- Only Bridges: profiles, the forum and the bridge passport (Cloudflare D1, same database as the wall).
-- Apply: npx wrangler d1 execute onlybridges-wall --remote --file=social.sql   (photos.uid: run the ALTER once)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  keyhash TEXT NOT NULL UNIQUE,     -- SHA-256 of the secret key kept in the visitor's browser (no passwords, no email)
  name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  home TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL,
  who TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS threads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cat TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  uid INTEGER NOT NULL,
  bridge TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL,
  last INTEGER NOT NULL,
  replies INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  who TEXT NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS threads_cat ON threads (hidden, cat, last);
CREATE INDEX IF NOT EXISTS threads_last ON threads (hidden, last);
CREATE INDEX IF NOT EXISTS threads_uid ON threads (uid, created);
CREATE INDEX IF NOT EXISTS threads_bridge ON threads (bridge, hidden);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread INTEGER NOT NULL,
  body TEXT NOT NULL,
  uid INTEGER NOT NULL,
  created INTEGER NOT NULL,
  who TEXT NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS posts_thread ON posts (thread, hidden, created);
CREATE INDEX IF NOT EXISTS posts_uid ON posts (uid, created);
CREATE TABLE IF NOT EXISTS crossings (
  uid INTEGER NOT NULL,
  bridge TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  lat REAL, lon REAL,
  kind TEXT NOT NULL DEFAULT '',     -- the bridge type (Truss, Arch, Covered…)
  year INTEGER NOT NULL DEFAULT 0,
  place TEXT NOT NULL DEFAULT '',    -- state code for U.S. bridges, country code elsewhere
  created INTEGER NOT NULL,
  PRIMARY KEY (uid, bridge)
);
CREATE INDEX IF NOT EXISTS crossings_bridge ON crossings (bridge);
