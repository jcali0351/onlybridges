/* Only Bridges: strikes and drawbridges (roads.sql).

   Bridge strikes, reported by visitors (strikes.html):
   GET  /strikes                 the newest 200 visible reports, and the most-struck bridges
   POST /strikes                 { bridge, label, url, lat, lon, kind, happened, note, name, hp }  (5 a day per visitor, no links)
   /flag and /mod take kind "strike".

   "Is it up?" for drawbridges, reported by drivers (is-it-up.html):
   GET  /lifts?b=ST-1,ST-2,…     each bridge's latest report in the last 2 hours: { up, t, n } (n = reports in that window)
   POST /lifts                   { bridge, up }  (one report per visitor per bridge every 3 minutes) */

const KINDS = ["truck", "bus", "rv", "boat", "flood", "fire", "other"];
const URLISH = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|xyz|info|biz|ly|gg|me|co)\b)/i;
const BRIDGE = /^([A-Z]{2}-[A-Za-z0-9 ._\-]{1,24}|osm:(node|way)\/\d{1,12})?$/;
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

export async function roads(req, env, url, path, json, visitor) {
  const now = Date.now();
  if (path === "/strikes" && req.method === "GET") {
    const [r, top] = await env.DB.batch([
      env.DB.prepare("SELECT id, bridge, label, url, lat, lon, kind, happened, note, name, created AS t FROM strikes WHERE hidden = 0 ORDER BY created DESC LIMIT 200"),
      env.DB.prepare("SELECT bridge, MAX(label) AS label, MAX(url) AS url, MAX(lat) AS lat, MAX(lon) AS lon, COUNT(*) AS n, MAX(happened) AS last FROM strikes WHERE hidden = 0 AND bridge != '' GROUP BY bridge ORDER BY n DESC, last DESC LIMIT 25")]);
    return json(req, { strikes: r.results, top: top.results }, 200, { "Cache-Control": "public, max-age=60" });
  }
  if (path === "/strikes" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    if (b.hp) return json(req, { ok: true });
    const lat = +b.lat, lon = +b.lon, kind = KINDS.includes(b.kind) ? b.kind : "other", bridge = String(b.bridge || "");
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || (!lat && !lon)) return json(req, { error: "Pick the place on the map." }, 400);
    if (!BRIDGE.test(bridge)) return json(req, { error: "Unknown bridge." }, 400);
    const happened = /^\d{4}-\d{2}-\d{2}$/.test(b.happened || "") ? b.happened : new Date(now).toISOString().slice(0, 10);
    if (happened > new Date(now + 86400e3).toISOString().slice(0, 10) || happened < "1950-01-01") return json(req, { error: "That date doesn't look right." }, 400);
    const note = clean(b.note, 400), name = clean(b.name, 30), label = clean(b.label, 120);
    if (URLISH.test(note) || URLISH.test(name)) return json(req, { error: "Links aren't allowed in reports." }, 400);
    const who = await visitor(req, env);
    const day = await env.DB.prepare("SELECT COUNT(*) AS n FROM strikes WHERE who = ? AND created > ?").bind(who, now - 86400e3).first();
    if (day.n >= 5) return json(req, { error: "That's a lot of reports for one day. Thank you! Come back tomorrow." }, 429);
    const r = await env.DB.prepare("INSERT INTO strikes (bridge, label, url, lat, lon, kind, happened, note, name, created, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(bridge, label, /^[a-z0-9.?=&%_\-\/]{0,200}$/i.test(b.url || "") ? String(b.url || "") : "", lat, lon, kind, happened, note, name, now, who).run();
    return json(req, { ok: true, id: r.meta.last_row_id });
  }
  if (path === "/lifts" && req.method === "GET") {
    const ids = String(url.searchParams.get("b") || "").split(",").filter((x) => /^[A-Z]{2}-[A-Za-z0-9 ._\-]{1,24}$/.test(x)).slice(0, 200);
    if (!ids.length) return json(req, { lifts: {} });
    // D1 takes at most 100 bound values a query: ask in chunks
    const out = {};
    for (let i = 0; i < ids.length; i += 90) {
      const part = ids.slice(i, i + 90);
      const r = await env.DB.prepare("SELECT bridge, up, created FROM lifts WHERE created > ? AND bridge IN (" + part.map(() => "?").join(",") + ") ORDER BY created DESC").bind(now - 2 * 3600e3, ...part).all();
      for (const x of r.results) { const o = out[x.bridge] || (out[x.bridge] = { up: x.up, t: x.created, n: 0 }); o.n++; }
    }
    return json(req, { lifts: out }, 200, { "Cache-Control": "no-store" });
  }
  if (path === "/lifts" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    const bridge = String(b.bridge || "");
    if (!/^[A-Z]{2}-[A-Za-z0-9 ._\-]{1,24}$/.test(bridge)) return json(req, { error: "Unknown bridge." }, 400);
    const who = await visitor(req, env);
    const last = await env.DB.prepare("SELECT created FROM lifts WHERE who = ? AND bridge = ? ORDER BY created DESC LIMIT 1").bind(who, bridge).first();
    if (last && now - last.created < 180e3) return json(req, { error: "You just reported this bridge. Thanks! Try again in a few minutes." }, 429);
    const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM lifts WHERE who = ? AND created > ?").bind(who, now - 3600e3).first();
    if (hour.n >= 30) return json(req, { error: "That's a lot of reports this hour." }, 429);
    await env.DB.prepare("INSERT INTO lifts (bridge, up, created, who) VALUES (?, ?, ?, ?)").bind(bridge, b.up ? 1 : 0, now, who).run();
    await env.DB.prepare("DELETE FROM lifts WHERE created < ?").bind(now - 30 * 86400e3).run();
    return json(req, { ok: true });
  }
  return null;
}
