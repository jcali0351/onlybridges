/* Only Bridges: Bridge Madness votes and the embeddable condition badge (imported by worker.js; tables in fun.sql).

   Bridge Madness runs in seasons of 21 days from SEASON0: six rounds of three days (64 → 32 → 16 → 8 → 4 → 2 → champion),
   then three days to admire the champion. The field and the seeding are drawn by the page (cms/fun.js) from fun/bracket.json;
   the server only keeps one vote per visitor per match, and only for the round that is open.
   GET  /bracket?s=<season>     vote counts [{r, m, p, n}], your own votes, and which season and round are open now
   POST /bracket/vote           { s, r, m, p }   p = 0 (top) or 1 (bottom); a second vote in the same match replaces the first

   The badge: any page can show a U.S. bridge's current rating, linking back to its record.
     <script src="https://onlybridges-wall.jcali0351.workers.dev/embed.js" data-bridge="DE-2304C304" async></script>
   GET  /badge?id=ST-number     { name, place, year, cond, low, insp, url } from the site's own inventory shards, cached a day
   GET  /embed.js               the script: draws the badge in a shadow root where the script tag sits */

const SITE = "https://onlybridges.tenshisystems.com/";
export const SEASON0 = Date.UTC(2026, 11, 3);   // Thursday 3 December 2026
const DAY = 86400e3, ROUND_DAYS = 3, SEASON_DAYS = 21, ROUNDS = 6;
export function nowRound(t) {
  const d = Math.floor((t - SEASON0) / DAY);
  if (d < 0) return { s: 0, r: -1, starts: SEASON0 };
  const s = Math.floor(d / SEASON_DAYS) + 1, inS = d % SEASON_DAYS, r = Math.floor(inS / ROUND_DAYS);
  return { s, r: r < ROUNDS ? r : -1, ends: SEASON0 + ((s - 1) * SEASON_DAYS + (r + 1) * ROUND_DAYS) * DAY, next: SEASON0 + s * SEASON_DAYS * DAY };
}
const STATES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR VI".split(" "));
const COND = { G: "Good", F: "Fair", P: "Poor" };

