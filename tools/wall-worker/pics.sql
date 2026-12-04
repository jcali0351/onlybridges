-- Only Bridges: pictures in forum posts, and profile photos (same database as the wall).
-- Apply: npx wrangler d1 execute onlybridges-wall --remote --file=pics.sql   (the ALTER only once)
CREATE TABLE IF NOT EXISTS forum_pics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid INTEGER NOT NULL,
  w INTEGER NOT NULL DEFAULT 0,
  h INTEGER NOT NULL DEFAULT 0,
  data BLOB NOT NULL,
  thumb BLOB NOT NULL,
  created INTEGER NOT NULL,
  who TEXT NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS forum_pics_uid ON forum_pics (uid, created);
CREATE INDEX IF NOT EXISTS forum_pics_recent ON forum_pics (hidden, created);
ALTER TABLE users ADD COLUMN avatar INTEGER NOT NULL DEFAULT 0;   -- a forum_pics id of the user's own, or 0 for the letter
