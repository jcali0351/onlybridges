/* Only Bridges: graffiti and ratings for every bridge (Cloudflare Worker + D1; see README.md).

   GET  /wall?b=<key>        a bridge's graffiti (newest 60 visible), its rating (average, count, 1-5 spread) and your own stars
   POST /graffiti            { b, label, url, msg, name, color, hp }  leave a tag (140 characters, any words, no links, rate limited)
   POST /rate                { b, label, url, stars }                  rate 1-5; a second rating from the same visitor replaces the first
   POST /report              { id }                                    one report per visitor; a tag with 3 reports is hidden
   GET  /recent              the newest tags across the site, with their bridges
   GET  /top                 the best-rated bridges (3 ratings or more) and the most-tagged ones

   Visitor photos (the gallery on every bridge page, like a social feed):
   GET  /photos?b=<key>      a bridge's photos, newest first: id, name, caption, size, likes, comments, whether you liked it
   GET  /photos/recent       the newest photos across the site
   GET  /p/<id>.jpg, /p/<id>/t.jpg   the picture (1600 px) and its thumbnail (480 px), cached for a year
   GET  /comments?p=<id>     a photo's comments
   POST /photo               { b, label, url, name, caption, img, thumb, w, h, hp }  img/thumb: JPEG data URLs resized in the browser
   POST /like                { id }                 like or unlike a photo
   POST /comment             { id, name, msg }      comment on a photo (500 characters, no links)
   POST /flag                { kind: "photo"|"comment", id }   one report per visitor; 3 reports hide it
   Moderation (secret MODKEY, sent as the X-Mod-Key header; the site's mod.html page):
   GET  /mod/list?kind=photo|comment|tag&only=reported|hidden|all   newest 100
   POST /mod                 { kind, id, action: "hide"|"show"|"delete" }

   Bridge keys: "Q123" (Wikidata), "nbi:ST-structure" (U.S. National Bridge Inventory), "osm:w123" (OpenStreetMap).
   No word filter: graffiti may say anything (the site owner's choice); links are refused because they are how spam works.
   Visitors are not identified: the address is only used, salted and hashed (secret SALT), to apply the rate limits and to keep
   one rating and one report per visitor. Moderation: see README.md (hide or delete a tag with wrangler d1 execute). */

const ORIGINS = ["https://onlybridges.tenshisystems.com"];
const COLORS = ["red", "blue", "yellow", "green", "pink", "white", "orange", "purple"];
const KEY = /^(Q\d{1,11}|nbi:[A-Z]{2}-[A-Za-z0-9 ._\-]{1,24}|osm:[wrn]\d{1,12})$/;
const JPEG = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
const MAXIMG = 1100000, MAXTHUMB = 120000;
function b64bytes(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function same(a, b) { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
const URLISH = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|xyz|info|biz|ly|gg|me|co|tk|top|click|link|shop|app|site|online)\b|\bdiscord\.gg\b|t\.me\/)/i;

