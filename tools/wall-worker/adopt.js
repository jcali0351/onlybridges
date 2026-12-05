/* Only Bridges: Adopt a Bridge (tables in adopt.sql). A guardian is a profile (X-User-Key) that adopted a bridge; any number of
   people can guard the same bridge, the first one is its head guardian. Guardians keep a logbook for their bridge.

   GET  /adopt?b=<key>        the bridge's guardians (with points), its logbook (newest 40) and whether you guard it
   POST /adopt                { bridge, label, url, lat, lon, place, kind, year, cond, nickname, pledge, on }  adopt (on) or let go
                              (profile needed; 25 bridges at most; on: true again updates the nickname and pledge)
   POST /adopt/log            { bridge, kind: visit|check|cleanup|story|photo, status (check: good|worn|attention|danger), note, pics: [forum picture ids, up to 6], label, url }
                              visits, checks, clean-ups and stories are for the bridge's guardians; anyone with a profile can add photos
                              guardians only; one visit a day per bridge, 20 entries a day; a check marked "attention" or
                              "danger" also goes to the bridge's email followers (alerts.js events)
   POST /adopt/thanks         { id }   thank a guardian for a logbook entry (once per visitor)
   POST /adopt/flag           { id }   report a logbook entry; 3 reports hide it
   GET  /adopt/mine           your adoptions with their last visit and check, and your points
   GET  /adopt/user?id=<id>   a guardian's adoptions, logbook counts and points (profiles)
   GET  /adopt/board?place=   numbers, the guardian leaderboard (all, or one state "PA" / country "@FR"), places, newest
                              adoptions, the latest logbook entries and every adopted bridge key (to show which still need one)
   Points: 10 per adopted bridge, 5 per visit or story, 10 per condition check, 15 per clean-up, 2 per thanks received.
   /mod takes kinds "adoption" and "adoptlog". */

const KINDS = { visit: 5, check: 10, cleanup: 15, story: 5, photo: 5 };
const STATUS = ["good", "worn", "attention", "danger"];
const STATUS_TEXT = { good: "looks good", worn: "shows some wear", attention: "needs attention", danger: "looks dangerous" };
const POINTS = "(10 * (SELECT COUNT(*) FROM adoptions a2 WHERE a2.uid = %u AND a2.hidden = 0) + COALESCE((SELECT SUM(CASE l.kind WHEN 'cleanup' THEN 15 WHEN 'check' THEN 10 ELSE 5 END) + 2 * SUM(l.thanks) FROM adopt_log l WHERE l.uid = %u AND l.hidden = 0), 0))";
const pts = (u) => POINTS.replace(/%u/g, u);
const DAY = 86400e3;

