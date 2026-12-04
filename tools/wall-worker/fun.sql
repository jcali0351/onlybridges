-- Only Bridges: Bridge Madness votes (fun.js). Apply: npx wrangler d1 execute onlybridges-wall --remote --file=fun.sql
CREATE TABLE IF NOT EXISTS bracket_votes (
  s INTEGER NOT NULL,      -- season
  r INTEGER NOT NULL,      -- round 0-5
  m INTEGER NOT NULL,      -- match in that round
  who TEXT NOT NULL,
  p INTEGER NOT NULL,      -- 0 the upper bridge, 1 the lower
  created INTEGER NOT NULL,
  PRIMARY KEY (s, r, m, who)
);
CREATE INDEX IF NOT EXISTS bracket_votes_s ON bracket_votes (s, r, m, p);
CREATE INDEX IF NOT EXISTS bracket_votes_who ON bracket_votes (who, created);
