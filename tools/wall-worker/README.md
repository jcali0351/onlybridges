# Only Bridges graffiti and ratings (Cloudflare Worker + D1)

Every bridge page has a "Leave your mark" section: visitors spray a message (graffiti) on the bridge and rate it from 1 to 5 stars.
The page reads and writes through this Worker: https://onlybridges-wall.jcali0351.workers.dev (free plan).

## What it allows
- Graffiti: up to 140 characters and an optional name of 24, in one of eight paint colours. **Any words**, no word filter (the
  site owner's choice). **No links** (that is how spam works), and rate limits: 6 tags an hour per visitor, one per bridge every
  10 minutes, the same message at most 3 times a day, and a site-wide ceiling of 500 an hour.
- Reports: one per visitor per tag; a tag reported by 3 visitors is hidden automatically.
- Ratings: one per visitor per bridge; rating again replaces it.
- Visitors are not identified. Their address is salted and hashed (secret `SALT`) only to apply those limits.

## Bridge keys
`Q123` (Wikidata: famous pages and world records; U.S. inventory records that match a Wikidata bridge share it),
`nbi:ST-structure` (other U.S. inventory records), `osm:w123` (OpenStreetMap bridges).

## Deploy
From this folder: `npx wrangler deploy`. Database: `onlybridges-wall` (D1, binding `DB`), tables in `schema.sql`
(`npx wrangler d1 execute onlybridges-wall --remote --file=schema.sql`). Secret: `SALT`, set with `npx wrangler secret bulk <file.json>`
from a JSON file written without a byte-order mark (PowerShell's `>` adds one), then delete the file.

## Moderating
- See the newest tags: `npx wrangler d1 execute onlybridges-wall --remote --command "SELECT id, bridge, msg, name, reports, hidden FROM graffiti ORDER BY id DESC LIMIT 50"`
- Hide one: `... --command "UPDATE graffiti SET hidden = 1 WHERE id = 123"` (show again with `hidden = 0`)
- Delete one for good: `... --command "DELETE FROM graffiti WHERE id = 123"`
- Reported tags: `... --command "SELECT id, msg, reports FROM graffiti WHERE reports > 0 ORDER BY reports DESC"`
