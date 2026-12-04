-- Only Bridges: the AI bridge guide's question log, for its rate limits (guide.js).
-- Apply: npx wrangler d1 execute onlybridges-wall --remote --file=guide.sql
CREATE TABLE IF NOT EXISTS guide_log (who TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS guide_log_who ON guide_log (who, created);
CREATE INDEX IF NOT EXISTS guide_log_created ON guide_log (created);
