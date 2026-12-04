-- Only Bridges: bridge news (live.js). Apply: npx wrangler d1 execute onlybridges-wall --remote --file=live.sql
CREATE TABLE IF NOT EXISTS news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL,              -- closure, collapse, opening, demolition, repair
  page TEXT NOT NULL DEFAULT '',   -- a famous bridge's page when the headline names it
  label TEXT NOT NULL DEFAULT '',
  seen INTEGER NOT NULL,           -- when the news source first saw it (ms)
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS news_seen ON news (hidden, seen);
CREATE INDEX IF NOT EXISTS news_kind ON news (hidden, kind, seen);
CREATE INDEX IF NOT EXISTS news_page ON news (page, hidden, seen);
