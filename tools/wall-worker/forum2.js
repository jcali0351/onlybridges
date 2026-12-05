/* Only Bridges: the forum's reading and its extras (forum2.sql). worker.js keeps posting threads and replies and pictures.

   GET  /forum?cat=&bridge=&page=&sort=active|new|top|unanswered|solved&q=
                                                   threads (30 a page; pinned first), with likes, solved, the last replier
   GET  /forum/t?id=                               a thread, its replies, what you liked, and each author's post count
   GET  /forum/newer?t=&after=                     replies newer than a post id (the open thread checks every few seconds)
   POST /forum/like     { kind: "thread"|"post", id }    like or unlike (profile needed); returns { on, n }
   POST /forum/edit     { kind, id, body, title? }       change your own thread or post
   POST /forum/delete   { kind, id }                     remove your own post, or your own thread (with its replies)
   POST /forum/solve    { id, post }                     the thread's author (or a moderator) marks a reply as the answer (post 0 unmarks)
   POST /forum/pin      { id, on }                       moderators (X-Mod-Key) pin a thread to the top
   GET  /forum/inbox                                     replies to threads you started or posted in, and posts that @mention you */

const CATS = ["general", "spotting", "engineering", "history", "photography", "trips", "condition", "feedback"];
const KEY = /^(Q\d{1,11}|nbi:[A-Z]{2}-[A-Za-z0-9 ._\-]{1,24}|osm:[wrn]\d{1,12})$/;

