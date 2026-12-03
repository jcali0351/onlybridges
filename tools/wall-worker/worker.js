/* Only Bridges: graffiti and ratings for every bridge (Cloudflare Worker + D1; see README.md).

   GET  /wall?b=<key>        a bridge's graffiti (newest 60 visible), its rating (average, count, 1-5 spread) and your own stars
   POST /graffiti            { b, label, url, msg, name, color, hp }  leave a tag (140 characters, any words, no links, rate limited)
   POST /rate                { b, label, url, stars }                  rate 1-5; a second rating from the same visitor replaces the first
   POST /report              { id }                                    one report per visitor; a tag with 3 reports is hidden
   GET  /recent              the newest tags across the site, with their bridges
   GET  /top                 the best-rated bridges (3 ratings or more) and the most-tagged ones

   Bridge keys: "Q123" (Wikidata), "nbi:ST-structure" (U.S. National Bridge Inventory), "osm:w123" (OpenStreetMap).
   No word filter: graffiti may say anything (the site owner's choice); links are refused because they are how spam works.
   Visitors are not identified: the address is only used, salted and hashed (secret SALT), to apply the rate limits and to keep
   one rating and one report per visitor. Moderation: see README.md (hide or delete a tag with wrangler d1 execute). */

const ORIGINS = ["https://onlybridges.tenshisystems.com"];
const COLORS = ["red", "blue", "yellow", "green", "pink", "white", "orange", "purple"];
const KEY = /^(Q\d{1,11}|nbi:[A-Z]{2}-[A-Za-z0-9 ._\-]{1,24}|osm:[wrn]\d{1,12})$/;
const URLISH = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|xyz|info|biz|ly|gg|me|co|tk|top|click|link|shop|app|site|online)\b|\bdiscord\.gg\b|t\.me\/)/i;

function cors(req) {
  const o = req.headers.get("Origin") || "";
  const ok = ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return { "Access-Control-Allow-Origin": ok ? o : ORIGINS[0], "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}
function json(req, body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, cors(req), extra) });
}
async function visitor(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "0";
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((env.SALT || "only-bridges") + "|" + ip));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const relUrl = (u) => /^[a-z0-9-]+\.html(\?[a-zA-Z0-9=&%._:-]*)?$/.test(u || "") ? u : "";

