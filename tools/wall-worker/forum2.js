/* Only Bridges: more for the forum (forum2.sql): likes, editing and deleting your own posts, and your replies inbox.

   POST /forum/like     { kind: "thread"|"post", id }          like or unlike (profile needed); returns { on, n }
   POST /forum/edit     { kind, id, body, title? }             change your own thread or post
   POST /forum/delete   { kind, id }                           remove your own post, or your own thread (with its replies)
   GET  /forum/inbox                                           the newest 30 replies to threads you started or posted in
   /forum/t also returns likes, edited and the ids you liked (worker.js). */

export async function forum2(req, env, url, path, h) {
  const { json, me } = h, now = Date.now();
  if (req.method === "GET" && path === "/forum/inbox") {
    const u = await me(req, env); if (!u) return json(req, { replies: [] });
    const r = await env.DB.prepare("SELECT p.id, p.thread, t.title, substr(p.body, 1, 160) AS body, p.uid, u.name, p.created AS t FROM posts p JOIN threads t ON t.id = p.thread JOIN users u ON u.id = p.uid " +
      "WHERE p.hidden = 0 AND t.hidden = 0 AND p.uid != ?1 AND (t.uid = ?1 OR p.thread IN (SELECT thread FROM posts WHERE uid = ?1)) ORDER BY p.created DESC LIMIT 30").bind(u.id).all();
    return json(req, { replies: r.results });
  }
  if (req.method !== "POST" || !["/forum/like", "/forum/edit", "/forum/delete"].includes(path)) return null;
  const u = await me(req, env);
  if (!u) return json(req, { error: "Make a profile first (just a name)." }, 401);
  if (u.hidden) return json(req, { error: "This profile has been paused by a moderator." }, 403);
  const b = await req.json().catch(() => ({}));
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
    await env.DB.prepare("UPDATE threads SET replies = (SELECT COUNT(*) FROM posts WHERE thread = ? AND hidden = 0) WHERE id = ?").bind(row.thread, row.thread).run();
  } else await env.DB.prepare("UPDATE threads SET hidden = 2 WHERE id = ?").bind(id).run();
  return json(req, { ok: true });
}