export async function forum2(req, env, url, path, h) {
  const { json, me, AV, isMod } = h, now = Date.now();

  if (req.method === "GET" && path === "/forum") {
    const sp = url.searchParams, cat = sp.get("cat") || "", br = sp.get("bridge") || "", page = Math.max(0, parseInt(sp.get("page"), 10) || 0);
    const sort = ["active", "new", "top", "unanswered", "solved"].includes(sp.get("sort")) ? sp.get("sort") : "active";
    const words = String(sp.get("q") || "").toLowerCase().replace(/[%_]/g, " ").split(/\s+/).filter((w) => w.length > 1).slice(0, 6);
    let q = "SELECT t.id, t.cat, t.title, substr(t.body, 1, 220) AS body, t.uid, u.name, " + AV("u") + " AS av, t.bridge, t.label, t.url, t.created AS t, t.last, t.replies, t.views, t.likes, t.solved, t.pinned, " +
      "(SELECT u2.name FROM posts p2 JOIN users u2 ON u2.id = p2.uid WHERE p2.thread = t.id AND p2.hidden = 0 ORDER BY p2.created DESC LIMIT 1) AS lastname " +
      "FROM threads t JOIN users u ON u.id = t.uid WHERE t.hidden = 0", args = [];
    if (CATS.includes(cat)) { q += " AND t.cat = ?"; args.push(cat); }
    if (KEY.test(br)) { q += " AND t.bridge = ?"; args.push(br); }
    for (const w of words) { q += " AND (lower(t.title) LIKE ? OR lower(t.body) LIKE ? OR t.id IN (SELECT thread FROM posts WHERE hidden = 0 AND lower(body) LIKE ?))"; args.push("%" + w + "%", "%" + w + "%", "%" + w + "%"); }
    if (sort === "unanswered") q += " AND t.replies = 0";
    if (sort === "solved") q += " AND t.solved > 0";
    q += " ORDER BY " + (sort === "new" ? "t.created DESC" : sort === "top" ? "(t.likes * 3 + t.replies * 2 + t.views / 10.0) DESC" : (words.length ? "" : "t.pinned DESC, ") + "t.last DESC") + " LIMIT 31 OFFSET ?";
    args.push(page * 30);
    const [r, counts, tot] = await env.DB.batch([env.DB.prepare(q).bind(...args),
      env.DB.prepare("SELECT cat, COUNT(*) AS n, SUM(replies) AS r, MAX(last) AS last FROM threads WHERE hidden = 0 GROUP BY cat"),
      env.DB.prepare("SELECT (SELECT COUNT(*) FROM threads WHERE hidden = 0) AS threads, (SELECT COUNT(*) FROM posts WHERE hidden = 0) AS posts, (SELECT COUNT(*) FROM users WHERE hidden = 0) AS members, (SELECT COUNT(DISTINCT uid) FROM posts WHERE created > ?) AS active").bind(now - 7 * 86400e3)]);
    return json(req, { threads: r.results.slice(0, 30), more: r.results.length > 30, cats: counts.results, stats: tot.results[0] });
  }

  if (req.method === "GET" && path === "/forum/t") {
    const id = parseInt(url.searchParams.get("id"), 10);
    const t = await env.DB.prepare("SELECT t.id, t.cat, t.title, t.body, t.uid, u.name, " + AV("u") + " AS av, t.bridge, t.label, t.url, t.created AS t, t.replies, t.views, t.likes, t.edited, t.solved, t.pinned FROM threads t JOIN users u ON u.id = t.uid WHERE t.id = ? AND t.hidden = 0").bind(id).first();
    if (!t) return json(req, { error: "That thread is gone." }, 404);
    const viewer = await me(req, env);
    const [p, counts, liked] = await env.DB.batch([
      env.DB.prepare("SELECT p.id, p.body, p.uid, u.name, " + AV("u") + " AS av, p.created AS t, p.likes, p.edited FROM posts p JOIN users u ON u.id = p.uid WHERE p.thread = ? AND p.hidden = 0 ORDER BY p.created ASC LIMIT 500").bind(id),
      env.DB.prepare("SELECT uid, SUM(n) AS n FROM (SELECT uid, COUNT(*) AS n FROM posts WHERE hidden = 0 GROUP BY uid UNION ALL SELECT uid, COUNT(*) AS n FROM threads WHERE hidden = 0 GROUP BY uid) WHERE uid IN (SELECT uid FROM posts WHERE thread = ?1 UNION SELECT uid FROM threads WHERE id = ?1) GROUP BY uid").bind(id),
      env.DB.prepare("SELECT kind, id FROM forum_likes WHERE uid = ? AND ((kind = 'thread' AND id = ?) OR (kind = 'post' AND id IN (SELECT id FROM posts WHERE thread = ?)))").bind(viewer ? viewer.id : -1, id, id)]);
    await env.DB.prepare("UPDATE threads SET views = views + 1 WHERE id = ?").bind(id).run();
    const posts = {}; counts.results.forEach((c) => { posts[c.uid] = c.n; });
    return json(req, { thread: t, posts: p.results, liked: liked.results.map((x) => x.kind[0] + x.id), counts: posts });
  }

  if (req.method === "GET" && path === "/forum/newer") {
    const t = parseInt(url.searchParams.get("t"), 10), after = parseInt(url.searchParams.get("after"), 10) || 0;
    const r = await env.DB.prepare("SELECT p.id, p.body, p.uid, u.name, " + AV("u") + " AS av, p.created AS t, p.likes, p.edited FROM posts p JOIN users u ON u.id = p.uid WHERE p.thread = ? AND p.id > ? AND p.hidden = 0 ORDER BY p.id ASC LIMIT 50").bind(t, after).all();
    return json(req, { posts: r.results });
  }

  if (req.method === "GET" && path === "/forum/inbox") {
    const u = await me(req, env); if (!u) return json(req, { replies: [] });
    const at = "%@" + u.name.toLowerCase().replace(/[%_]/g, "") + "%";
    const r = await env.DB.prepare("SELECT p.id, p.thread, t.title, substr(p.body, 1, 160) AS body, p.uid, u.name, p.created AS t, CASE WHEN lower(p.body) LIKE ?2 THEN 1 ELSE 0 END AS mention FROM posts p JOIN threads t ON t.id = p.thread JOIN users u ON u.id = p.uid " +
      "WHERE p.hidden = 0 AND t.hidden = 0 AND p.uid != ?1 AND (t.uid = ?1 OR p.thread IN (SELECT thread FROM posts WHERE uid = ?1) OR lower(p.body) LIKE ?2) ORDER BY p.created DESC LIMIT 30").bind(u.id, at).all();
    return json(req, { replies: r.results });
  }

  if (req.method !== "POST" || !["/forum/like", "/forum/edit", "/forum/delete", "/forum/solve", "/forum/pin"].includes(path)) return null;
  const b = await req.json().catch(() => ({}));
  if (path === "/forum/pin") {
    if (!isMod(req)) return json(req, { error: "Moderators only." }, 403);
    await env.DB.prepare("UPDATE threads SET pinned = ? WHERE id = ?").bind(b.on ? 1 : 0, parseInt(b.id, 10) || 0).run();
    return json(req, { ok: true, on: !!b.on });
  }
  const u = await me(req, env);
  if (!u) return json(req, { error: "Make a profile first (just a name)." }, 401);
  if (u.hidden) return json(req, { error: "This profile has been paused by a moderator." }, 403);
  if (path === "/forum/solve") {
    const t = await env.DB.prepare("SELECT id, uid FROM threads WHERE id = ? AND hidden = 0").bind(parseInt(b.id, 10) || 0).first();
    if (!t) return json(req, { error: "That thread is gone." }, 404);
    if (t.uid !== u.id && !isMod(req)) return json(req, { error: "Only the person who asked can choose the answer." }, 403);
    const pid = parseInt(b.post, 10) || 0;
    if (pid && !(await env.DB.prepare("SELECT id FROM posts WHERE id = ? AND thread = ? AND hidden = 0").bind(pid, t.id).first())) return json(req, { error: "That reply is gone." }, 404);
    await env.DB.prepare("UPDATE threads SET solved = ? WHERE id = ?").bind(pid, t.id).run();
    return json(req, { ok: true, solved: pid });
  }
  const kind = b.kind === "thread" ? "thread" : b.kind === "post" ? "post" : "", id = parseInt(b.id, 10), table = kind === "thread" ? "threads" : "posts";
  if (!kind || !(id > 0)) return json(req, { error: "Unknown post." }, 400);
  const row = await env.DB.prepare("SELECT id, uid" + (kind === "post" ? ", thread" : "") + " FROM " + table + " WHERE id = ? AND hidden = 0").bind(id).first();
  if (!row) return json(req, { error: "That post is gone." }, 404);

  if (path === "/forum/like") {
    const had = await env.DB.prepare("SELECT 1 AS x FROM forum_likes WHERE kind = ? AND id = ? AND uid = ?").bind(kind, id, u.id).first();
    if (had) await env.DB.prepare("DELETE FROM forum_likes WHERE kind = ? AND id = ? AND uid = ?").bind(kind, id, u.id).run();
    else await env.DB.prepare("INSERT OR IGNORE INTO forum_likes (kind, id, uid, created) VALUES (?, ?, ?, ?)").bind(kind, id, u.id, now).run();
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM forum_likes WHERE kind = ? AND id = ?").bind(kind, id).first();
    await env.DB.prepare("UPDATE " + table + " SET likes = ? WHERE id = ?").bind(n.n, id).run();
    return json(req, { ok: true, on: !had, n: n.n });
  }
  if (row.uid !== u.id) return json(req, { error: "You can only change your own posts." }, 403);
  if (path === "/forum/edit") {
    const text = String(b.body || "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, 8000);
    if (text.length < 2) return json(req, { error: "Write something first." }, 400);
    if ((text.match(/https?:\/\//g) || []).length > 3) return json(req, { error: "That's a lot of links for one post." }, 400);
    if (kind === "thread") {
      const title = String(b.title || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
      if (title.length < 4) return json(req, { error: "Give the thread a title." }, 400);
      await env.DB.prepare("UPDATE threads SET title = ?, body = ?, edited = ? WHERE id = ?").bind(title, text, now, id).run();
    } else await env.DB.prepare("UPDATE posts SET body = ?, edited = ? WHERE id = ?").bind(text, now, id).run();
    return json(req, { ok: true, body: text, edited: now });
  }
  // delete: a post goes; a thread goes with its replies (hidden = 2 marks "removed by its author")
  if (kind === "post") {
    await env.DB.prepare("UPDATE posts SET hidden = 2 WHERE id = ?").bind(id).run();
    await env.DB.prepare("UPDATE threads SET replies = (SELECT COUNT(*) FROM posts WHERE thread = ? AND hidden = 0), solved = CASE WHEN solved = ? THEN 0 ELSE solved END WHERE id = ?").bind(row.thread, id, row.thread).run();
  } else await env.DB.prepare("UPDATE threads SET hidden = 2 WHERE id = ?").bind(id).run();
  return json(req, { ok: true });
}
