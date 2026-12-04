/* Only Bridges: the living parts. Bridge news and the monthly spotter challenge.

   News (live.sql): every three hours the cron reads Google News' public RSS search for the last day's English-language
   stories about bridges, keeps the ones whose headline is about a bridge and is a closure, collapse or strike, opening,
   demolition or repair, and files each under the famous bridge its headline names (fun/bridgle.json's 4,000 names).
   GET /news?kind=&page=&before=   the newest 40 (kind: closure|collapse|opening|demolition|repair; page: a bridge's page)
   /mod takes kind "news" (hide a story that isn't about a bridge).

   The spotter challenge: one theme a month, counted from the bridge passport (crossings added that month that fit it).
   GET /challenge                  this month's theme, days left, the top 25, and last month's winner */

const SITE = "https://onlybridges.tenshisystems.com/";
const KINDS = [
  ["collapse", /\b(collaps\w*|struck|strikes?|hit by|rammed|crash(es|ed)? into|washed (out|away)|falls? into|fell into)\b/i],
  ["demolition", /\b(demoli\w*|implo\w*|torn down|tear(ing)? down|dismantl\w*|knock(ed)? down)\b/i],
  ["opening", /\b(reopen\w*|re-open\w*)\b/i],
  ["closure", /\b(clos(ed|es|ure|ing)|shut( down)?|shuts|detour|lane restrictions?|weight limit|load limit|restricted|off.limits)\b/i],
  ["opening", /\b(opens?|opened|opening|ribbon|unveil\w*|inaugurat\w*|completed|debuts?)\b/i],
  ["repair", /\b(repair\w*|rehab\w*|replac\w*|renovat\w*|retrofit\w*|repaint\w*|inspection|construction|upgrade\w*|funding|grant)\b/i]];
const ABOUT = /\b(bridges?|viaducts?|overpass(es)?|footbridge|flyover)\b/i;
const NOT = /\b(bridge (the )?(gap|divide)|bridging|bridgerton|bridge loan|bridge(water|port|ton|end|stone)|brooklyn nets|card game|contract bridge|dental|music bridge|bridge over troubled|fib(re|er)|broadband|network|blockchain|crypto|token|bridge to (the )?future|bridge program|bridge year|bridge housing)\b/i;

export const THEMES = [
  { id: "truss", title: "Truss month", text: "Cross as many truss bridges as you can: the triangles that built the railways.", fit: (c) => /truss/i.test(c.kind) },
  { id: "arch", title: "Arch month", text: "Stone, concrete or steel: every arch bridge you cross counts.", fit: (c) => /arch/i.test(c.kind) },
  { id: "old", title: "Old timers", text: "Bridges built before 1930. The older the better, but each counts once.", fit: (c) => c.year > 0 && c.year < 1930 },
  { id: "movable", title: "Moving bridges", text: "Bascules, swing bridges and lift bridges: the ones that get out of the way.", fit: (c) => /movable|bascule|swing|lift/i.test(c.kind) },
  { id: "suspension", title: "Hanging by a thread", text: "Suspension and cable-stayed bridges.", fit: (c) => /suspension|cable/i.test(c.kind) },
  { id: "any", title: "The big count", text: "Every bridge counts. Get out and cross them.", fit: () => true },
  { id: "covered", title: "Covered bridges", text: "Find the wooden barns over the water.", fit: (c) => /covered/i.test(c.kind) },
  { id: "places", title: "Far and wide", text: "Bridges in as many different states and countries as you can: each new place scores.", fit: () => true, places: true }];
export function theme(t) {
  const d = new Date(t), m = d.getUTCFullYear() * 12 + d.getUTCMonth();
  return { ...THEMES[m % THEMES.length], start: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), end: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) };
}

let NAMES = null;
async function famous() {
  if (NAMES) return NAMES;
  const d = await (await fetch(SITE + "fun/bridgle.json", { cf: { cacheTtl: 86400, cacheEverything: true } })).json();
  // the longest names first, so "Sunshine Skyway Bridge" wins over "Skyway Bridge"; only distinctive names
  NAMES = d.pool.filter((p) => p[0].length >= 11 && /bridge|viaduct|crossing|span|causeway/i.test(p[0]) && !/^(the )?bridge\b|nowhere|^old bridge$|^new bridge$/i.test(p[0])).map((p) => [p[0].toLowerCase(), p[1], p[0]]).sort((a, b) => b[0].length - a[0].length);
  return NAMES;
}

