/* Only Bridges: email alerts (imported by worker.js; tables in alerts.sql).

   Visitors follow a bridge or a U.S. county with their email address. The first time, and whenever the request doesn't carry
   the subscriber's own token, the follow waits for a click on a confirmation email (double opt-in), so nobody can sign someone
   else up. Once a day the cron sends each confirmed subscriber whose last digest is a week old a digest of what happened on
   what they follow: new visitor photos, forum threads and graffiti, and changed inspection ratings (posted once a year by
   tools/nbi_alerts.py). Every email carries a manage link and a one-click unsubscribe.

   POST /alerts/follow      { email, target, label, url, t?, hp }  follow (t: the subscriber's token, kept by their browser)
   POST /alerts/confirm     { t }                                   confirm the address and every waiting follow
   GET  /alerts/me?t=       the address (partly hidden) and what it follows
   POST /alerts/unfollow    { t, target }
   POST /alerts/unsubscribe { t } or ?t= (one-click, RFC 8058)       delete the address and everything it follows
   POST /alerts/events      [{ target, county, kind, text, label, url }]  (X-Mod-Key) inspection changes from nbi_alerts.py

   Sending: the Resend API with the secret RESEND_KEY (optional MAIL_FROM; replies go to the secret REPLY_TO, the site owner's inbox,
   never written in this repository). Without RESEND_KEY nothing is sent and follows wait. */

const SITE = "https://onlybridges.tenshisystems.com/";
const TARGET = /^(Q\d{1,11}|nbi:[A-Z]{2}-[A-Za-z0-9 ._\-]{1,24}|osm:[wrn]\d{1,12}|county:[A-Z]{2}-\d{3})$/;
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,180}\.[a-z]{2,24}$/i;
const DAILY_CAP = 90;   // Resend's free plan allows 100 emails a day

const H = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const token = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, "0")).join("");
const mask = (e) => e.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + "•".repeat(Math.min(6, b.length)) + c);
const abs = (u) => (u ? SITE + u.replace(/^\/+/, "") : SITE);

async function sentToday(env) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_log WHERE created > ?").bind(Date.now() - 86400e3).first().catch(() => ({ n: 0 }));
  return r ? r.n : 0;
}
export async function send(env, to, subject, html, text, unsub) {
  if (!env.RESEND_KEY) return { ok: false, error: "no RESEND_KEY" };
  if ((await sentToday(env)) >= DAILY_CAP) return { ok: false, error: "daily cap" };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: "Bearer " + env.RESEND_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM || "Only Bridges <alerts@onlybridges.tenshisystems.com>", to: [to], subject, html, text, reply_to: env.REPLY_TO || undefined,
      headers: unsub ? { "List-Unsubscribe": "<" + unsub + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined }),
  });
  await env.DB.prepare("INSERT INTO mail_log (created, ok) VALUES (?, ?)").bind(Date.now(), r.ok ? 1 : 0).run().catch(() => {});
  return { ok: r.ok, error: r.ok ? "" : (await r.text()).slice(0, 200) };
}
function page(title, body, t) {
  const manage = abs("alerts.html?t=" + t), unsub = "https://onlybridges-wall.jcali0351.workers.dev/alerts/unsubscribe?t=" + t;
  return {
    html: '<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1F2A36">' +
      '<div style="background:#1F2A36;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;border-bottom:4px solid #E8B04A"><b style="font-size:20px">Only Bridges</b></div>' +
      '<div style="padding:22px;border:1px solid #E1E6EB;border-top:0;border-radius:0 0 12px 12px">' + "<h1 style=\"font-size:22px;margin:0 0 14px\">" + H(title) + "</h1>" + body +
      '<p style="margin-top:28px;font-size:12px;color:#6B7783">You get this because this address follows bridges on Only Bridges. <a href="' + manage + '">Manage your alerts</a> · <a href="' + unsub + '">Unsubscribe</a></p></div></div>',
    unsub,
  };
}