export async function adopt(req, env, url, path, H) {
  const { json, me, AV, clean, relUrl, URLISH, KEY, visitor, logEvent } = H;
  const now = Date.now();
  const LOGSEL = "SELECT l.id, l.bridge, l.uid, u.name, " + AV("u") + " AS av, l.kind, l.status, l.note, l.pic, l.pics, l.label, l.url, l.thanks, l.created AS t FROM adopt_log l JOIN users u ON u.id = l.uid ";

  if (req.method === "GET" && path === "/adopt") {
    const b = url.searchParams.get("b") || "";
    if (!KEY.test(b)) return json(req, { error: "Unknown bridge." }, 400);
    const u = await me(req, env), who = await visitor(req, env);
    const [g, l, th] = await env.DB.batch([
      env.DB.prepare("SELECT a.uid, u.name, " + AV("u") + " AS av, a.nickname, a.pledge, a.created AS t, " + pts("a.uid") + " AS pts FROM adoptions a JOIN users u ON u.id = a.uid WHERE a.bridge = ? AND a.hidden = 0 AND u.hidden = 0 ORDER BY a.created ASC LIMIT 50").bind(b),
      env.DB.prepare(LOGSEL + "WHERE l.bridge = ? AND l.hidden = 0 AND u.hidden = 0 ORDER BY l.created DESC LIMIT 40").bind(b),
      env.DB.prepare("SELECT t.log FROM adopt_thanks t JOIN adopt_log l ON l.id = t.log WHERE l.bridge = ? AND t.who = ?").bind(b, who)]);
    const thanked = new Set(th.results.map((x) => x.log));
    return json(req, { guardians: g.results, log: l.results.map((x) => Object.assign(x, { thanked: thanked.has(x.id) })), mine: !!(u && g.results.some((x) => x.uid === u.id)) });
  }

  if (req.method === "GET" && path === "/adopt/board") {
    const place = (url.searchParams.get("place") || "").toUpperCase();
    const okPlace = /^@?[A-Z]{2}$/.test(place);
    const [st, lead, places, recent, log, keys] = await env.DB.batch([
      env.DB.prepare("SELECT COUNT(*) AS adoptions, COUNT(DISTINCT uid) AS guardians, COUNT(DISTINCT bridge) AS bridges, COUNT(DISTINCT place) AS places, (SELECT COUNT(*) FROM adopt_log WHERE hidden = 0) AS logs FROM adoptions WHERE hidden = 0"),
      env.DB.prepare("SELECT u.id, u.name, " + AV("u") + " AS av, COUNT(*) AS n, COUNT(DISTINCT a.place) AS places, " + pts("u.id") + " AS pts FROM adoptions a JOIN users u ON u.id = a.uid WHERE a.hidden = 0 AND u.hidden = 0" +
        (okPlace ? " AND a.uid IN (SELECT uid FROM adoptions WHERE place = ?1 AND hidden = 0)" : "") + " GROUP BY u.id ORDER BY pts DESC, n DESC LIMIT 25").bind(...(okPlace ? [place] : [])),
      env.DB.prepare("SELECT place, COUNT(DISTINCT bridge) AS n FROM adoptions WHERE hidden = 0 AND place != '' GROUP BY place ORDER BY n DESC"),
      env.DB.prepare("SELECT a.bridge, a.label, a.url, a.place, a.kind, a.year, a.cond, a.nickname, a.created AS t, u.id AS uid, u.name, " + AV("u") + " AS av FROM adoptions a JOIN users u ON u.id = a.uid WHERE a.hidden = 0 AND u.hidden = 0" + (okPlace ? " AND a.place = ?1" : "") + " ORDER BY a.created DESC LIMIT 24").bind(...(okPlace ? [place] : [])),
      env.DB.prepare(LOGSEL + "WHERE l.hidden = 0 AND u.hidden = 0 ORDER BY l.created DESC LIMIT 30"),
      env.DB.prepare("SELECT DISTINCT bridge, lat, lon, label, url FROM adoptions WHERE hidden = 0 AND lat IS NOT NULL LIMIT 20000")]);
    return json(req, { stats: st.results[0], leaders: lead.results, places: places.results, recent: recent.results, log: log.results, adopted: keys.results }, 200, { "Cache-Control": "public, max-age=30" });
  }

  if (req.method === "GET" && (path === "/adopt/mine" || path === "/adopt/user")) {
    let uid;
    if (path === "/adopt/mine") { const u = await me(req, env); if (!u) return json(req, { error: "Join first." }, 401); uid = u.id; }
    else uid = parseInt(url.searchParams.get("id"), 10);
    if (!(uid > 0)) return json(req, { error: "Unknown guardian." }, 400);
    const [a, c, p, l] = await env.DB.batch([
      env.DB.prepare("SELECT a.bridge, a.label, a.url, a.lat, a.lon, a.place, a.kind, a.year, a.cond, a.nickname, a.pledge, a.created AS t, " +
        "(SELECT MAX(created) FROM adopt_log l WHERE l.bridge = a.bridge AND l.uid = a.uid AND l.kind = 'visit') AS visit, " +
        "(SELECT status FROM adopt_log l WHERE l.bridge = a.bridge AND l.uid = a.uid AND l.kind = 'check' ORDER BY created DESC LIMIT 1) AS status, " +
        "(SELECT COUNT(*) FROM adoptions b WHERE b.bridge = a.bridge AND b.hidden = 0) AS guardians, " +
        "(SELECT MIN(created) FROM adoptions b WHERE b.bridge = a.bridge AND b.hidden = 0) = a.created AS head " +
        "FROM adoptions a WHERE a.uid = ? AND a.hidden = 0 ORDER BY a.created DESC").bind(uid),
      env.DB.prepare("SELECT kind, COUNT(*) AS n, SUM(thanks) AS thanks FROM adopt_log WHERE uid = ? AND hidden = 0 GROUP BY kind").bind(uid),
      env.DB.prepare("SELECT " + pts("?1") + " AS pts, (SELECT COUNT(*) + 1 FROM (SELECT DISTINCT uid FROM adoptions WHERE hidden = 0) x WHERE " + pts("x.uid") + " > " + pts("?1") + ") AS rank").bind(uid),
      env.DB.prepare(LOGSEL + "WHERE l.uid = ? AND l.hidden = 0 ORDER BY l.created DESC LIMIT 30").bind(uid)]);
    const counts = {}; let thanks = 0; c.results.forEach((x) => { counts[x.kind] = x.n; thanks += x.thanks || 0; });
    return json(req, { adoptions: a.results, counts, thanks, pts: p.results[0].pts, rank: a.results.length ? p.results[0].rank : 0, log: l.results });
  }

  if (req.method !== "POST") return null;
  const body = await req.json().catch(() => ({}));

  if (path === "/adopt/thanks" || path === "/adopt/flag") {
    const id = parseInt(body.id, 10); if (!(id > 0)) return json(req, { error: "Unknown entry." }, 400);
    const who = await visitor(req, env);
    if (path === "/adopt/flag") {
      const r = await env.DB.prepare("INSERT OR IGNORE INTO photo_reports (kind, id, who) VALUES ('adoptlog', ?, ?)").bind(id, who).run();
      if (r.meta.changes) await env.DB.prepare("UPDATE adopt_log SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= 3 THEN 1 ELSE hidden END WHERE id = ?").bind(id).run();
      return json(req, { ok: true });
    }
    const u = await me(req, env);
    const row = await env.DB.prepare("SELECT uid FROM adopt_log WHERE id = ? AND hidden = 0").bind(id).first();
    if (!row) return json(req, { error: "Unknown entry." }, 404);
    if (u && u.id === row.uid) return json(req, { error: "You can't thank yourself, but well done." }, 400);
    const r = await env.DB.prepare("INSERT OR IGNORE INTO adopt_thanks (log, who) VALUES (?, ?)").bind(id, who).run();
    if (r.meta.changes) await env.DB.prepare("UPDATE adopt_log SET thanks = thanks + 1 WHERE id = ?").bind(id).run();
    const n = await env.DB.prepare("SELECT thanks FROM adopt_log WHERE id = ?").bind(id).first();
    return json(req, { ok: true, thanks: n.thanks });
  }

  const u = await me(req, env);
  if (!u) return json(req, { error: "Join Only Bridges first: just a name." }, 401);
  if (u.hidden) return json(req, { error: "This profile is paused." }, 403);
  const b = String(body.bridge || "");
  if (!KEY.test(b)) return json(req, { error: "Unknown bridge." }, 400);

  if (path === "/adopt") {
    if (!body.on) {
      await env.DB.prepare("DELETE FROM adoptions WHERE bridge = ? AND uid = ?").bind(b, u.id).run();
      return json(req, { ok: true, mine: false });
    }
    const nickname = clean(body.nickname, 60), pledge = clean(body.pledge, 280);
    if (URLISH.test(nickname + " " + pledge)) return json(req, { error: "Links aren't allowed." }, 400);
    const had = await env.DB.prepare("SELECT id FROM adoptions WHERE bridge = ? AND uid = ?").bind(b, u.id).first();
    if (had) {
      await env.DB.prepare("UPDATE adoptions SET nickname = ?, pledge = ? WHERE id = ?").bind(nickname, pledge, had.id).run();
      return json(req, { ok: true, mine: true, updated: true });
    }
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM adoptions WHERE uid = ?").bind(u.id).first();
    if (n.n >= 25) return json(req, { error: "A guardian can look after 25 bridges. Let one go to adopt another." }, 400);
    const lat = +body.lat, lon = +body.lon, geo = Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon);
    const place = /^@?[A-Z]{2}$/.test(String(body.place || "")) ? String(body.place) : "";
    await env.DB.prepare("INSERT INTO adoptions (bridge, uid, label, url, lat, lon, place, kind, year, cond, nickname, pledge, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(b, u.id, clean(body.label, 120), relUrl(body.url), geo ? lat : null, geo ? lon : null, place, clean(body.kind, 40), Math.max(0, Math.min(2100, parseInt(body.year, 10) || 0)),
        ["G", "F", "P"].includes(body.cond) ? body.cond : "", nickname, pledge, now).run();
    const g = await env.DB.prepare("SELECT COUNT(*) AS n FROM adoptions WHERE bridge = ? AND hidden = 0").bind(b).first();
    await logEvent(env, b, "guardian", u.name + " adopted this bridge" + (g.n > 1 ? " (" + g.n + " guardians now)" : ": it has its first guardian") + ".", clean(body.label, 120), relUrl(body.url));
    return json(req, { ok: true, mine: true, head: g.n === 1, guardians: g.n });
  }

  if (path === "/adopt/log") {
    const kind = KINDS[body.kind] ? body.kind : "", status = kind === "check" && STATUS.includes(body.status) ? body.status : "";
    let a = await env.DB.prepare("SELECT label, url FROM adoptions WHERE bridge = ? AND uid = ? AND hidden = 0").bind(b, u.id).first();
    if (!a && kind !== "photo") return json(req, { error: "Visits, checks, clean-ups and stories are for this bridge's guardians. Adopt it, or add photos." }, 403);
    if (!a) a = { label: clean(body.label, 120), url: relUrl(body.url) };
    if (!kind) return json(req, { error: "Pick what you did." }, 400);
    if (kind === "check" && !status) return json(req, { error: "How does the bridge look?" }, 400);
    const note = clean(body.note, 1000);
    if (URLISH.test(note)) return json(req, { error: "Links aren't allowed." }, 400);
    if ((kind === "story" || kind === "cleanup") && note.length < 10) return json(req, { error: "Say a few words about it." }, 400);
    // photos: the visitor's own uploaded pictures (POST /forum/pic), up to six
    const want = [...new Set((Array.isArray(body.pics) ? body.pics : [body.pic]).map((x) => parseInt(x, 10)).filter((x) => x > 0))].slice(0, 6);
    const own = want.length ? (await env.DB.prepare("SELECT id FROM forum_pics WHERE uid = ? AND hidden = 0 AND id IN (" + want.map(() => "?").join(",") + ")").bind(u.id, ...want).all()).results.map((x) => x.id) : [];
    const pics = want.filter((x) => own.includes(x)), pic = pics[0] || 0;
    if (kind === "photo" && !pics.length) return json(req, { error: "Add at least one photo." }, 400);
    const [day, visit] = await env.DB.batch([
      env.DB.prepare("SELECT COUNT(*) AS n FROM adopt_log WHERE uid = ? AND created > ?").bind(u.id, now - DAY),
      env.DB.prepare("SELECT COUNT(*) AS n FROM adopt_log WHERE uid = ? AND bridge = ? AND kind = 'visit' AND created > ?").bind(u.id, b, now - 20 * 3600e3)]);
    if (day.results[0].n >= 20) return json(req, { error: "That's 20 logbook entries today. Thank you! More tomorrow." }, 429);
    if (kind === "visit" && visit.results[0].n) return json(req, { error: "You already logged a visit today. Come back tomorrow!" }, 429);
    const r = await env.DB.prepare("INSERT INTO adopt_log (bridge, uid, kind, status, note, pic, pics, label, url, created, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(b, u.id, kind, status, note, pic, pics.join(","), a.label, a.url, now, await visitor(req, env)).run();
    if (status === "attention" || status === "danger") await logEvent(env, b, "guardian", "Guardian " + u.name + " reports the bridge " + STATUS_TEXT[status] + (note ? ": " + note : "."), a.label, a.url);
    return json(req, { ok: true, id: r.meta.last_row_id, points: KINDS[kind] });
  }
  return null;
}