// Google News' public RSS search: headlines, the outlet, the time, and a link through Google News to the story
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " " };
const unent = (t) => String(t || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&(#\d+|#x[0-9a-f]+|[a-z]+|#39);/gi, (m, e) => ENT[e] || (e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : m));
async function gnews(query, when) {
  const r = await fetch("https://news.google.com/rss/search?q=" + encodeURIComponent(query + " when:" + when) + "&hl=en-US&gl=US&ceid=US:en",
    { headers: { "User-Agent": "Mozilla/5.0 (compatible; OnlyBridgesNews/1.0; +https://onlybridges.tenshisystems.com/)" } });
  if (!r.ok) throw new Error("news search " + r.status);
  const xml = await r.text(), out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const it = m[1], g = (tag) => (it.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">")) || [, ""])[1];
    const src = it.match(/<source url="([^"]*)">([\s\S]*?)<\/source>/) || [, "", ""];
    let title = unent(g("title")).trim(); const outlet = unent(src[2]).trim();
    if (outlet && title.endsWith(" - " + outlet)) title = title.slice(0, -(outlet.length + 3));
    out.push({ url: unent(g("link")).trim(), title, domain: outlet || (src[1] || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, ""), t: Date.parse(g("pubDate")) || Date.now() });
  }
  return out;
}
const QUERIES = ['"bridge" closed', '"bridge" collapse', '"bridge" demolition', '"bridge" reopens', '"bridge" opens', '"bridge" repairs', '"bridge" struck', "viaduct", "overpass closed"];
export async function collectNews(env, seed) {
  let arts = [];
  for (const q of QUERIES) {
    for (let t = 0; t < 2; t++) { try { arts = arts.concat(await gnews(q, seed ? "7d" : "1d")); break; } catch (e) { await new Promise((ok) => setTimeout(ok, 3000)); } }
    await new Promise((ok) => setTimeout(ok, 1000));
  }
  const names = await famous(), seenTitles = new Set();
  let kept = 0;
  for (const a of arts) {
    const title = a.title.replace(/\s+/g, " ").trim(), key = title.toLowerCase();
    if (!a.url || title.length < 20 || seenTitles.has(key) || !ABOUT.test(title) || NOT.test(title)) continue;
    seenTitles.add(key);
    const k = KINDS.find((x) => x[1].test(title));
    if (!k) continue;
    const low = title.toLowerCase(), hit = names.find((n) => low.includes(n[0]));
    const dup = await env.DB.prepare("SELECT 1 AS x FROM news WHERE title = ? AND seen > ?").bind(title.slice(0, 300), Date.now() - 14 * 86400e3).first();
    if (dup) continue;
    const res = await env.DB.prepare("INSERT OR IGNORE INTO news (url, title, domain, country, kind, page, label, seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(a.url.slice(0, 700), title.slice(0, 300), a.domain.slice(0, 100), "", k[0], hit ? hit[1] : "", hit ? hit[2] : "", Math.min(a.t, Date.now())).run();
    kept += res.meta.changes || 0;
  }
  await env.DB.prepare("DELETE FROM news WHERE seen < ?").bind(Date.now() - 400 * 86400e3).run();
  return { seen: arts.length, kept };
}

export async function live(req, env, url, path, json, me, isMod) {
  if (req.method === "POST" && path === "/news/collect") {
    if (!isMod(req)) return json(req, { error: "Wrong moderator key." }, 403);
    return json(req, await collectNews(env, url.searchParams.get("seed") === "1"));
  }
  if (req.method === "GET" && path === "/news") {
    const kind = url.searchParams.get("kind") || "", page = url.searchParams.get("page") || "", before = parseInt(url.searchParams.get("before"), 10) || 0;
    const lim = Math.min(60, Math.max(1, parseInt(url.searchParams.get("limit"), 10) || 40));
    let q = "SELECT id, url, title, domain, country, kind, page, label, seen AS t FROM news WHERE hidden = 0", args = [];
    if (KINDS.some((x) => x[0] === kind)) { q += " AND kind = ?"; args.push(kind); }
    if (/^[a-z0-9-]+\.html$/.test(page)) { q += " AND page = ?"; args.push(page); }
    if (before) { q += " AND seen < ?"; args.push(before); }
    q += " ORDER BY seen DESC LIMIT " + lim;
    const r = await env.DB.prepare(q).bind(...args).all();
    const c = await env.DB.prepare("SELECT kind, COUNT(*) AS n FROM news WHERE hidden = 0 AND seen > ? GROUP BY kind").bind(Date.now() - 30 * 86400e3).all();
    return json(req, { news: r.results, month: c.results }, 200, { "Cache-Control": "public, max-age=300" });
  }
  if (req.method === "GET" && path === "/challenge") {
    const now = Date.now(), th = theme(now), prev = theme(th.start - 1);
    const board = async (t) => {
      const r = await env.DB.prepare("SELECT c.uid, u.name, (SELECT CASE WHEN EXISTS (SELECT 1 FROM forum_pics f WHERE f.id = u.avatar AND f.hidden = 0) THEN u.avatar ELSE 0 END) AS av, c.kind, c.year, c.place, c.bridge FROM crossings c JOIN users u ON u.id = c.uid WHERE u.hidden = 0 AND c.created >= ? AND c.created < ?")
        .bind(t.start, t.end).all();
      const by = {};
      for (const c of r.results) {
        if (!t.fit({ kind: c.kind || "", year: c.year || 0 })) continue;
        const b = by[c.uid] || (by[c.uid] = { uid: c.uid, name: c.name, av: c.av, n: 0, places: new Set() });
        b.n++; if (c.place) b.places.add(c.place);
      }
      return Object.values(by).map((b) => ({ uid: b.uid, name: b.name, av: b.av, score: t.places ? b.places.size : b.n, bridges: b.n })).sort((a, b) => b.score - a.score || b.bridges - a.bridges).slice(0, 25);
    };
    const [cur, last] = await Promise.all([board(th), board(prev)]);
    const u = await me(req, env);
    return json(req, { theme: { id: th.id, title: th.title, text: th.text, start: th.start, end: th.end, places: !!th.places }, board: cur, you: u ? cur.find((x) => x.uid === u.id) || null : null,
      last: { title: prev.title, winner: last[0] || null } }, 200, { "Cache-Control": "public, max-age=60" });
  }
  return null;
}