function cors(req) {
  const o = req.headers.get("Origin") || "";
  const ok = ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return { "Access-Control-Allow-Origin": ok ? o : ORIGINS[0], "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-Mod-Key", "Vary": "Origin" };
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
      // ---- photos: reading
      const pm = path.match(/^\/p\/(\d+)(\/t)?\.jpg$/);
      if (req.method === "GET" && pm) {
        const row = await env.DB.prepare("SELECT " + (pm[2] ? "thumb" : "data") + " AS d, hidden FROM photos WHERE id = ?").bind(+pm[1]).first();
        if (!row || (row.hidden && !(env.MODKEY && same(req.headers.get("X-Mod-Key") || "", env.MODKEY)))) return new Response("Not found", { status: 404, headers: { "Access-Control-Allow-Origin": "*" } });
        return new Response(new Uint8Array(row.d), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" } });
      }
      if (req.method === "GET" && path === "/photos") {
        const b = url.searchParams.get("b") || "";
        if (!KEY.test(b)) return json(req, { error: "bad bridge" }, 400);
        const who = await visitor(req, env);
        const r = await env.DB.prepare("SELECT p.id, p.name, p.caption, p.w, p.h, p.likes, p.comments, p.created AS t, (SELECT 1 FROM photo_likes l WHERE l.photo = p.id AND l.who = ?) AS liked, (p.who = ?) AS mine FROM photos p WHERE p.bridge = ? AND p.hidden = 0 ORDER BY p.created DESC LIMIT 200").bind(who, who, b).all();
        return json(req, { photos: r.results });
      }
      if (req.method === "GET" && path === "/photos/recent") {
        const r = await env.DB.prepare("SELECT id, bridge, label, url, name, caption, w, h, likes, comments, created AS t FROM photos WHERE hidden = 0 ORDER BY created DESC LIMIT 48").all();
        return json(req, { photos: r.results }, 200, { "Cache-Control": "public, max-age=30" });
      }
      if (req.method === "GET" && path === "/comments") {
        const id = parseInt(url.searchParams.get("p"), 10);
        const r = await env.DB.prepare("SELECT id, name, msg, created AS t FROM photo_comments WHERE photo = ? AND hidden = 0 ORDER BY created ASC LIMIT 300").bind(id).all();
        return json(req, { comments: r.results });
      }
      // ---- moderation
      if (path === "/mod/list" || path === "/mod") {
        if (!env.MODKEY || !same(req.headers.get("X-Mod-Key") || "", env.MODKEY)) return json(req, { error: "Wrong moderator key." }, 403);
        const T = { photo: ["photos", "id, bridge, label, url, name, caption, created AS t, reports, hidden"], comment: ["photo_comments", "id, photo, name, msg, created AS t, reports, hidden"], tag: ["graffiti", "id, bridge, label, url, name, msg, created AS t, reports, hidden"] };
        if (req.method === "GET") {
          const k = T[url.searchParams.get("kind")] || T.photo, only = url.searchParams.get("only");
          const where = only === "reported" ? "WHERE reports > 0" : only === "hidden" ? "WHERE hidden = 1" : "";
          const r = await env.DB.prepare("SELECT " + k[1] + " FROM " + k[0] + " " + where + " ORDER BY created DESC LIMIT 100").all();
          return json(req, { items: r.results });
        }
        const body = await req.json().catch(() => ({})), k = T[body.kind], id = parseInt(body.id, 10);
        if (!k || !(id > 0)) return json(req, { error: "Pick something to moderate." }, 400);
        if (body.action === "delete") {
          await env.DB.prepare("DELETE FROM " + k[0] + " WHERE id = ?").bind(id).run();
          if (body.kind === "photo") { await env.DB.prepare("DELETE FROM photo_comments WHERE photo = ?").bind(id).run(); await env.DB.prepare("DELETE FROM photo_likes WHERE photo = ?").bind(id).run(); }
        } else await env.DB.prepare("UPDATE " + k[0] + " SET hidden = ?, reports = CASE WHEN ? = 0 THEN 0 ELSE reports END WHERE id = ?").bind(body.action === "hide" ? 1 : 0, body.action === "hide" ? 1 : 0, id).run();
        if (body.kind === "comment") { const c = await env.DB.prepare("SELECT photo FROM photo_comments WHERE id = ?").bind(id).first(); if (c) await env.DB.prepare("UPDATE photos SET comments = (SELECT COUNT(*) FROM photo_comments WHERE photo = ? AND hidden = 0) WHERE id = ?").bind(c.photo, c.photo).run(); }
        return json(req, { ok: true });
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
      // ---- photos: posting, liking, commenting, reporting
      if (path === "/photo") {
        if (body.hp) return json(req, { ok: true });
        const b = String(body.b || ""); if (!KEY.test(b)) return json(req, { error: "Unknown bridge." }, 400);
        const mi = JPEG.exec(String(body.img || "")), mt = JPEG.exec(String(body.thumb || ""));
        if (!mi || !mt) return json(req, { error: "That picture couldn't be read. Try a JPEG or PNG photo." }, 400);
        const img = b64bytes(mi[1]), th = b64bytes(mt[1]);
        if (img.length > MAXIMG || th.length > MAXTHUMB) return json(req, { error: "That picture is too large." }, 413);
        if (img[0] !== 0xff || img[1] !== 0xd8 || th[0] !== 0xff || th[1] !== 0xd8) return json(req, { error: "That picture couldn't be read." }, 400);
        const name = clean(body.name, 30), caption = clean(body.caption, 300);
        if (URLISH.test(caption) || URLISH.test(name)) return json(req, { error: "Links are not allowed in captions." }, 400);
        const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE who = ? AND created > ?").bind(who, now - 3600e3).first();
        if (hour.n >= 12) return json(req, { error: "You've shared a lot of photos this hour. Come back later." }, 429);
        const day = await env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE who = ? AND created > ?").bind(who, now - 86400e3).first();
        if (day.n >= 40) return json(req, { error: "That's today's limit of photos. Come back tomorrow." }, 429);
        const flood = await env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE created > ?").bind(now - 3600e3).first();
        if (flood.n >= 300) return json(req, { error: "Lots of photos are arriving right now. Try again soon." }, 503);
        const w = Math.min(4000, Math.max(1, parseInt(body.w, 10) || 1)), h = Math.min(4000, Math.max(1, parseInt(body.h, 10) || 1));
        const r = await env.DB.prepare("INSERT INTO photos (bridge, label, url, name, caption, w, h, data, thumb, created, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(b, clean(body.label, 90), relUrl(body.url), name, caption, w, h, img, th, now, who).run();
        return json(req, { ok: true, photo: { id: r.meta.last_row_id, name, caption, w, h, likes: 0, comments: 0, t: now, liked: null, mine: 1 } });
      }
      if (path === "/like") {
        const id = parseInt(body.id, 10); if (!(id > 0)) return json(req, { error: "Unknown photo." }, 400);
        const had = await env.DB.prepare("SELECT 1 AS x FROM photo_likes WHERE photo = ? AND who = ?").bind(id, who).first();
        if (had) await env.DB.prepare("DELETE FROM photo_likes WHERE photo = ? AND who = ?").bind(id, who).run();
        else await env.DB.prepare("INSERT OR IGNORE INTO photo_likes (photo, who) VALUES (?, ?)").bind(id, who).run();
        await env.DB.prepare("UPDATE photos SET likes = (SELECT COUNT(*) FROM photo_likes WHERE photo = ?) WHERE id = ?").bind(id, id).run();
        const p = await env.DB.prepare("SELECT likes FROM photos WHERE id = ?").bind(id).first();
        return json(req, { ok: true, liked: !had, likes: p ? p.likes : 0 });
      }
      if (path === "/comment") {
        if (body.hp) return json(req, { ok: true });
        const id = parseInt(body.id, 10), msg = clean(body.msg, 500), name = clean(body.name, 30);
        const p = id > 0 ? await env.DB.prepare("SELECT id FROM photos WHERE id = ? AND hidden = 0").bind(id).first() : null;
        if (!p) return json(req, { error: "That photo is gone." }, 404);
        if (msg.length < 1) return json(req, { error: "Write a comment first." }, 400);
        if (URLISH.test(msg) || URLISH.test(name)) return json(req, { error: "Links are not allowed in comments." }, 400);
        const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM photo_comments WHERE who = ? AND created > ?").bind(who, now - 3600e3).first();
        if (hour.n >= 30) return json(req, { error: "You've commented a lot this hour. Come back later." }, 429);
        const r = await env.DB.prepare("INSERT INTO photo_comments (photo, name, msg, created, who) VALUES (?, ?, ?, ?, ?)").bind(id, name, msg, now, who).run();
        await env.DB.prepare("UPDATE photos SET comments = comments + 1 WHERE id = ?").bind(id).run();
        return json(req, { ok: true, comment: { id: r.meta.last_row_id, name, msg, t: now } });
      }
      if (path === "/flag") {
        const kind = body.kind === "comment" ? "comment" : "photo", id = parseInt(body.id, 10); if (!(id > 0)) return json(req, { error: "Unknown item." }, 400);
        const r = await env.DB.prepare("INSERT OR IGNORE INTO photo_reports (kind, id, who) VALUES (?, ?, ?)").bind(kind, id, who).run();
        if (r.meta.changes) await env.DB.prepare("UPDATE " + (kind === "photo" ? "photos" : "photo_comments") + " SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= 3 THEN 1 ELSE hidden END WHERE id = ?").bind(id).run();
        return json(req, { ok: true });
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
