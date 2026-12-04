/* Only Bridges: visitors' bridge sounds and the "Bridge or not?" leaderboard (wow.sql).

   GET  /sounds              the newest 200 visible sounds (no audio data)
   GET  /snd/<id>            a sound's audio
   POST /sounds              { lat, lon, label, caption, name, mime, data (base64), secs, hp }  up to 1 MB; 5 a day per visitor
   /flag and /mod take kind "sound".
   GET  /bornot              the top 20 today and of all time
   POST /bornot              { name, score (0-10), ms }   10 a day per visitor */

const URLISH = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|xyz|info|biz|ly|gg|me|co)\b)/i;
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const AUDIO = /^audio\/(webm|ogg|mpeg|mp4|aac|wav|x-wav|x-m4a)(;.*)?$/;

export async function wow(req, env, url, path, json, visitor, isMod) {
  const now = Date.now();
  if (path === "/sounds" && req.method === "GET") {
    const r = await env.DB.prepare("SELECT id, lat, lon, label, caption, name, secs, created AS t FROM sounds WHERE hidden = 0 ORDER BY created DESC LIMIT 200").all();
    return json(req, { sounds: r.results }, 200, { "Cache-Control": "public, max-age=60" });
  }
  const sm = path.match(/^\/snd\/(\d+)$/);
  if (sm && req.method === "GET") {
    const row = await env.DB.prepare("SELECT mime, data, hidden FROM sounds WHERE id = ?").bind(+sm[1]).first();
    if (!row || (row.hidden && !isMod(req))) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(row.data), { headers: { "Content-Type": row.mime.split(";")[0], "Cache-Control": "public, max-age=86400", "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" } });
  }
  if (path === "/sounds" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    if (b.hp) return json(req, { ok: true });
    const lat = +b.lat, lon = +b.lon, mime = String(b.mime || "");
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || (!lat && !lon)) return json(req, { error: "Pick the place on the map." }, 400);
    if (!AUDIO.test(mime)) return json(req, { error: "That doesn't look like a sound file." }, 400);
    let data;
    try { const bin = atob(String(b.data || "")); data = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i); } catch (e) { return json(req, { error: "That sound couldn't be read." }, 400); }
    if (data.length < 2000) return json(req, { error: "That recording is too short." }, 400);
    if (data.length > 1000000) return json(req, { error: "Keep it under 1 MB (about a minute)." }, 413);
    const label = clean(b.label, 120), caption = clean(b.caption, 300), name = clean(b.name, 30);
    if (URLISH.test(label + caption + name)) return json(req, { error: "Links aren't allowed." }, 400);
    const who = await visitor(req, env);
    const day = await env.DB.prepare("SELECT COUNT(*) AS n FROM sounds WHERE who = ? AND created > ?").bind(who, now - 86400e3).first();
    if (day.n >= 5) return json(req, { error: "That's today's limit of sounds. Thank you! Come back tomorrow." }, 429);
    const r = await env.DB.prepare("INSERT INTO sounds (lat, lon, label, caption, name, mime, data, secs, created, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(lat, lon, label, caption, name, mime.split(";")[0], data, Math.min(600, Math.max(0, +b.secs || 0)), now, who).run();
    return json(req, { ok: true, id: r.meta.last_row_id });
  }
  if (path === "/bornot" && req.method === "GET") {
    const day = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate());
    const [t, a] = await env.DB.batch([
      env.DB.prepare("SELECT name, score, ms, created AS t FROM bornot WHERE created >= ? ORDER BY score DESC, ms ASC LIMIT 20").bind(day),
      env.DB.prepare("SELECT name, score, ms, created AS t FROM bornot ORDER BY score DESC, ms ASC LIMIT 20")]);
    return json(req, { today: t.results, all: a.results }, 200, { "Cache-Control": "public, max-age=30" });
  }
  if (path === "/bornot" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    const score = parseInt(b.score, 10), ms = parseInt(b.ms, 10), name = clean(b.name, 24) || "Anonymous pontist";
    if (!(score >= 0 && score <= 10) || !(ms >= 3000 && ms < 3600e3)) return json(req, { error: "That score doesn't look right." }, 400);
    if (URLISH.test(name)) return json(req, { error: "Links aren't allowed in names." }, 400);
    const who = await visitor(req, env);
    const day = await env.DB.prepare("SELECT COUNT(*) AS n FROM bornot WHERE who = ? AND created > ?").bind(who, now - 86400e3).first();
    if (day.n >= 10) return json(req, { error: "That's ten games today. Come back tomorrow!" }, 429);
    await env.DB.prepare("INSERT INTO bornot (name, score, ms, created, who) VALUES (?, ?, ?, ?, ?)").bind(name, score, ms, now, who).run();
    return json(req, { ok: true });
  }
  return null;
}