export async function fun(req, env, url, path, json, visitor, ctx) {
  const now = Date.now();
  if (req.method === "GET" && path === "/bracket") {
    const cur = nowRound(now), s = parseInt(url.searchParams.get("s"), 10) || cur.s, who = await visitor(req, env);
    const [c, mine] = await env.DB.batch([
      env.DB.prepare("SELECT r, m, p, COUNT(*) AS n FROM bracket_votes WHERE s = ? GROUP BY r, m, p").bind(s),
      env.DB.prepare("SELECT r, m, p FROM bracket_votes WHERE s = ? AND who = ?").bind(s, who)]);
    return json(req, { season: s, now: cur, counts: c.results, mine: mine.results });
  }
  if (req.method === "POST" && path === "/bracket/vote") {
    const b = await req.json().catch(() => ({})), cur = nowRound(now);
    const s = parseInt(b.s, 10), r = parseInt(b.r, 10), m = parseInt(b.m, 10), p = parseInt(b.p, 10);
    if (s !== cur.s || r !== cur.r || cur.r < 0) return json(req, { error: "Voting for that round is closed." }, 400);
    if (!(m >= 0 && m < (32 >> r)) || (p !== 0 && p !== 1)) return json(req, { error: "Unknown match." }, 400);
    const who = await visitor(req, env);
    const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM bracket_votes WHERE who = ? AND created > ?").bind(who, now - 3600e3).first();
    if (hour.n >= 120) return json(req, { error: "That's a lot of votes. Take a breather." }, 429);
    await env.DB.prepare("INSERT INTO bracket_votes (s, r, m, who, p, created) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(s, r, m, who) DO UPDATE SET p = excluded.p, created = excluded.created")
      .bind(s, r, m, who, p, now).run();
    const n = await env.DB.prepare("SELECT p, COUNT(*) AS n FROM bracket_votes WHERE s = ? AND r = ? AND m = ? GROUP BY p").bind(s, r, m).all();
    return json(req, { ok: true, counts: n.results });
  }
  if (req.method === "GET" && path === "/badge") {
    const id = url.searchParams.get("id") || "", st = id.slice(0, 2), sn = id.slice(3);
    if (!STATES.has(st) || id[2] !== "-" || !/^[A-Za-z0-9 ._\-]{1,24}$/.test(sn)) return json(req, { error: "Unknown bridge." }, 400, { "Access-Control-Allow-Origin": "*" });
    let h = 0; for (let i = 0; i < sn.length; i++) h = (h * 31 + sn.charCodeAt(i)) % 8;
    const r = await fetch(SITE + "nbi/s/" + st + "/" + h + ".json", { cf: { cacheTtl: 86400, cacheEverything: true } });
    if (!r.ok) return json(req, { error: "The inventory isn't reachable." }, 502, { "Access-Control-Allow-Origin": "*" });
    const d = await r.json(), row = d.rows.find((x) => x[0] === sn);
    if (!row) return json(req, { error: "No such bridge." }, 404, { "Access-Control-Allow-Origin": "*" });
    let low = -1; for (let i = 21; i <= 24; i++) if (/^\d$/.test(row[i])) low = low < 0 ? +row[i] : Math.min(low, +row[i]);
    const body = { id, name: (row[13] || "Bridge") + (row[14] ? " over " + row[14] : ""), place: (d.counties[row[12]] ? d.counties[row[12]] + ", " : "") + st,
      year: row[3] || null, cond: COND[row[11]] || "Not rated", low, insp: row[19] || "", url: SITE + "bridge.html?id=" + encodeURIComponent(id) };
    return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=86400", "Access-Control-Allow-Origin": "*" } });
  }
  if (req.method === "GET" && path === "/embed.js") {
    return new Response(EMBED.replace("__API__", new URL(req.url).origin), { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
  }
  return null;
}

const EMBED = `(function () {
  var api = "__API__";
  var tags = document.querySelectorAll('script[data-bridge]:not([data-ob-done])');
  [].forEach.call(tags, function (s) {
    s.setAttribute("data-ob-done", "1");
    var host = document.createElement("span"); s.parentNode.insertBefore(host, s);
    var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    var C = { Good: ["#DDF0E3", "#1E5A36"], Fair: ["#FBEFD2", "#7A5A08"], Poor: ["#F8DAD7", "#8A1C15"] };
    function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    fetch(api + "/badge?id=" + encodeURIComponent(s.getAttribute("data-bridge"))).then(function (r) { return r.json(); }).then(function (b) {
      if (b.error) return;
      var c = C[b.cond] || ["#E6EAEE", "#4A5663"];
      root.innerHTML = '<style>a{display:inline-flex;gap:12px;align-items:center;max-width:420px;padding:12px 16px;border-radius:14px;background:#0E131A;color:#fff;text-decoration:none;font:14px/1.35 system-ui,sans-serif;box-shadow:0 6px 18px -8px rgba(0,0,0,.5)}' +
        'b.g{flex:none;padding:6px 12px;border-radius:999px;font-weight:800;background:' + c[0] + ';color:' + c[1] + '}span{display:block}small{color:#C9D3DD}i{color:#F2C46A;font-style:normal;font-weight:800}</style>' +
        '<a href="' + esc(b.url) + '" target="_blank" rel="noopener"><b class="g">' + esc(b.cond) + (b.low >= 0 ? " · " + b.low + "/9" : "") + '</b><span><b>' + esc(b.name) + '</b><small>' + esc(b.place) + (b.year ? " · built " + b.year : "") +
        (b.insp ? " · inspected " + esc(b.insp) : "") + '</small><small><i>Only Bridges</i> · condition from the National Bridge Inventory</small></span></a>';
    }).catch(function () {});
  });
})();`;
