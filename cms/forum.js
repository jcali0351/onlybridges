/* ===================== ONLY BRIDGES · the forum (between the OBFOR markers in site.js; Worker forum2.js + worker.js) =====================
   forum.html (.ob-forum): topics, search, sorting (active, new, top, unanswered, solved), unread counts, pinned and solved
   threads; a thread with likes, quotes, @mentions, links to posts, editing and deleting your own posts, the answer chosen
   by whoever asked, pins for moderators, new replies arriving while you read, and a composer with formatting and a preview.
   Profiles, pictures and moderation come from cms/social.js (window.OBS). */
(function () {
  "use strict";
  var S = window.OBS; if (!S) return;
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  var api = S.api, ago = S.ago, fmt = S.fmt, avatar = S.avatar, who = S.who, ME = function () { return S.me(); };
  var CATS = [["general", "General", "Anything about bridges.", "💬"], ["spotting", "Bridge spotting", "Bridges you found, visited or want to find.", "🔭"],
    ["engineering", "Engineering", "How they stand up, and why some don't.", "📐"], ["history", "History", "Old bridges, lost bridges, and the people who built them.", "🏛"],
    ["photography", "Photography", "Shooting bridges: spots, light, lenses.", "📷"], ["trips", "Road trips", "Routes, covered-bridge loops and bridge holidays.", "🚗"],
    ["condition", "Condition and safety", "Ratings, repairs, closures and replacements.", "🔧"], ["feedback", "Site feedback", "Ideas and bugs for Only Bridges.", "💡"]];
  var CAT = {}; CATS.forEach(function (c) { CAT[c[0]] = c; });
  var SORTS = [["active", "Active"], ["new", "New"], ["top", "Top"], ["unanswered", "Unanswered"], ["solved", "Solved"]];
  function modKey() { try { return sessionStorage.getItem("ob-mod-key") || ""; } catch (e) { return ""; } }

  // ------------------------------------------------------------------ what you've read (this browser)
  function seenMap() { try { return JSON.parse(localStorage.getItem("ob-forum-seen") || "{}"); } catch (e) { return {}; } }
  function markSeen(id, replies) { var m = seenMap(); m[id] = replies; var k = Object.keys(m); if (k.length > 400) delete m[k[0]]; try { localStorage.setItem("ob-forum-seen", JSON.stringify(m)); } catch (e) {} }

  // ------------------------------------------------------------------ the writing: **bold**, *italic*, `code`, lists, quotes, links, pictures, @mentions
  function inline(s, mine) {
    return esc(s)
      .replace(/`([^`\n]{1,200})`/g, "<code>$1</code>")
      .replace(/\*\*([^*\n]{1,300})\*\*/g, "<b>$1</b>")
      .replace(/(^|[\s(])\*([^*\n]{1,300})\*(?=[\s).,!?:;]|$)/g, "$1<i>$2</i>")
      .replace(/\[([^\]\n]{1,120})\]\((https?:\/\/[^\s)<]{1,400})\)/g, '<a href="$2" rel="nofollow ugc noopener" target="_blank">$1</a>')
      .replace(/(^|[^"=])(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '$1<a href="$2" rel="nofollow ugc noopener" target="_blank">$2</a>')
      .replace(/(^|[\s(])@([A-Za-z0-9][\w.\- ]{0,28}?[A-Za-z0-9])(?=[\s.,!?:;)]|$)/g, '$1<span class="ob-at">@$2</span>')
      .replace(/\[img:(\d{1,9})\]/g, function (_, id) {
        return '<span class="ob-fimg"><a href="' + WALL + "/fp/" + id + '.jpg" target="_blank" rel="noopener"><img src="' + WALL + "/fp/" + id + '.jpg" alt="Picture shared in the forum" loading="lazy"></a>' +
          (mine ? '<button type="button" class="ob-fimg-av" data-av="' + id + '">Use as my profile photo</button>' : "") + "</span>";
      });
  }
  function format(t, mine) {
    return String(t || "").replace(/\r/g, "").split(/\n{2,}/).map(function (b) {
      var lines = b.split("\n");
      if (lines.every(function (l) { return /^> ?/.test(l); })) {
        var q = lines.map(function (l) { return l.replace(/^> ?/, ""); }).join("\n"), m = /^@([^:\n]{1,40}):\s*/.exec(q);
        return '<blockquote class="ob-pquote">' + (m ? "<b>" + esc(m[1]) + " wrote</b>" : "") + inline(m ? q.slice(m[0].length) : q, mine).replace(/\n/g, "<br>") + "</blockquote>";
      }
      if (lines.every(function (l) { return /^\s*[-*•] /.test(l); })) return "<ul>" + lines.map(function (l) { return "<li>" + inline(l.replace(/^\s*[-*•] /, ""), mine) + "</li>"; }).join("") + "</ul>";
      if (lines.every(function (l) { return /^\s*\d+[.)] /.test(l); })) return "<ol>" + lines.map(function (l) { return "<li>" + inline(l.replace(/^\s*\d+[.)] /, ""), mine) + "</li>"; }).join("") + "</ol>";
      return "<p>" + inline(b, mine).replace(/\n/g, "<br>") + "</p>";
    }).join("").replace(/<p>(<br>)*<\/p>/g, "");
  }
  function plain(t) { return String(t || "").replace(/^> .*$/gm, "").replace(/\[img:\d{1,9}\]/g, "📷").replace(/[*`]/g, "").replace(/\s+/g, " ").trim(); }

  // the composer: a toolbar, a preview, pictures, @mentions and Ctrl+Enter
  function composer(host, o) {
    host.innerHTML = '<div class="ob-cmp"><div class="ob-cmp-bar" role="toolbar" aria-label="Formatting">' +
      '<button type="button" data-f="b" title="Bold (Ctrl+B)"><b>B</b></button><button type="button" data-f="i" title="Italic (Ctrl+I)"><i>I</i></button><button type="button" data-f="link" title="Link">🔗</button>' +
      '<button type="button" data-f="quote" title="Quote">❝</button><button type="button" data-f="list" title="List">•≡</button><button type="button" data-f="code" title="Code">&lt;/&gt;</button>' +
      '<span class="ob-cmp-sp"></span><button type="button" class="ob-cmp-tab on" data-tab="write">Write</button><button type="button" class="ob-cmp-tab" data-tab="preview">Preview</button></div>' +
      '<textarea name="body" rows="' + (o.rows || 5) + '" maxlength="8000" placeholder="' + esc(o.placeholder || "Write something…") + '" aria-label="' + esc(o.label || "Your post") + '"></textarea><div class="ob-cmp-prev ob-pbody" hidden></div>' +
      '<ul class="ob-cmp-at" role="listbox" hidden></ul><div class="ob-fan-row"><button type="submit" class="ob-fan-post">' + esc(o.button || "Post") + '</button><span class="ob-small ob-cmp-hint">Ctrl+Enter to send</span><span class="ob-fan-msg" role="status"></span></div></div>';
    var ta = $("textarea", host), prev = $(".ob-cmp-prev", host), at = $(".ob-cmp-at", host);
    if (o.value) ta.value = o.value;
    S.picButton(ta, $(".ob-fan-row", host));
    function wrap(a, b, ph) {
      var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || ph;
      ta.value = ta.value.slice(0, s) + a + sel + b + ta.value.slice(e); ta.focus(); ta.setSelectionRange(s + a.length, s + a.length + sel.length);
    }
    function lines(prefix) {
      var s = ta.value.lastIndexOf("\n", ta.selectionStart - 1) + 1, e = ta.value.indexOf("\n", ta.selectionEnd); if (e < 0) e = ta.value.length;
      var block = ta.value.slice(s, e) || "text";
      ta.value = ta.value.slice(0, s) + block.split("\n").map(function (l, i) { return (typeof prefix === "function" ? prefix(i) : prefix) + l; }).join("\n") + ta.value.slice(e); ta.focus();
    }
    $(".ob-cmp-bar", host).addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var f = b.getAttribute("data-f"), tab = b.getAttribute("data-tab");
      if (f === "b") wrap("**", "**", "bold text"); else if (f === "i") wrap("*", "*", "italic text"); else if (f === "code") wrap("`", "`", "code");
      else if (f === "link") { var u = prompt("Link address (https://…)"); if (u && /^https?:\/\//.test(u)) wrap("[", "](" + u + ")", "link text"); }
      else if (f === "quote") lines("> "); else if (f === "list") lines("- ");
      if (tab) {
        [].forEach.call(host.querySelectorAll(".ob-cmp-tab"), function (x) { x.classList.toggle("on", x === b); });
        var p = tab === "preview"; prev.hidden = !p; ta.hidden = p; prev.innerHTML = p ? (format(ta.value, false) || '<p class="ob-small">Nothing to preview yet.</p>') : "";
      }
    });
    ta.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); var f = ta.closest("form"); if (f) f.requestSubmit(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === "b" || e.key === "i")) { e.preventDefault(); if (e.key === "b") wrap("**", "**", "bold text"); else wrap("*", "*", "italic text"); }
      if (!at.hidden && (e.key === "Enter" || e.key === "Tab")) { var on = $("li.on", at) || $("li", at); if (on) { e.preventDefault(); pick(on.getAttribute("data-n")); } }
      if (!at.hidden && e.key === "Escape") at.hidden = true;
      if (!at.hidden && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault(); var li = [].slice.call(at.children), i = li.indexOf($("li.on", at)); i = (i + (e.key === "ArrowDown" ? 1 : -1) + li.length) % li.length; li.forEach(function (x, k) { x.classList.toggle("on", k === i); });
      }
    });
    function pick(name) {
      var c = ta.selectionStart, s = ta.value.lastIndexOf("@", c - 1);
      ta.value = ta.value.slice(0, s) + "@" + name + " " + ta.value.slice(c); at.hidden = true; ta.focus(); ta.setSelectionRange(s + name.length + 2, s + name.length + 2);
    }
    ta.addEventListener("input", function () {
      var names = (o.people ? o.people() : []), c = ta.selectionStart, m = /(^|\s)@([\w.\- ]{0,20})$/.exec(ta.value.slice(0, c));
      if (!m || !names.length) { at.hidden = true; return; }
      var q = m[2].toLowerCase(), hits = names.filter(function (n) { return n.toLowerCase().indexOf(q) === 0 || n.toLowerCase().indexOf(" " + q) > 0; }).slice(0, 6);
      at.hidden = !hits.length; at.innerHTML = hits.map(function (n, i) { return '<li role="option" data-n="' + esc(n) + '"' + (i ? "" : ' class="on"') + ">@" + esc(n) + "</li>"; }).join("");
    });
    at.addEventListener("mousedown", function (e) { var li = e.target.closest("li"); if (li) { e.preventDefault(); pick(li.getAttribute("data-n")); } });
    return { ta: ta, reset: function () { ta.value = ""; prev.hidden = true; ta.hidden = false; var st = $(".ob-pic-strip", host); if (st) st.innerHTML = ""; [].forEach.call(host.querySelectorAll(".ob-cmp-tab"), function (x) { x.classList.toggle("on", x.getAttribute("data-tab") === "write"); }); }, msg: function (t) { $(".ob-fan-msg", host).textContent = t || ""; } };
  }

  // ------------------------------------------------------------------ the forum page
  function init(box) {
    var q = new URLSearchParams(location.search), tid = parseInt(q.get("t"), 10);
    box.innerHTML = '<div class="ob-forum-cols"><div class="ob-forum-main"><p class="ob-small">Loading the forum…</p></div><aside class="ob-forum-side"></aside></div>';
    side($(".ob-forum-side", box));
    if (tid) { if (box.parentElement) box.parentElement.classList.add("ob-forum-in-thread"); return thread($(".ob-forum-main", box), tid); }
    list($(".ob-forum-main", box), q);
  }

  function side(host) {
    var me = ME();
    host.innerHTML = '<div class="ob-side-card ob-side-me">' + (me ? avatar(me.name, false, me.av) + ' <a href="profile.html?u=' + me.id + '">' + esc(me.name) + '</a><p class="ob-small"><a href="passport.html">Your bridge passport</a> · <a href="adopt.html">Your bridges</a></p>'
      : "<h3>Join the conversation</h3><p class=\"ob-small\">Pick a name to post, reply, like and get notified. No password, no email.</p><button type=\"button\" class=\"ob-fan-post ob-f-join\">Join</button>") + "</div>" +
      (me ? '<div class="ob-side-card ob-inbox"><h3>🔔 Replies for you</h3><ol class="ob-inbox-l"><li class="ob-small">…</li></ol></div>' : "") +
      '<div class="ob-side-card ob-f-stats"></div><div class="ob-side-card"><h3>Most posts</h3><ol class="ob-lead-list ob-l3"><li class="ob-small">…</li></ol></div>' +
      '<div class="ob-side-card ob-f-rules"><h3>House rules</h3><ul><li>Be kind; argue about bridges, not people.</li><li>Share photos you took.</li><li>No ads or spam.</li><li>Report anything that breaks these: three reports hide a post.</li></ul></div>';
    host.addEventListener("click", function (e) { if (e.target.closest(".ob-f-join")) S.needProfile().then(function () { location.reload(); }).catch(function () {}); });
    if (me) {
      var seen = 0; try { seen = +localStorage.getItem("ob-inbox-seen") || 0; } catch (e) {}
      api("/forum/inbox").then(function (j) {
        var rows = (j.replies || []).slice(0, 8), fresh = rows.filter(function (r) { return r.t > seen; }).length, card = $(".ob-inbox", host);
        $("h3", card).innerHTML = "🔔 Replies for you" + (fresh ? ' <span class="ob-inbox-n">' + fresh + " new</span>" : "");
        $(".ob-inbox-l", card).innerHTML = rows.length ? rows.map(function (r) { return '<li class="' + (r.t > seen ? "new" : "") + '"><a href="forum.html?t=' + r.thread + "#p" + r.id + '"><b>' + esc(r.name) + "</b> " + (r.mention ? "mentioned you" : "replied") + " in " + esc(r.title) + "</a><small>" + esc(plain(r.body).slice(0, 80)) + " · " + ago(r.t) + "</small></li>"; }).join("")
          : '<li class="ob-small">Replies to your threads, to threads you posted in, and @mentions of you show up here.</li>';
        if (rows.length) try { localStorage.setItem("ob-inbox-seen", String(rows[0].t)); } catch (e) {}
      }).catch(function () {});
    }
    api("/leaders").then(function (j) {
      var rows = j.posters || [];
      $(".ob-l3", host).innerHTML = rows.length ? rows.slice(0, 8).map(function (r) { return "<li>" + avatar(r.name, false, r.av) + " " + who(r.id, r.name) + "<span>" + fmt(r.n) + "</span></li>"; }).join("") : '<li class="ob-small">Nobody yet. Be the first.</li>';
    }).catch(function () {});
  }

  function list(main, q) {
    var st = { cat: CAT[q.get("cat")] ? q.get("cat") : "", sort: q.get("sort") || "active", q: q.get("q") || "", page: Math.max(0, parseInt(q.get("page"), 10) || 0) };
    function url(o) { var u = new URLSearchParams(); var v = Object.assign({}, st, o || {}); if (v.cat) u.set("cat", v.cat); if (v.sort !== "active") u.set("sort", v.sort); if (v.q) u.set("q", v.q); if (v.page) u.set("page", v.page); return "forum.html" + (u.toString() ? "?" + u : ""); }
    function load() {
      main.innerHTML = '<p class="ob-small">Loading…</p>';
      api("/forum?cat=" + encodeURIComponent(st.cat) + "&sort=" + st.sort + "&q=" + encodeURIComponent(st.q) + "&page=" + st.page).then(function (j) {
        var counts = {}; (j.cats || []).forEach(function (c) { counts[c.cat] = c; });
        var stats = j.stats || {}, seen = seenMap(), sideStats = $(".ob-f-stats");
        if (sideStats) sideStats.innerHTML = '<h3>The forum</h3><ul class="ob-f-nums"><li><b>' + fmt(stats.threads) + "</b>threads</li><li><b>" + fmt((stats.threads || 0) + (stats.posts || 0)) + "</b>posts</li><li><b>" + fmt(stats.members) + "</b>members</li><li><b>" + fmt(stats.active) + "</b>active this week</li></ul>";
        main.innerHTML = '<div class="ob-f-top"><form class="ob-f-search" role="search"><input type="search" name="q" value="' + esc(st.q) + '" placeholder="Search the forum" aria-label="Search the forum"><button class="ob-lb-unit">Search</button></form>' +
          '<button type="button" class="ob-fan-post ob-f-new">+ New thread</button></div>' +
          '<div class="ob-f-cats"><a href="' + url({ cat: "", page: 0 }) + '"' + (st.cat ? "" : ' class="on"') + ">All topics</a>" + CATS.map(function (c) { var n = counts[c[0]] || {}; return '<a href="' + url({ cat: c[0], page: 0 }) + '"' + (st.cat === c[0] ? ' class="on"' : "") + ' title="' + esc(c[2]) + '">' + c[3] + " " + esc(c[1]) + (n.n ? " <small>" + n.n + "</small>" : "") + "</a>"; }).join("") + "</div>" +
          (st.cat ? '<p class="ob-f-catdesc">' + CAT[st.cat][3] + " " + esc(CAT[st.cat][2]) + "</p>" : "") +
          '<div class="ob-f-sorts" role="tablist">' + SORTS.map(function (s) { return '<a role="tab" href="' + url({ sort: s[0], page: 0 }) + '" aria-selected="' + (st.sort === s[0]) + '">' + s[1] + "</a>"; }).join("") + "</div>" +
          '<div class="ob-f-newbox"></div>' + (st.q ? '<p class="ob-small">Results for <b>' + esc(st.q) + '</b> · <a href="' + url({ q: "", page: 0 }) + '">clear</a></p>' : "") +
          (j.threads.length ? '<ol class="ob-f-threads">' + j.threads.map(function (t) {
            var fresh = seen[t.id] != null && t.replies > seen[t.id] ? t.replies - seen[t.id] : 0, unseen = seen[t.id] == null;
            return '<li class="' + (t.pinned ? "pin " : "") + (unseen ? "unread" : "") + '">' + avatar(t.name, false, t.av) + '<div class="ob-f-tmain"><a class="ob-f-tt" href="forum.html?t=' + t.id + (fresh ? "#new" : "") + '">' + (t.pinned ? '<span class="ob-f-badge pin">📌 Pinned</span>' : "") + (t.solved ? '<span class="ob-f-badge ok">✓ Solved</span>' : "") + esc(t.title) + "</a>" +
              (fresh ? ' <span class="ob-inbox-n">' + fresh + " new</span>" : "") + '<p>' + esc(plain(t.body).slice(0, 160)) + "</p><small>" + who(t.uid, t.name) + " · " + '<a href="' + url({ cat: t.cat, page: 0 }) + '">' + esc((CAT[t.cat] || ["", "General"])[1]) + "</a>" +
              (t.label ? ' · on <a href="' + esc(t.url || "#") + '">' + esc(t.label) + "</a>" : "") + " · " + (t.replies && t.lastname ? "last reply by " + esc(t.lastname) + " " + ago(t.last) : "started " + ago(t.t)) + "</small></div>" +
              '<div class="ob-f-n"><span><b>' + fmt(t.replies) + "</b>replies</span><span><b>" + fmt(t.likes) + "</b>likes</span><span><b>" + fmt(t.views) + "</b>views</span></div></li>";
          }).join("") + "</ol>" : '<div class="ob-fan-empty"><b>' + (st.q ? "Nothing matches that search." : st.sort === "unanswered" ? "Every thread has a reply. Nice work." : "No threads here yet.") + "</b> " + (st.q ? "" : "Start one!") + "</div>") +
          '<p class="ob-pager">' + (st.page ? '<a href="' + url({ page: st.page - 1 }) + '">← Newer</a> ' : "") + (j.more ? '<a href="' + url({ page: st.page + 1 }) + '">Older →</a>' : "") + "</p>";
        $(".ob-f-search", main).addEventListener("submit", function (e) { e.preventDefault(); location.href = url({ q: e.target.q.value.trim(), page: 0 }); });
        $(".ob-f-new", main).addEventListener("click", function () { newThread($(".ob-f-newbox", main), { cat: st.cat }); });
        if (q.get("new") === "1") newThread($(".ob-f-newbox", main), { cat: st.cat, bridge: q.get("bridge"), label: q.get("label"), url: q.get("url") });
      }).catch(function () { main.innerHTML = "<p>The forum isn't answering right now. Try again in a minute.</p>"; });
    }
    load();
  }

  function newThread(host, o) {
    S.needProfile().then(function () {
      host.innerHTML = '<form class="ob-f-newt"><h2>Start a thread</h2><div class="ob-f-newt-row"><label>Topic<select name="cat">' + CATS.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === (o.cat || "general") ? " selected" : "") + ">" + c[3] + " " + esc(c[1]) + "</option>"; }).join("") + "</select></label>" +
        '<label class="ob-f-title">Title<input name="title" maxlength="140" required placeholder="What do you want to talk about?"></label></div>' + (o.label ? '<p class="ob-small">About <b>' + esc(o.label) + "</b></p>" : "") + '<div class="ob-f-cmp"></div></form>';
      var f = $("form", host), c = composer($(".ob-f-cmp", f), { rows: 8, button: "Post thread", placeholder: "Say more: a question, a story, a photo…" });
      f.title.focus(); host.scrollIntoView({ block: "start", behavior: "smooth" });
      f.addEventListener("submit", function (e) {
        e.preventDefault(); c.msg("Posting…");
        api("/forum/thread", { cat: f.cat.value, title: f.title.value, body: c.ta.value, bridge: o.bridge || "", label: o.label || "", url: o.url || "" }).then(function (j) {
          if (j.ok) location.href = "forum.html?t=" + j.id; else c.msg(j.error);
        }).catch(function () { c.msg("Couldn't reach the forum. Try again."); });
      });
    }).catch(function () {});
  }

  // ------------------------------------------------------------------ a thread
  function thread(main, id) {
    api("/forum/t?id=" + id).then(function (j) {
      if (j.error) { main.innerHTML = "<p>" + esc(j.error) + ' <a href="forum.html">Back to the forum</a>.</p>'; return; }
      var t = j.thread, LK = {}, BODY = {}, counts = j.counts || {}, last = 0, mk = modKey(), people = {};
      (j.liked || []).forEach(function (k) { LK[k] = 1; });
      document.title = t.title + " | Only Bridges forum";
      var seenBefore = seenMap()[t.id];
      function post(p, first, i) {
        var k = first ? "thread" : "post", pid = first ? t.id : p.id, me = ME(), mine = me && me.id === p.uid, on = LK[k[0] + pid], n = p.likes || 0, isAns = !first && t.solved === p.id;
        BODY[k + pid] = { body: p.body, name: p.name, title: first ? t.title : "" }; people[p.name] = 1; if (!first) last = Math.max(last, p.id);
        var newMark = !first && seenBefore != null && i >= seenBefore ? ' data-new="1"' : "";
        return '<article class="ob-post' + (first ? " ob-post-op" : "") + (isAns ? " ob-answer" : "") + '" id="p' + (first ? "0" : p.id) + '" data-k="' + k + '" data-id="' + pid + '"' + newMark + ">" + avatar(p.name, false, p.av) +
          '<div><header>' + who(p.uid, p.name) + (p.uid === t.uid ? ' <span class="ob-f-badge op">OP</span>' : "") + (counts[p.uid] ? ' <span class="ob-f-flair">' + fmt(counts[p.uid]) + " post" + (counts[p.uid] > 1 ? "s" : "") + "</span>" : "") +
          ' <small><a class="ob-plink" href="#p' + (first ? "0" : p.id) + '">' + ago(p.t) + "</a>" + (p.edited ? " · edited" : "") + "</small>" + (isAns ? ' <span class="ob-f-badge ok">✓ Answer</span>' : "") + '</header><div class="ob-pbody">' + format(p.body, mine) + "</div>" +
          '<div class="ob-pacts"><button type="button" class="ob-like' + (on ? " on" : "") + '" aria-pressed="' + !!on + '">👍 <span>' + (n ? n : "Like") + "</span></button>" +
          '<button type="button" class="ob-quote">↩ Reply</button><button type="button" class="ob-copy">🔗 Link</button>' +
          (!first && me && (me.id === t.uid) ? '<button type="button" class="ob-solve">' + (isAns ? "✓ Unmark answer" : "✓ Mark as answer") + "</button>" : "") +
          (mine ? '<button type="button" class="ob-edit">✏️ Edit</button><button type="button" class="ob-del">🗑 Delete</button>' : "") +
          '<button type="button" class="ob-fan-flag" data-k="' + k + '" data-id="' + pid + '">Report</button></div></div></article>';
      }
      var ans = t.solved && j.posts.filter(function (p) { return p.id === t.solved; })[0];
      var parts = []; [{ name: t.name, av: t.av, uid: t.uid }].concat(j.posts).forEach(function (p) { if (!parts.some(function (x) { return x.uid === p.uid; })) parts.push(p); });
      main.innerHTML = '<p class="ob-back"><a href="forum.html?cat=' + esc(t.cat) + '">← ' + (CAT[t.cat] || CAT.general)[3] + " " + esc((CAT[t.cat] || ["", "General"])[1]) + '</a> · <a href="forum.html">All topics</a></p>' +
        '<h2 class="ob-thread-h">' + (t.pinned ? '<span class="ob-f-badge pin">📌</span> ' : "") + esc(t.title) + "</h2>" +
        '<div class="ob-f-meta">' + (t.solved ? '<span class="ob-f-badge ok">✓ Solved</span>' : "") + "<span>" + fmt(t.replies) + " repl" + (t.replies === 1 ? "y" : "ies") + "</span><span>" + fmt(t.views + 1) + " views</span>" +
        '<span class="ob-f-people">' + parts.slice(0, 8).map(function (p) { return avatar(p.name, false, p.av); }).join("") + "</span>" + (t.label ? '<span>About <a href="' + esc(t.url || "#") + '">' + esc(t.label) + "</a></span>" : "") +
        (mk ? '<button type="button" class="ob-lb-unit ob-f-pin">' + (t.pinned ? "Unpin" : "📌 Pin") + "</button>" : "") + "</div>" +
        (ans ? '<a class="ob-f-anslink" href="#p' + ans.id + '">✓ Answered by <b>' + esc(ans.name) + "</b>: " + esc(plain(ans.body).slice(0, 120)) + " →</a>" : "") +
        '<div class="ob-f-posts">' + post(t, true, -1) + j.posts.map(function (p, i) { return post(p, false, i); }).join("") + "</div>" +
        '<div class="ob-f-live" hidden><button type="button" class="ob-fan-post"></button></div>' +
        '<form class="ob-reply">' + avatar(ME() ? ME().name : "", false, ME() && ME().av) + '<div class="ob-f-cmp"></div></form>';
      markSeen(t.id, t.replies);
      var posts = $(".ob-f-posts", main), form = $(".ob-reply", main);
      var c = composer($(".ob-f-cmp", form), { rows: 4, button: "Reply", placeholder: ME() ? "Write a reply…" : "Write a reply… (you'll pick a name first)", label: "Your reply", people: function () { return Object.keys(people); } });
      form.addEventListener("submit", function (e) {
        e.preventDefault(); if (c.ta.value.trim().length < 2) { c.msg("Write something first."); return; }
        S.needProfile().then(function () {
          c.msg("Posting…");
          return api("/forum/reply", { id: t.id, body: c.ta.value }).then(function (r) {
            if (!r.ok) { c.msg(r.error); return; }
            c.msg(""); c.reset(); counts[r.post.uid] = (counts[r.post.uid] || 0) + 1; t.replies++;
            posts.insertAdjacentHTML("beforeend", post(r.post, false, 1e9)); markSeen(t.id, t.replies);
            var np = $("#p" + r.post.id, main); if (np) { np.classList.add("ob-post-new"); np.scrollIntoView({ block: "center" }); }
          });
        }).catch(function () {});
      });
      // new replies while you read
      var live = $(".ob-f-live", main), waiting = [];
      setInterval(function () {
        if (document.hidden) return;
        api("/forum/newer?t=" + t.id + "&after=" + last).then(function (r) {
          var fresh = (r.posts || []).filter(function (p) { return !$("#p" + p.id, main) && waiting.every(function (w) { return w.id !== p.id; }); });
          if (!fresh.length) return;
          waiting = waiting.concat(fresh); fresh.forEach(function (p) { last = Math.max(last, p.id); });
          live.hidden = false; $("button", live).textContent = "↓ " + waiting.length + " new repl" + (waiting.length > 1 ? "ies" : "y") + ": show";
        }).catch(function () {});
      }, 15000);
      $("button", live).addEventListener("click", function () {
        waiting.forEach(function (p) { t.replies++; posts.insertAdjacentHTML("beforeend", post(p, false, 1e9)); var np = $("#p" + p.id, main); if (np) np.classList.add("ob-post-new"); });
        if (waiting[0]) { var first = $("#p" + waiting[0].id, main); if (first) first.scrollIntoView({ block: "center" }); }
        waiting = []; live.hidden = true; markSeen(t.id, t.replies);
      });
      // open at a linked post, or at the first new one
      var target = /^#p\d+$/.test(location.hash) ? $(location.hash, main) : location.hash === "#new" ? $('[data-new="1"]', main) : null;
      if (target) { target.classList.add("ob-post-new"); setTimeout(function () { target.scrollIntoView({ block: "center" }); }, 60); }
      if (mk) $(".ob-f-pin", main).addEventListener("click", function (e) {
        fetch(WALL + "/forum/pin", { method: "POST", headers: { "Content-Type": "application/json", "X-Mod-Key": mk }, body: JSON.stringify({ id: t.id, on: !t.pinned }) }).then(function (r) { return r.json(); }).then(function (r) { if (r.ok) { t.pinned = r.on; e.target.textContent = r.on ? "Unpin" : "📌 Pin"; } else alert(r.error); });
      });
      main.addEventListener("click", function (e) {
        var art = e.target.closest(".ob-post"), k = art && art.getAttribute("data-k"), pid = art && +art.getAttribute("data-id"), B = art && BODY[k + pid];
        var lb = e.target.closest(".ob-like");
        if (lb && art) {
          S.needProfile().then(function () { return api("/forum/like", { kind: k, id: pid }); }).then(function (r) {
            if (!r || !r.ok) { if (r) alert(r.error); return; }
            lb.classList.toggle("on", r.on); lb.setAttribute("aria-pressed", r.on); $("span", lb).textContent = r.n ? r.n : "Like";
            if (r.on) { lb.classList.add("pop"); setTimeout(function () { lb.classList.remove("pop"); }, 400); }
          }).catch(function () {});
          return;
        }
        if (e.target.closest(".ob-quote") && B) {
          var q = plain(B.body).slice(0, 220);
          c.ta.value = "> @" + B.name + ": " + q + (q.length >= 220 ? "…" : "") + "\n\n" + c.ta.value.replace(/^> [^\n]*\n\n/, "");
          c.ta.scrollIntoView({ block: "center", behavior: "smooth" }); c.ta.focus(); c.ta.setSelectionRange(c.ta.value.length, c.ta.value.length);
          return;
        }
        var cp = e.target.closest(".ob-copy");
        if (cp && art) {
          var link = location.origin + location.pathname + "?t=" + t.id + "#" + art.id;
          if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () { cp.textContent = "✓ Copied"; setTimeout(function () { cp.textContent = "🔗 Link"; }, 2000); }); else prompt("Copy this link:", link);
          return;
        }
        var sv = e.target.closest(".ob-solve");
        if (sv && art) {
          var to = t.solved === pid ? 0 : pid;
          api("/forum/solve", { id: t.id, post: to }).then(function (r) { if (!r.ok) { alert(r.error); return; } location.href = "forum.html?t=" + t.id + (to ? "#p" + to : ""); location.reload(); });
          return;
        }
        if (e.target.closest(".ob-edit") && B) {
          var pb = $(".ob-pbody", art);
          pb.innerHTML = '<form class="ob-pedit">' + (k === "thread" ? '<input name="title" maxlength="140" value="' + esc(B.title) + '" aria-label="Title">' : "") + '<div class="ob-f-cmp"></div></form>';
          var ef = $("form", pb), ec = composer($(".ob-f-cmp", ef), { rows: 6, button: "Save", value: B.body });
          var cancel = el("button", { type: "button", "class": "ob-fan-cancel" }, "Cancel"); $(".ob-fan-row", ef).insertBefore(cancel, $(".ob-cmp-hint", ef));
          cancel.addEventListener("click", function () { pb.innerHTML = format(B.body, true); });
          ec.ta.focus();
          ef.addEventListener("submit", function (ev) {
            ev.preventDefault();
            api("/forum/edit", { kind: k, id: pid, body: ec.ta.value, title: ef.title ? ef.title.value : "" }).then(function (r) {
              if (!r.ok) { ec.msg(r.error); return; }
              B.body = r.body; if (ef.title) { B.title = ef.title.value; $(".ob-thread-h", main).textContent = B.title; }
              pb.innerHTML = format(r.body, true); var sm = $("header small", art); if (sm && !/edited/.test(sm.textContent)) sm.insertAdjacentHTML("beforeend", " · edited");
            });
          });
          return;
        }
        if (e.target.closest(".ob-del") && art) {
          if (!confirm(k === "thread" ? "Delete your whole thread, with its replies?" : "Delete your post?")) return;
          api("/forum/delete", { kind: k, id: pid }).then(function (r) {
            if (!r.ok) { alert(r.error); return; }
            if (k === "thread") location.href = "forum.html?cat=" + encodeURIComponent(t.cat); else art.remove();
          });
          return;
        }
        var ub = e.target.closest(".ob-fimg-av");
        if (ub && ME()) {
          var me = ME();
          api("/me", { name: me.name, bio: me.bio || "", home: me.home || "", avatar: +ub.getAttribute("data-av") }).then(function (r) {
            if (!r.ok) { ub.textContent = r.error || "That didn't work."; return; }
            ub.textContent = "✓ Your profile photo"; ub.disabled = true;
          });
          return;
        }
        var fl = e.target.closest(".ob-fan-flag"); if (!fl || !confirm("Report this to the moderators?")) return;
        api("/flag", { kind: fl.getAttribute("data-k"), id: +fl.getAttribute("data-id") }).then(function () { fl.textContent = "Reported"; fl.disabled = true; });
      });
    }).catch(function () { main.innerHTML = '<p>The thread couldn\'t be loaded. <a href="forum.html">Back to the forum</a>.</p>'; });
  }

  document.querySelectorAll(".ob-forum").forEach(init);
})();
