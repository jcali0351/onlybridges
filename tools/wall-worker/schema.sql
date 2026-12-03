-- Only Bridges: graffiti and ratings (Cloudflare D1). Apply: npx wrangler d1 execute onlybridges-wall --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS graffiti (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bridge TEXT NOT NULL,          -- "Q123", "nbi:ST-structure" or "osm:w123"
  label TEXT NOT NULL DEFAULT '', -- the bridge's name, for the site-wide feed
  url TEXT NOT NULL DEFAULT '',   -- its page on Only Bridges, relative
  msg TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'red',
  created INTEGER NOT NULL,
  who TEXT NOT NULL,             -- salted hash of the visitor's address, for rate limits only
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS graffiti_bridge ON graffiti (bridge, hidden, created);
CREATE INDEX IF NOT EXISTS graffiti_recent ON graffiti (hidden, created);
CREATE INDEX IF NOT EXISTS graffiti_who ON graffiti (who, created);
CREATE TABLE IF NOT EXISTS ratings (
  bridge TEXT NOT NULL,
  who TEXT NOT NULL,
  stars INTEGER NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL,
  PRIMARY KEY (bridge, who)
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER NOT NULL,
  who TEXT NOT NULL,
  PRIMARY KEY (id, who)
);
