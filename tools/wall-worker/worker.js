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

   Profiles, the forum and the bridge passport (social.sql). A profile is a name and a secret key the browser keeps
   (no password, no email), sent as the X-User-Key header:
   GET  /me                  the profile the key belongs to (signing in on another device with the recovery code)
   POST /me                  { name, bio, home }  create a profile (returns id and key once) or, with the key, update it
   GET  /u?id=<id>           a profile: name, bio, counts, photos, threads, posts and passport
   GET  /leaders             top photographers, travellers and posters
   GET  /forum?cat=&page=    threads, latest activity first (30 a page); &bridge=<key> for one bridge's threads
   GET  /forum/t?id=<id>     a thread and its replies
   POST /forum/thread        { cat, title, body, bridge, label, url }     (profile needed)
   POST /forum/reply         { id, body }                                  (profile needed)
   POST /cross               { bridge, label, url, lat, lon, kind, year, place, on }  add (on) or remove a bridge from your passport
   GET  /cross?bridge=<key>  how many travellers crossed it, and whether you did
   /flag and /mod also take kind "thread" and "post".
   Forum likes, edits, deletes and the replies inbox: forum2.js (forum2.sql).
   Adopt a Bridge: /adopt, /adopt/* (adopt.js, adopt.sql). The bridge shop: /store/* (store.js, store.sql).

   Pictures in forum posts and profile photos (pics.sql):
   POST /forum/pic           { img, thumb, w, h }   (profile needed) a picture for a post; returns its id, which the post's text
                             carries as [img:<id>]
   GET  /fp/<id>.jpg, /fp/<id>/t.jpg   the picture (1600 px) and its thumbnail (480 px)
   GET  /forum/pics          your own forum pictures, newest first (to pick a profile photo)
   POST /me                  also takes { avatar: <id of one of your forum pictures> | 0 }
   /mod takes kind "fpic"; a hidden picture stops being served, and a hidden profile photo falls back to the letter.

   Bridge keys: "Q123" (Wikidata), "nbi:ST-structure" (U.S. National Bridge Inventory), "osm:w123" (OpenStreetMap).
   No word filter: graffiti may say anything (the site owner's choice); links are refused because they are how spam works.
   Visitors are not identified: the address is only used, salted and hashed (secret SALT), to apply the rate limits and to keep
   one rating and one report per visitor. Moderation: see README.md (hide or delete a tag with wrangler d1 execute). */

import { alerts, digests, logEvent } from "./alerts.js";
import { fun } from "./fun.js";
import { share } from "./share.js";
import { live, collectNews } from "./live.js";
import { roads } from "./roads.js";
import { wow } from "./wow.js";
import { adopt } from "./adopt.js";
import { store } from "./store.js";
import { forum2 } from "./forum2.js";

const ORIGINS = ["https://onlybridges.tenshisystems.com"];
const COLORS = ["red", "blue", "yellow", "green", "pink", "white", "orange", "purple"];
const KEY = /^(Q\d{1,11}|nbi:[A-Z]{2}-[A-Za-z0-9 ._\-]{1,24}|osm:[wrn]\d{1,12})$/;
const JPEG = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
const MAXIMG = 1100000, MAXTHUMB = 120000;
function b64bytes(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function same(a, b) { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
const CATS = ["general", "spotting", "engineering", "history", "photography", "trips", "condition", "feedback"];
async function sha(s) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
async function me(req, env) {
  const k = req.headers.get("X-User-Key") || "";
  if (k.length < 20) return null;
  return await env.DB.prepare("SELECT id, name, bio, home, hidden, avatar FROM users WHERE keyhash = ?").bind(await sha(k)).first();
}
const AV = (u) => "(SELECT CASE WHEN EXISTS (SELECT 1 FROM forum_pics f WHERE f.id = " + u + ".avatar AND f.hidden = 0) THEN " + u + ".avatar ELSE 0 END)";
const URLISH = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|xyz|info|biz|ly|gg|me|co|tk|top|click|link|shop|app|site|online)\b|\bdiscord\.gg\b|t\.me\/)/i;

