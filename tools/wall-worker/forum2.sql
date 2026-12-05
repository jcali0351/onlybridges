-- Only Bridges: forum likes and edits (forum2.js). Apply once: npx wrangler d1 execute onlybridges-wall --remote --file=forum2.sql
ALTER TABLE threads ADD COLUMN likes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE threads ADD COLUMN edited INTEGER NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN likes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN edited INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS forum_likes (
  kind TEXT NOT NULL,                -- thread or post
  id INTEGER NOT NULL,
  uid INTEGER NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (kind, id, uid)
);
