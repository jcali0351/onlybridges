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

-- visitor photos (the gallery on every bridge page): the picture and its thumbnail are stored here, resized in the
-- visitor's browser (1600 px and 480 px JPEG), so no other storage is needed
CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bridge TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  w INTEGER NOT NULL DEFAULT 0,
  h INTEGER NOT NULL DEFAULT 0,
  data BLOB NOT NULL,
  thumb BLOB NOT NULL,
  created INTEGER NOT NULL,
  who TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS photos_bridge ON photos (bridge, hidden, created);
CREATE INDEX IF NOT EXISTS photos_recent ON photos (hidden, created);
CREATE INDEX IF NOT EXISTS photos_who ON photos (who, created);
CREATE TABLE IF NOT EXISTS photo_likes (photo INTEGER NOT NULL, who TEXT NOT NULL, PRIMARY KEY (photo, who));
CREATE TABLE IF NOT EXISTS photo_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  photo INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  msg TEXT NOT NULL,
  created INTEGER NOT NULL,
  who TEXT NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS photo_comments_photo ON photo_comments (photo, hidden, created);
CREATE INDEX IF NOT EXISTS photo_comments_who ON photo_comments (who, created);
CREATE TABLE IF NOT EXISTS photo_reports (kind TEXT NOT NULL, id INTEGER NOT NULL, who TEXT NOT NULL, PRIMARY KEY (kind, id, who));