function cors(req) {
  const o = req.headers.get("Origin") || "";
  const ok = ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return { "Access-Control-Allow-Origin": ok ? o : ORIGINS[0], "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-Mod-Key, X-User-Key", "Vary": "Origin" };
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

const BOT_UA = /bot|crawl|spider|slurp|bingpreview|headless|lighthouse|bytespider|gptbot|claudebot|oai-searchbot|perplexitybot|ahrefs|semrush|mj12|petalbot|yandex|facebookexternalhit|applebot|amazonbot|meta-externalagent|duckduckbot|sogou|baiduspider|screaming frog|scrapy|python-requests|go-http-client/i;
const CACHEABLE_GET = new Set(["/wall", "/photos", "/adopt", "/cross", "/recent", "/top", "/photos/recent", "/news", "/leaders", "/challenge", "/sounds", "/strikes", "/lifts", "/bracket", "/bornot"]);

function botEmptyPayload(path) {
  if (path === "/wall") return { graffiti: [], total: 0, rating: { avg: 0, count: 0, dist: [0, 0, 0, 0, 0], mine: 0 } };
  if (path === "/photos" || path === "/photos/recent") return { photos: [] };
  if (path === "/adopt") return { guardians: [], log: [], mine: false };
  if (path === "/cross") return { count: 0, mine: false };
  if (path === "/news") return { news: [], items: [] };
  if (path === "/recent") return { graffiti: [] };
  if (path === "/top") return { best: [], tagged: [] };
  if (path === "/sounds") return { sounds: [] };
  if (path === "/leaders") return { photos: [], crossings: [], posts: [] };
  if (path === "/challenge") return { theme: null, entries: [] };
  return null;
}

export default {
  // 15:00 UTC: the alert digests; every three hours: the bridge news
  async scheduled(event, env, ctx) { ctx.waitUntil(event.cron === "0 15 * * *" ? digests(env) : collectNews(env)); },
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname;
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    const hasAuth = !!(req.headers.get("X-User-Key") || req.headers.get("X-Mod-Key"));
    const isCacheableGet = req.method === "GET" && !hasAuth && CACHEABLE_GET.has(path);
    if (isCacheableGet) {
      const ua = req.headers.get("User-Agent") || "";
      if (BOT_UA.test(ua)) {
        const empty = botEmptyPayload(path);
        if (empty) return json(req, empty, 200, { "Cache-Control": "public, max-age=86400", "X-OB-Guard": "bot-skip" });
      }
      const cacheKey = new Request("https://onlybridges-wall.cache" + path + url.search, { method: "GET" });
      const cached = await caches.default.match(cacheKey);
      if (cached) {
        const h = new Headers(cached.headers);
        for (const [k, v] of Object.entries(cors(req))) h.set(k, v);
        h.set("X-OB-Cache", "HIT");
        return new Response(cached.body, { status: cached.status, headers: h });
      }
      const resp = await this._handle(req, env, url, path);
      if (resp.status === 200) {
        const h = new Headers(resp.headers);
        h.set("Cache-Control", "public, max-age=300");
        h.set("X-OB-Cache", "MISS");
        const out = new Response(resp.body, { status: 200, headers: h });
        if (ctx && ctx.waitUntil) ctx.waitUntil(caches.default.put(cacheKey, out.clone()));
        return out;
      }
      return resp;
    }
    return this._handle(req, env, url, path);
  },
  async _handle(req, env, url, path) {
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
      if (path === "/sounds" || path === "/bornot" || /^\/snd\/\d+$/.test(path)) { const r = await wow(req, env, url, path, json, visitor, (q) => !!env.MODKEY && same(q.headers.get("X-Mod-Key") || "", env.MODKEY)); if (r) return r; }
      if (path === "/forum" || path === "/forum/t" || path === "/forum/newer" || path === "/forum/like" || path === "/forum/edit" || path === "/forum/delete" || path === "/forum/solve" || path === "/forum/pin" || path === "/forum/inbox") { const r = await forum2(req, env, url, path, { json, me, AV, isMod: (q) => !!env.MODKEY && same(q.headers.get("X-Mod-Key") || "", env.MODKEY) }); if (r) return r; }
      if (path.startsWith("/store/")) { const r = await store(req, env, url, path, { json, visitor, isMod: (q) => !!env.MODKEY && same(q.headers.get("X-Mod-Key") || "", env.MODKEY) }); if (r) return r; }
      if (path === "/adopt" || path.startsWith("/adopt/")) { const r = await adopt(req, env, url, path, { json, me, AV, clean, relUrl, URLISH, KEY, visitor, logEvent }); if (r) return r; }
      if (path === "/strikes" || path === "/lifts") { const r = await roads(req, env, url, path, json, visitor); if (r) return r; }
      if (path === "/news" || path === "/challenge" || path === "/news/collect") { const r = await live(req, env, url, path, json, me, (q) => !!env.MODKEY && same(q.headers.get("X-Mod-Key") || "", env.MODKEY)); if (r) return r; }
      if (path.startsWith("/s/") || path.startsWith("/card/") || path === "/shell") { const r = await share(req, env, url, path); if (r) return r; }
      if (path === "/bracket" || path === "/bracket/vote" || path === "/badge" || path === "/embed.js") { const r = await fun(req, env, url, path, json, visitor); if (r) return r; }
      if (path.startsWith("/alerts/")) { const r = await alerts(req, env, url, path, json, visitor, same); if (r) return r; }
      // ---- photos: reading
      const pm = path.match(/^\/p\/(\d+)(\/t)?\.jpg$/);
      if (req.method === "GET" && pm) {
        const row = await env.DB.prepare("SELECT " + (pm[2] ? "thumb" : "data") + " AS d, hidden FROM photos WHERE id = ?").bind(+pm[1]).first();
        if (!row || (row.hidden && !(env.MODKEY && same(req.headers.get("X-Mod-Key") || "", env.MODKEY)))) return new Response("Not found", { status: 404, headers: { "Access-Control-Allow-Origin": "*" } });
        return new Response(new Uint8Array(row.d), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" } });
      }
      const fm = path.match(/^\/fp\/(\d+)(\/t)?\.jpg$/);
      if (req.method === "GET" && fm) {
        const row = await env.DB.prepare("SELECT " + (fm[2] ? "thumb" : "data") + " AS d, hidden FROM forum_pics WHERE id = ?").bind(+fm[1]).first();
        if (!row || (row.hidden && !(env.MODKEY && same(req.headers.get("X-Mod-Key") || "", env.MODKEY)))) return new Response("Not found", { status: 404, headers: { "Access-Control-Allow-Origin": "*" } });
        return new Response(new Uint8Array(row.d), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400", "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" } });
      }
      if (req.method === "GET" && path === "/forum/pics") {
        const u = await me(req, env); if (!u) return json(req, { pics: [] });
        const r = await env.DB.prepare("SELECT id, w, h, created AS t FROM forum_pics WHERE uid = ? AND hidden = 0 ORDER BY created DESC LIMIT 60").bind(u.id).all();
        return json(req, { pics: r.results, avatar: u.avatar || 0 });
      }
      if (req.method === "GET" && path === "/photos") {
        const b = url.searchParams.get("b") || "";
        if (!KEY.test(b)) return json(req, { error: "bad bridge" }, 400);
        const who = await visitor(req, env);
        const r = await env.DB.prepare("SELECT p.id, p.name, p.uid, p.caption, p.w, p.h, p.likes, p.comments, p.created AS t, (SELECT 1 FROM photo_likes l WHERE l.photo = p.id AND l.who = ?) AS liked, (p.who = ?) AS mine FROM photos p WHERE p.bridge = ? AND p.hidden = 0 ORDER BY p.created DESC LIMIT 200").bind(who, who, b).all();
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
        const T = { photo: ["photos", "id, bridge, label, url, name, caption, created AS t, reports, hidden"], comment: ["photo_comments", "id, photo, name, msg, created AS t, reports, hidden"], tag: ["graffiti", "id, bridge, label, url, name, msg, created AS t, reports, hidden"],
          thread: ["threads", "id, cat, title, body AS msg, uid, (SELECT name FROM users WHERE users.id = threads.uid) AS name, created AS t, reports, hidden"],
          post: ["posts", "id, thread, body AS msg, uid, (SELECT name FROM users WHERE users.id = posts.uid) AS name, created AS t, reports, hidden"],
          user: ["users", "id, name, bio AS msg, created AS t, 0 AS reports, hidden"],
          news: ["news", "id, title AS msg, domain AS name, url, label, kind AS bridge, seen AS created, seen AS t, 0 AS reports, hidden"],
          adoption: ["adoptions", "id, bridge, label, url, (SELECT name FROM users WHERE users.id = adoptions.uid) AS name, pledge AS msg, created AS t, reports, hidden"],
          adoptlog: ["adopt_log", "id, bridge, label, url, (SELECT name FROM users WHERE users.id = adopt_log.uid) AS name, kind || ': ' || note AS msg, created AS t, reports, hidden"],
          sound: ["sounds", "id, label, caption AS msg, name, created AS t, reports, hidden"],
          strike: ["strikes", "id, label, url, kind AS bridge, note AS msg, name, created AS t, reports, hidden"],
          fpic: ["forum_pics", "id, uid, (SELECT name FROM users WHERE users.id = forum_pics.uid) AS name, '' AS msg, created AS t, reports, hidden"] };
        if (req.method === "GET") {
          const k = T[url.searchParams.get("kind")] || T.photo, only = url.searchParams.get("only");
          const where = only === "reported" && url.searchParams.get("kind") !== "user" ? "WHERE reports > 0" : only === "hidden" ? "WHERE hidden = 1" : "";
          const r = await env.DB.prepare("SELECT " + k[1] + " FROM " + k[0] + " " + where + " ORDER BY created DESC LIMIT 100").all();
          return json(req, { items: r.results });
        }
        const body = await req.json().catch(() => ({})), k = T[body.kind], id = parseInt(body.id, 10);
        if (!k || !(id > 0)) return json(req, { error: "Pick something to moderate." }, 400);
        if (body.action === "delete" && body.kind === "thread") await env.DB.prepare("DELETE FROM posts WHERE thread = ?").bind(id).run();
        if (body.kind === "post") { const t = await env.DB.prepare("SELECT thread FROM posts WHERE id = ?").bind(id).first(); if (t) body._thread = t.thread; }
        if (body.action === "delete") {
          await env.DB.prepare("DELETE FROM " + k[0] + " WHERE id = ?").bind(id).run();
          if (body.kind === "photo") { await env.DB.prepare("DELETE FROM photo_comments WHERE photo = ?").bind(id).run(); await env.DB.prepare("DELETE FROM photo_likes WHERE photo = ?").bind(id).run(); }
        } else if (body.kind === "user") await env.DB.prepare("UPDATE users SET hidden = ? WHERE id = ?").bind(body.action === "hide" ? 1 : 0, id).run();
        else await env.DB.prepare("UPDATE " + k[0] + " SET hidden = ?, reports = CASE WHEN ? = 0 THEN 0 ELSE reports END WHERE id = ?").bind(body.action === "hide" ? 1 : 0, body.action === "hide" ? 1 : 0, id).run();
        if (body.kind === "comment") { const c = await env.DB.prepare("SELECT photo FROM photo_comments WHERE id = ?").bind(id).first(); if (c) await env.DB.prepare("UPDATE photos SET comments = (SELECT COUNT(*) FROM photo_comments WHERE photo = ? AND hidden = 0) WHERE id = ?").bind(c.photo, c.photo).run(); }
        if (body._thread) await env.DB.prepare("UPDATE threads SET replies = (SELECT COUNT(*) FROM posts WHERE thread = ? AND hidden = 0) WHERE id = ?").bind(body._thread, body._thread).run();
        return json(req, { ok: true });
      }
      // ---- profiles, forum, passport: reading
      if (req.method === "GET" && path === "/u") {
        const id = parseInt(url.searchParams.get("id"), 10);
        const u = await env.DB.prepare("SELECT id, name, bio, home, created AS t, " + AV("users") + " AS av FROM users WHERE id = ? AND hidden = 0").bind(id).first();
        if (!u) return json(req, { error: "No such traveller." }, 404);
        const [ph, th, po, cr] = await env.DB.batch([
          env.DB.prepare("SELECT id, bridge, label, url, caption, likes, comments, created AS t FROM photos WHERE uid = ? AND hidden = 0 ORDER BY created DESC LIMIT 60").bind(id),
          env.DB.prepare("SELECT id, cat, title, replies, created AS t FROM threads WHERE uid = ? AND hidden = 0 ORDER BY created DESC LIMIT 30").bind(id),
          env.DB.prepare("SELECT p.id, p.thread, substr(p.body, 1, 200) AS body, t.title, p.created AS t FROM posts p JOIN threads t ON t.id = p.thread WHERE p.uid = ? AND p.hidden = 0 AND t.hidden = 0 ORDER BY p.created DESC LIMIT 30").bind(id),
          env.DB.prepare("SELECT bridge, label, url, lat, lon, kind, year, place, created AS t FROM crossings WHERE uid = ? ORDER BY created DESC").bind(id)]);
        return json(req, { user: u, photos: ph.results, threads: th.results, posts: po.results, crossings: cr.results });
      }
      if (req.method === "GET" && path === "/me") {
        const u = await me(req, env);
        return u ? json(req, { id: u.id, name: u.name, bio: u.bio, home: u.home, av: u.avatar || 0 }) : json(req, { error: "That recovery code doesn't match a profile." }, 404);
      }
      if (req.method === "GET" && path === "/leaders") {
        const [a, b, c] = await env.DB.batch([
          env.DB.prepare("SELECT u.id, u.name, " + AV("u") + " AS av, COUNT(*) AS n, SUM(p.likes) AS likes FROM photos p JOIN users u ON u.id = p.uid WHERE p.hidden = 0 AND u.hidden = 0 GROUP BY u.id ORDER BY n DESC LIMIT 15"),
          env.DB.prepare("SELECT u.id, u.name, " + AV("u") + " AS av, COUNT(*) AS n FROM crossings c JOIN users u ON u.id = c.uid WHERE u.hidden = 0 GROUP BY u.id ORDER BY n DESC LIMIT 15"),
          env.DB.prepare("SELECT u.id, u.name, " + AV("u") + " AS av, COUNT(*) AS n FROM posts p JOIN users u ON u.id = p.uid WHERE p.hidden = 0 AND u.hidden = 0 GROUP BY u.id ORDER BY n DESC LIMIT 15")]);
        return json(req, { photographers: a.results, travellers: b.results, posters: c.results }, 200, { "Cache-Control": "public, max-age=60" });
      }
      if (req.method === "GET" && path === "/forum") {
        const cat = url.searchParams.get("cat") || "", br = url.searchParams.get("bridge") || "", page = Math.max(0, parseInt(url.searchParams.get("page"), 10) || 0);
        let q = "SELECT t.id, t.cat, t.title, substr(t.body, 1, 220) AS body, t.uid, u.name, " + AV("u") + " AS av, t.bridge, t.label, t.url, t.created AS t, t.last, t.replies, t.views FROM threads t JOIN users u ON u.id = t.uid WHERE t.hidden = 0", args = [];
        if (CATS.includes(cat)) { q += " AND t.cat = ?"; args.push(cat); }
        if (KEY.test(br)) { q += " AND t.bridge = ?"; args.push(br); }
        q += " ORDER BY t.last DESC LIMIT 31 OFFSET ?"; args.push(page * 30);
        const r = await env.DB.prepare(q).bind(...args).all();
        const counts = await env.DB.prepare("SELECT cat, COUNT(*) AS n, SUM(replies) AS r, MAX(last) AS last FROM threads WHERE hidden = 0 GROUP BY cat").all();
        return json(req, { threads: r.results.slice(0, 30), more: r.results.length > 30, cats: counts.results });
      }
      if (req.method === "GET" && path === "/forum/t") {
        const id = parseInt(url.searchParams.get("id"), 10);
        const t = await env.DB.prepare("SELECT t.id, t.cat, t.title, t.body, t.uid, u.name, " + AV("u") + " AS av, t.bridge, t.label, t.url, t.created AS t, t.replies, t.views, t.likes, t.edited FROM threads t JOIN users u ON u.id = t.uid WHERE t.id = ? AND t.hidden = 0").bind(id).first();
        if (!t) return json(req, { error: "That thread is gone." }, 404);
        const p = await env.DB.prepare("SELECT p.id, p.body, p.uid, u.name, " + AV("u") + " AS av, p.created AS t, p.likes, p.edited FROM posts p JOIN users u ON u.id = p.uid WHERE p.thread = ? AND p.hidden = 0 ORDER BY p.created ASC LIMIT 500").bind(id).all();
        await env.DB.prepare("UPDATE threads SET views = views + 1 WHERE id = ?").bind(id).run();
        const viewer = await me(req, env);
        const liked = viewer ? (await env.DB.prepare("SELECT kind, id FROM forum_likes WHERE uid = ? AND ((kind = 'thread' AND id = ?) OR (kind = 'post' AND id IN (SELECT id FROM posts WHERE thread = ?)))").bind(viewer.id, id, id).all()).results.map((x) => x.kind[0] + x.id) : [];
        return json(req, { thread: t, posts: p.results, liked });
      }
      if (req.method === "GET" && path === "/cross") {
        const b = url.searchParams.get("bridge") || ""; if (!KEY.test(b)) return json(req, { error: "bad bridge" }, 400);
        const u = await me(req, env);
        const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM crossings WHERE bridge = ?").bind(b).first();
        const mine = u ? await env.DB.prepare("SELECT 1 AS x FROM crossings WHERE uid = ? AND bridge = ?").bind(u.id, b).first() : null;
        return json(req, { n: n.n, mine: !!mine });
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
        await logEvent(env, b, "tag", "New graffiti: “" + msg + "”" + (name ? " by " + name : ""), clean(body.label, 90), (relUrl(body.url) || "") + "#graffiti");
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
      // ---- profiles, forum, passport: writing
      if (path === "/me") {
        const name = clean(body.name, 30), bio = clean(body.bio, 300), home = clean(body.home, 60);
        if (name.length < 2) return json(req, { error: "Pick a name of at least two letters." }, 400);
        if (URLISH.test(name) || URLISH.test(bio) || URLISH.test(home)) return json(req, { error: "Links are not allowed in profiles." }, 400);
        const u = await me(req, env);
        if (u) {
          let av = u.avatar || 0;
          if (body.avatar !== undefined) {
            const want = parseInt(body.avatar, 10) || 0;
            if (want && !(await env.DB.prepare("SELECT 1 AS x FROM forum_pics WHERE id = ? AND uid = ? AND hidden = 0").bind(want, u.id).first())) return json(req, { error: "Pick one of your own pictures." }, 400);
            av = want;
          }
          await env.DB.prepare("UPDATE users SET name = ?, bio = ?, home = ?, avatar = ? WHERE id = ?").bind(name, bio, home, av, u.id).run();
          return json(req, { ok: true, id: u.id, name, av });
        }
        const day = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE who = ? AND created > ?").bind(who, now - 86400e3).first();
        if (day.n >= 5) return json(req, { error: "Too many new profiles from here today." }, 429);
        const key = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
        const r = await env.DB.prepare("INSERT INTO users (keyhash, name, bio, home, created, who) VALUES (?, ?, ?, ?, ?, ?)").bind(await sha(key), name, bio, home, now, who).run();
        return json(req, { ok: true, id: r.meta.last_row_id, key, name });
      }
      if (path === "/forum/thread" || path === "/forum/reply" || path === "/cross" || path === "/forum/pic") {
        const u = await me(req, env);
        if (!u) return json(req, { error: "Make a profile first (just a name)." }, 401);
        if (u.hidden) return json(req, { error: "This profile has been paused by a moderator." }, 403);
        if (path === "/forum/pic") {
          const mi = JPEG.exec(String(body.img || "")), mt = JPEG.exec(String(body.thumb || ""));
          if (!mi || !mt) return json(req, { error: "That picture couldn't be read. Try a JPEG or PNG photo." }, 400);
          const img = b64bytes(mi[1]), th = b64bytes(mt[1]);
          if (img.length > MAXIMG || th.length > MAXTHUMB) return json(req, { error: "That picture is too large." }, 413);
          if (img[0] !== 0xff || img[1] !== 0xd8 || th[0] !== 0xff || th[1] !== 0xd8) return json(req, { error: "That picture couldn't be read." }, 400);
          const [hr, dy, fl] = await env.DB.batch([env.DB.prepare("SELECT COUNT(*) AS n FROM forum_pics WHERE uid = ? AND created > ?").bind(u.id, now - 3600e3),
            env.DB.prepare("SELECT COUNT(*) AS n FROM forum_pics WHERE who = ? AND created > ?").bind(who, now - 86400e3), env.DB.prepare("SELECT COUNT(*) AS n FROM forum_pics WHERE created > ?").bind(now - 3600e3)]);
          if (hr.results[0].n >= 20) return json(req, { error: "You've added a lot of pictures this hour. Come back later." }, 429);
          if (dy.results[0].n >= 60) return json(req, { error: "That's today's limit of pictures. Come back tomorrow." }, 429);
          if (fl.results[0].n >= 400) return json(req, { error: "Lots of pictures are arriving right now. Try again soon." }, 503);
          const w = Math.min(4000, Math.max(1, parseInt(body.w, 10) || 1)), h = Math.min(4000, Math.max(1, parseInt(body.h, 10) || 1));
          const r = await env.DB.prepare("INSERT INTO forum_pics (uid, w, h, data, thumb, created, who) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(u.id, w, h, img, th, now, who).run();
          return json(req, { ok: true, id: r.meta.last_row_id, w, h });
        }
        if (path === "/cross") {
          const b = String(body.b || body.bridge || ""); if (!KEY.test(b)) return json(req, { error: "Unknown bridge." }, 400);
          if (body.on === false) await env.DB.prepare("DELETE FROM crossings WHERE uid = ? AND bridge = ?").bind(u.id, b).run();
          else {
            const lat = +body.lat, lon = +body.lon;
            await env.DB.prepare("INSERT OR REPLACE INTO crossings (uid, bridge, label, url, lat, lon, kind, year, place, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
              .bind(u.id, b, clean(body.label, 90), relUrl(body.url), isFinite(lat) ? lat : null, isFinite(lon) ? lon : null, clean(body.kind, 30), parseInt(body.year, 10) || 0, clean(body.place, 4), now).run();
          }
          const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM crossings WHERE bridge = ?").bind(b).first();
          return json(req, { ok: true, mine: body.on !== false, n: n.n });
        }
        const text = String(body.body || "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, 8000);
        if (text.length < 2) return json(req, { error: "Write something first." }, 400);
        const hour = await env.DB.batch([env.DB.prepare("SELECT COUNT(*) AS n FROM threads WHERE who = ? AND created > ?").bind(who, now - 3600e3), env.DB.prepare("SELECT COUNT(*) AS n FROM posts WHERE who = ? AND created > ?").bind(who, now - 3600e3)]);
        if (hour[0].results[0].n + hour[1].results[0].n >= 40) return json(req, { error: "You've posted a lot this hour. Come back later." }, 429);
        if ((text.match(/https?:\/\//g) || []).length > 3) return json(req, { error: "That's a lot of links for one post." }, 400);
        if (path === "/forum/thread") {
          const title = clean(body.title, 140), cat = CATS.includes(body.cat) ? body.cat : "general", b = KEY.test(String(body.bridge || "")) ? body.bridge : "";
          if (title.length < 4) return json(req, { error: "Give the thread a title." }, 400);
          if (hour[0].results[0].n >= 6) return json(req, { error: "You've started a lot of threads this hour." }, 429);
          const r = await env.DB.prepare("INSERT INTO threads (cat, title, body, uid, bridge, label, url, created, last, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(cat, title, text, u.id, b, b ? clean(body.label, 90) : "", b ? relUrl(body.url) : "", now, now, who).run();
          if (b) await logEvent(env, b, "thread", "New forum thread: " + title + " (by " + u.name + ")", clean(body.label, 90), "forum.html?t=" + r.meta.last_row_id);
          return json(req, { ok: true, id: r.meta.last_row_id });
        }
        const id = parseInt(body.id, 10), t = id > 0 ? await env.DB.prepare("SELECT id FROM threads WHERE id = ? AND hidden = 0").bind(id).first() : null;
        if (!t) return json(req, { error: "That thread is gone." }, 404);
        const r = await env.DB.prepare("INSERT INTO posts (thread, body, uid, created, who) VALUES (?, ?, ?, ?, ?)").bind(id, text, u.id, now, who).run();
        await env.DB.prepare("UPDATE threads SET replies = replies + 1, last = ? WHERE id = ?").bind(now, id).run();
        return json(req, { ok: true, post: { id: r.meta.last_row_id, body: text, uid: u.id, name: u.name, av: u.avatar || 0, t: now } });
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
        const pu = await me(req, env);
        const r = await env.DB.prepare("INSERT INTO photos (bridge, label, url, name, caption, w, h, data, thumb, created, who, uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(b, clean(body.label, 90), relUrl(body.url), pu ? pu.name : name, caption, w, h, img, th, now, who, pu ? pu.id : 0).run();
        await logEvent(env, b, "photo", "New visitor photo" + (caption ? ": " + caption : "") + (pu || name ? " by " + (pu ? pu.name : name) : ""), clean(body.label, 90), (relUrl(body.url) || "") + "#photos");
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
        const kind = ["comment", "thread", "post"].includes(body.kind) ? body.kind : "photo", id = parseInt(body.id, 10); if (!(id > 0)) return json(req, { error: "Unknown item." }, 400);
        const r = await env.DB.prepare("INSERT OR IGNORE INTO photo_reports (kind, id, who) VALUES (?, ?, ?)").bind(kind, id, who).run();
        if (r.meta.changes) await env.DB.prepare("UPDATE " + { photo: "photos", comment: "photo_comments", thread: "threads", post: "posts" }[kind] + " SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= 3 THEN 1 ELSE hidden END WHERE id = ?").bind(id).run();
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