async function rating(env, b, who) {
  const r = await env.DB.prepare("SELECT stars, COUNT(*) AS n FROM ratings WHERE bridge = ? GROUP BY stars").bind(b).all();
  const dist = [0, 0, 0, 0, 0]; let n = 0, sum = 0;
  for (const x of r.results) { dist[x.stars - 1] = x.n; n += x.n; sum += x.n * x.stars; }
  const mine = who ? await env.DB.prepare("SELECT stars FROM ratings WHERE bridge = ? AND who = ?").bind(b, who).first() : null;
  return { avg: n ? Math.round(sum / n * 10) / 10 : 0, count: n, dist, mine: mine ? mine.stars : 0 };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    try {
      if (req.method === "GET" && path === "/wall") {
        const b = url.searchParams.get("b") || "";
        if (!KEY.test(b)) return json(req, { error: "bad bridge" }, 400);
        const who = await visitor(req, env);
        const g = await env.DB.prepare("SELECT id, msg, name, color, created AS t FROM graffiti WHERE bridge = ? AND hidden = 0 ORDER BY created DESC LIMIT 60").bind(b).all();
        const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM graffiti WHERE bridge = ? AND hidden = 0").bind(b).first();
        return json(req, { graffiti: g.results, total: total.n, rating: await rating(env, b, who) });
      }
      if (req.method === "GET" && path === "/recent") {
        const g = await env.DB.prepare("SELECT id, bridge, label, url, msg, name, color, created AS t FROM graffiti WHERE hidden = 0 ORDER BY created DESC LIMIT 40").all();
        return json(req, { graffiti: g.results }, 200, { "Cache-Control": "public, max-age=30" });
      }
      if (req.method === "GET" && path === "/top") {
        const best = await env.DB.prepare("SELECT bridge, MAX(label) AS label, MAX(url) AS url, ROUND(AVG(stars), 1) AS avg, COUNT(*) AS n FROM ratings GROUP BY bridge HAVING n >= 3 ORDER BY avg DESC, n DESC LIMIT 20").all();
        const tagged = await env.DB.prepare("SELECT bridge, MAX(label) AS label, MAX(url) AS url, COUNT(*) AS n FROM graffiti WHERE hidden = 0 GROUP BY bridge ORDER BY n DESC LIMIT 20").all();
        return json(req, { best: best.results, tagged: tagged.results }, 200, { "Cache-Control": "public, max-age=60" });
      }
      if (req.method !== "POST") return json(req, { error: "not found" }, 404);
      const body = await req.json().catch(() => ({}));
      const who = await visitor(req, env), now = Date.now();

      if (path === "/graffiti") {
        if (body.hp) return json(req, { ok: true });   // the hidden field only robots fill in
        const b = String(body.b || ""); if (!KEY.test(b)) return json(req, { error: "Unknown bridge." }, 400);
        const msg = clean(body.msg, 140), name = clean(body.name, 24), color = COLORS.includes(body.color) ? body.color : "red";
        if (msg.length < 2) return json(req, { error: "Write a message first." }, 400);
        if (URLISH.test(msg) || URLISH.test(name)) return json(req, { error: "Links are not allowed on the wall." }, 400);
        if (/(.)\1{9,}/.test(msg)) return json(req, { error: "That looks like spam." }, 400);
        const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM graffiti WHERE who = ? AND created > ?").bind(who, now - 3600e3).first();
        if (hour.n >= 6) return json(req, { error: "You've left a lot of tags this hour. Come back later." }, 429);
        const here = await env.DB.prepare("SELECT COUNT(*) AS n FROM graffiti WHERE who = ? AND bridge = ? AND created > ?").bind(who, b, now - 600e3).first();
        if (here.n >= 1) return json(req, { error: "You just tagged this bridge. Give it ten minutes." }, 429);
        const flood = await env.DB.prepare("SELECT COUNT(*) AS n FROM graffiti WHERE created > ?").bind(now - 3600e3).first();
        if (flood.n >= 500) return json(req, { error: "The wall is very busy right now. Try again soon." }, 503);
        const dup = await env.DB.prepare("SELECT COUNT(*) AS n FROM graffiti WHERE msg = ? AND created > ?").bind(msg, now - 86400e3).first();
        if (dup.n >= 3) return json(req, { error: "That exact message is already all over the wall." }, 429);
        const r = await env.DB.prepare("INSERT INTO graffiti (bridge, label, url, msg, name, color, created, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(b, clean(body.label, 90), relUrl(body.url), msg, name, color, now, who).run();
        return json(req, { ok: true, tag: { id: r.meta.last_row_id, msg, name, color, t: now } });
      }
      if (path === "/rate") {
        const b = String(body.b || ""), stars = parseInt(body.stars, 10);
        if (!KEY.test(b) || !(stars >= 1 && stars <= 5)) return json(req, { error: "Pick 1 to 5 stars." }, 400);
        const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM ratings WHERE who = ? AND created > ?").bind(who, now - 3600e3).first();
        if (hour.n >= 40) return json(req, { error: "That's a lot of ratings for one hour. Come back later." }, 429);
        await env.DB.prepare("INSERT INTO ratings (bridge, who, stars, label, url, created) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(bridge, who) DO UPDATE SET stars = excluded.stars, created = excluded.created")
          .bind(b, who, stars, clean(body.label, 90), relUrl(body.url), now).run();
        return json(req, { ok: true, rating: await rating(env, b, who) });
      }
      if (path === "/report") {
        const id = parseInt(body.id, 10); if (!(id > 0)) return json(req, { error: "Unknown tag." }, 400);
        const r = await env.DB.prepare("INSERT OR IGNORE INTO reports (id, who) VALUES (?, ?)").bind(id, who).run();
        if (r.meta.changes) await env.DB.prepare("UPDATE graffiti SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= 3 THEN 1 ELSE hidden END WHERE id = ?").bind(id).run();
        return json(req, { ok: true });
      }
      return json(req, { error: "not found" }, 404);
    } catch (e) {
      return json(req, { error: "Something went wrong. Try again." }, 500);
    }
  },
};