export async function alerts(req, env, url, path, json, visitor, same) {
  const now = Date.now();
  if (req.method === "GET" && path === "/alerts/me") {
    const s = await env.DB.prepare("SELECT id, email, confirmed FROM subscribers WHERE token = ?").bind(url.searchParams.get("t") || "-").first();
    if (!s) return json(req, { error: "That link has expired or was unsubscribed." }, 404);
    const f = await env.DB.prepare("SELECT target, label, url, ok, created AS t FROM follows WHERE sub = ? ORDER BY created DESC").bind(s.id).all();
    return json(req, { email: mask(s.email), confirmed: !!s.confirmed, follows: f.results });
  }
  if (path === "/alerts/unsubscribe" && (req.method === "POST" || req.method === "GET")) {
    let t = url.searchParams.get("t");
    if (!t && req.method === "POST") { const b = await req.json().catch(() => ({})); t = b.t; }
    const s = t ? await env.DB.prepare("SELECT id FROM subscribers WHERE token = ?").bind(t).first() : null;
    if (s) await env.DB.batch([env.DB.prepare("DELETE FROM follows WHERE sub = ?").bind(s.id), env.DB.prepare("DELETE FROM subscribers WHERE id = ?").bind(s.id)]);
    if (req.method === "GET") return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Unsubscribed</title><body style="font-family:Arial,sans-serif;max-width:520px;margin:60px auto;padding:0 20px"><h1>You\'re unsubscribed</h1><p>This address will get no more emails from Only Bridges, and everything it followed has been deleted.</p><p><a href="' + SITE + '">Back to Only Bridges</a></p>', { headers: { "Content-Type": "text/html; charset=utf-8" } });
    return json(req, { ok: true });
  }
  if (req.method !== "POST") return null;
  if (path === "/alerts/events") {
    if (!env.MODKEY || !same(req.headers.get("X-Mod-Key") || "", env.MODKEY)) return json(req, { error: "Wrong moderator key." }, 403);
    const list = await req.json().catch(() => []); if (!Array.isArray(list)) return json(req, { error: "Send a list." }, 400);
    const st = list.filter((e) => TARGET.test(e.target || "")).slice(0, 5000).map((e) => env.DB.prepare("INSERT INTO events (target, county, kind, text, label, url, created) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(e.target, TARGET.test("county:" + (e.county || "")) ? "county:" + e.county : "", String(e.kind || "condition").slice(0, 20), String(e.text || "").slice(0, 300), String(e.label || "").slice(0, 120), String(e.url || "").slice(0, 200), now));
    for (let i = 0; i < st.length; i += 50) await env.DB.batch(st.slice(i, i + 50));
    return json(req, { ok: true, added: st.length });
  }
  const b = await req.json().catch(() => ({}));
  if (path === "/alerts/confirm") {
    const s = await env.DB.prepare("SELECT id FROM subscribers WHERE token = ?").bind(String(b.t || "-")).first();
    if (!s) return json(req, { error: "That link has expired or was unsubscribed." }, 404);
    await env.DB.batch([env.DB.prepare("UPDATE subscribers SET confirmed = 1 WHERE id = ?").bind(s.id), env.DB.prepare("UPDATE follows SET ok = 1 WHERE sub = ?").bind(s.id)]);
    return json(req, { ok: true });
  }
  if (path === "/alerts/unfollow") {
    const s = await env.DB.prepare("SELECT id FROM subscribers WHERE token = ?").bind(String(b.t || "-")).first();
    if (!s) return json(req, { error: "That link has expired." }, 404);
    await env.DB.prepare("DELETE FROM follows WHERE sub = ? AND target = ?").bind(s.id, String(b.target || "")).run();
    return json(req, { ok: true });
  }
  if (path === "/alerts/follow") {
    if (b.hp) return json(req, { ok: true, pending: true });
    const target = String(b.target || ""), email = String(b.email || "").trim().toLowerCase();
    if (!TARGET.test(target)) return json(req, { error: "Unknown bridge." }, 400);
    const who = await visitor(req, env);
    const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM follows f JOIN subscribers s ON s.id = f.sub WHERE s.who = ? AND f.created > ?").bind(who, now - 3600e3).first();
    if (hour.n >= 30) return json(req, { error: "That's a lot of follows for one hour. Try again later." }, 429);
    let s = b.t ? await env.DB.prepare("SELECT id, email, token, confirmed FROM subscribers WHERE token = ?").bind(String(b.t)).first() : null;
    const trusted = !!(s && s.confirmed);
    if (!s) {
      if (!EMAIL.test(email)) return json(req, { error: "That email address doesn't look right." }, 400);
      s = await env.DB.prepare("SELECT id, email, token, confirmed FROM subscribers WHERE email = ?").bind(email).first();
      if (!s) {
        const t = token();
        const r = await env.DB.prepare("INSERT INTO subscribers (email, token, created, who) VALUES (?, ?, ?, ?)").bind(email, t, now, who).run();
        s = { id: r.meta.last_row_id, email, token: t, confirmed: 0 };
      }
    }
    await env.DB.prepare("INSERT INTO follows (sub, target, label, url, created, ok) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(sub, target) DO UPDATE SET ok = MAX(ok, excluded.ok)")
      .bind(s.id, target, String(b.label || "").slice(0, 120), String(b.url || "").slice(0, 200), now, trusted ? 1 : 0).run();
    if (trusted) return json(req, { ok: true, pending: false, t: s.token });
    // a confirmation email, at most three a day per address
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_log_to WHERE sub = ? AND created > ?").bind(s.id, now - 86400e3).first().catch(() => ({ n: 0 }));
    if (recent && recent.n >= 3) return json(req, { ok: true, pending: true, note: "Check your inbox for the confirmation email we already sent." });
    const link = abs("alerts.html?t=" + s.token + "&confirm=1"), label = String(b.label || "this bridge");
    const pg = page("Confirm your bridge alerts", '<p>Someone, hopefully you, asked to follow <b>' + H(label) + "</b> on Only Bridges.</p><p>Once a week, when anything happens on what you follow (new visitor photos, forum threads, graffiti, or a new inspection rating), we'll send you one short digest.</p>" +
      '<p style="margin:26px 0"><a href="' + link + '" style="background:#E8B04A;color:#1A1F27;padding:13px 22px;border-radius:999px;font-weight:bold;text-decoration:none">Confirm my alerts</a></p><p style="font-size:13px;color:#6B7783">If this wasn\'t you, ignore this email and nothing will be sent.</p>', s.token);
    const r = await send(env, s.email, "Confirm your Only Bridges alerts", pg.html, "Confirm your Only Bridges alerts for " + label + ": " + link, pg.unsub);
    await env.DB.prepare("INSERT INTO mail_log_to (sub, created) VALUES (?, ?)").bind(s.id, now).run().catch(() => {});
    return json(req, { ok: true, pending: true, sent: r.ok, note: r.ok ? "Check your inbox to confirm." : "Saved. Confirmation emails start soon." });
  }
  return null;
}

// a line in the digest-feeding events table, from the other endpoints (photos, threads, graffiti)
export async function logEvent(env, target, kind, text, label, url) {
  try { await env.DB.prepare("INSERT INTO events (target, county, kind, text, label, url, created) VALUES (?, '', ?, ?, ?, ?, ?)").bind(target, kind, String(text).slice(0, 300), String(label || "").slice(0, 120), String(url || "").slice(0, 200), Date.now()).run(); } catch (e) {}
}

// the daily cron: weekly digests for confirmed subscribers, oldest first, within the daily cap
export async function digests(env) {
  if (!env.RESEND_KEY) return "no RESEND_KEY";
  const now = Date.now(), week = 7 * 86400e3;
  await env.DB.prepare("DELETE FROM events WHERE created < ?").bind(now - 60 * 86400e3).run();
  const subs = await env.DB.prepare("SELECT id, email, token, last_sent FROM subscribers WHERE confirmed = 1 AND last_sent < ? ORDER BY last_sent ASC LIMIT 200").bind(now - week + 3600e3).all();
  let sent = 0;
  for (const s of subs.results) {
    if (sent >= DAILY_CAP || (await sentToday(env)) >= DAILY_CAP) break;
    const since = Math.max(s.last_sent, now - week - 86400e3);
    const ev = await env.DB.prepare("SELECT e.kind, e.text, e.label, e.url, e.created FROM events e JOIN follows f ON f.sub = ? AND f.ok = 1 AND (f.target = e.target OR (e.county != '' AND f.target = e.county)) WHERE e.created > ? ORDER BY e.created DESC LIMIT 60").bind(s.id, since).all();
    if (!ev.results.length) { await env.DB.prepare("UPDATE subscribers SET last_sent = ? WHERE id = ?").bind(now, s.id).run(); continue; }
    const ICON = { photo: "📷", thread: "💬", tag: "🎨", condition: "🔧", guardian: "🛡" };
    const rows = ev.results.map((e) => '<li style="margin:0 0 12px"><b>' + (ICON[e.kind] || "•") + " " + H(e.label) + "</b><br>" + H(e.text) + (e.url ? ' <a href="' + abs(e.url) + '">Open</a>' : "") + "</li>").join("");
    const pg = page("This week on your bridges", "<p>" + ev.results.length + " update" + (ev.results.length > 1 ? "s" : "") + " on what you follow:</p><ul style=\"padding-left:18px\">" + rows + "</ul>", s.token);
    const r = await send(env, s.email, "This week on your bridges: " + ev.results.length + " update" + (ev.results.length > 1 ? "s" : ""), pg.html,
      ev.results.map((e) => "- " + e.label + ": " + e.text + (e.url ? " " + abs(e.url) : "")).join("\n") + "\n\nManage: " + abs("alerts.html?t=" + s.token), pg.unsub);
    if (!r.ok) break;
    sent++;
    await env.DB.prepare("UPDATE subscribers SET last_sent = ? WHERE id = ?").bind(now, s.id).run();
  }
  return "sent " + sent;
}
