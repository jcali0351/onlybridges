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
-- the answer and pins (applied 2026-12-04)
ALTER TABLE threads ADD COLUMN solved INTEGER NOT NULL DEFAULT 0;   -- the post id chosen as the answer
ALTER TABLE threads ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
