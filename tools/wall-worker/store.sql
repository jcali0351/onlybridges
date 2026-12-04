-- Only Bridges: the bridge shop (store.js). Apply: npx wrangler d1 execute onlybridges-wall --remote --file=store.sql
CREATE TABLE IF NOT EXISTS store_orders (
  id TEXT PRIMARY KEY,               -- "OB-" + 8 hex characters, shown to the customer
  token TEXT NOT NULL,               -- in the customer's order link
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  status TEXT NOT NULL,              -- pending (at Stripe), paid, review (draft at Printful), production, hold, shipped, failed, canceled, expired
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  addr TEXT NOT NULL,                -- the delivery address as Printful wants it (JSON)
  items TEXT NOT NULL,               -- [{ p, v, s, q, b, price, title, label, art }] priced by the Worker (JSON)
  subtotal INTEGER NOT NULL,         -- cents
  shipping INTEGER NOT NULL,
  tax INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  ship_id TEXT NOT NULL,             -- Printful's shipping method (STANDARD, …)
  ship_name TEXT NOT NULL DEFAULT '',
  stripe_session TEXT NOT NULL DEFAULT '',
  stripe_pi TEXT NOT NULL DEFAULT '',
  printful_id TEXT NOT NULL DEFAULT '',
  printful_status TEXT NOT NULL DEFAULT '',
  tracking TEXT NOT NULL DEFAULT '[]',
  error TEXT NOT NULL DEFAULT '',
  who TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS store_orders_created ON store_orders (created);
CREATE INDEX IF NOT EXISTS store_orders_session ON store_orders (stripe_session);
CREATE TABLE IF NOT EXISTS store_hits (who TEXT NOT NULL, t INTEGER NOT NULL);   -- quotes and checkouts, for the rate limit
CREATE INDEX IF NOT EXISTS store_hits_who ON store_hits (who, t);
