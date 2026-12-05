/* ===================== ONLY BRIDGES · the living parts (between the OBLIVE markers in site.js) =====================
   .ob-news        news.html: bridge closures, crashes and collapses, openings, demolitions and repairs (Worker /news, from
                   Google News every three hours), filtered by kind
   .ob-challenge   challenge.html: this month's spotter challenge and its leaderboard (Worker /challenge, from the passport)
   The homepage gets a "Live" section: the latest bridge news, the latest inspection changes (live/changes.json, built by
   tools/build_changes.py) and the challenge. A famous bridge's own page gets "In the news" when headlines name it. */
(function () {
  "use strict";
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function ago(t) { var s = (Date.now() - t) / 1000; return s < 5400 ? Math.max(1, Math.round(s / 60)) + " min ago" : s < 129600 ? Math.round(s / 3600) + " h ago" : s < 2592000 ? Math.round(s / 86400) + " days ago" : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  function getJSON(p) { return window.OBX ? window.OBX.getJSON(p) : fetch(p).then(function (r) { return r.json(); }); }
  var KIND = { closure: ["🚧", "Closure"], collapse: ["💥", "Crash or collapse"], opening: ["🎉", "Opening"], demolition: ["🏗️", "Demolition"], repair: ["🔧", "Repairs"] };
  var ONE = { closure: "closure", collapse: "crash or collapse", opening: "opening", demolition: "demolition", repair: "repair story" };
  var MANY = { closure: "closures", collapse: "crashes and collapses", opening: "openings", demolition: "demolitions", repair: "repair stories" };
  var RATING = { 9: "excellent", 8: "very good", 7: "good", 6: "satisfactory", 5: "fair", 4: "poor", 3: "serious", 2: "critical", 1: "imminent failure", 0: "failed" };
  function item(n) {
    var k = KIND[n.kind] || ["📰", "News"];
    return '<li class="ob-news-i ob-news-' + esc(n.kind) + '"><span class="ob-news-k" title="' + k[1] + '">' + k[0] + '</span><div><a class="ob-news-t" href="' + esc(n.url) + '" target="_blank" rel="noopener nofollow">' + esc(n.title) + "</a>" +
      "<small>" + esc(n.domain) + " · " + ago(n.t) + (n.page ? ' · about <a href="' + esc(n.page) + '">' + esc(n.label) + "</a>" : "") + "</small></div></li>";
  }

  // ------------------------------------------------------------------ news.html
  function initNews(box) {
    var kind = new URLSearchParams(location.search).get("kind") || "", oldest = 0;
    box.innerHTML = '<div class="ob-tabs ob-news-tabs" role="tablist"><button role="tab" data-k="">All</button>' + Object.keys(KIND).map(function (k) { return '<button role="tab" data-k="' + k + '">' + KIND[k][0] + " " + KIND[k][1] + "</button>"; }).join("") +
      '</div><p class="ob-small ob-news-sum"></p><ol class="ob-news-list"></ol><p><button type="button" class="ob-fan-cancel ob-news-more" hidden>Older stories</button></p>' +
      '<p class="ob-small">Headlines from Google News, gathered every three hours and sorted by what they say. The stories belong to their publishers: each link opens the original.</p>';
    var list = $(".ob-news-list", box), more = $(".ob-news-more", box);
    function load(reset) {
      if (reset) { list.innerHTML = '<li class="ob-small">Loading…</li>'; oldest = 0; }
      [].forEach.call(box.querySelectorAll(".ob-news-tabs button"), function (b) { b.setAttribute("aria-selected", b.getAttribute("data-k") === kind); });
      fetch(WALL + "/news?limit=40&kind=" + kind + (oldest ? "&before=" + oldest : "")).then(function (r) { return r.json(); }).then(function (j) {
        if (reset) {
          list.innerHTML = "";
          var m = {}; (j.month || []).forEach(function (x) { m[x.kind] = x.n; });
          $(".ob-news-sum", box).textContent = "The last 30 days: " + Object.keys(KIND).map(function (k) { return fmt(m[k] || 0) + " " + (m[k] === 1 ? ONE[k] : MANY[k]); }).join(", ") + ".";
        }
        list.insertAdjacentHTML("beforeend", j.news.map(item).join("") || (reset ? '<li class="ob-fan-empty">No stories of this kind yet.</li>' : ""));
        if (j.news.length) oldest = j.news[j.news.length - 1].t;
        more.hidden = j.news.length < 40;
      }).catch(function () { list.innerHTML = "<li>The news isn't answering right now. Try again in a minute.</li>"; });
    }
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".ob-news-tabs button"); if (b) { kind = b.getAttribute("data-k"); history.replaceState(null, "", kind ? "?kind=" + kind : location.pathname); load(true); }
    });
    more.addEventListener("click", function () { load(false); });
    load(true);
  }

  // ------------------------------------------------------------------ challenge.html
  function avatar(name, av) {
    if (av > 0) return '<img class="ob-fan-av ob-av-img" src="' + WALL + "/fp/" + av + '/t.jpg" alt="" loading="lazy">';
    var n = String(name || "?"), hue = 0; for (var i = 0; i < n.length; i++) hue = (hue * 31 + n.charCodeAt(i)) % 360;
    return '<span class="ob-fan-av" style="background:hsl(' + hue + ',55%,42%)" aria-hidden="true">' + esc(n.charAt(0).toUpperCase()) + "</span>";
  }
  function left(end) { var d = Math.max(0, end - Date.now()), days = Math.floor(d / 86400000); return days >= 1 ? days + " day" + (days === 1 ? "" : "s") + " left" : Math.ceil(d / 3600000) + " hours left"; }
  function initChallenge(box) {
    var me = null; try { me = JSON.parse(localStorage.getItem("ob-me") || "null"); } catch (e) {}
    box.innerHTML = '<p class="ob-small">Loading the challenge…</p>';
    fetch(WALL + "/challenge", { headers: me ? { "X-User-Key": me.key } : {} }).then(function (r) { return r.json(); }).then(function (j) {
      var t = j.theme, month = new Date(t.start).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }), unit = t.places ? "places" : "bridges";
      box.innerHTML = '<div class="ob-ch-hero"><p class="ob-ch-k">' + esc(month) + " · " + left(t.end) + "</p><h2>" + esc(t.title) + "</h2><p>" + esc(t.text) + "</p>" +
        (j.you ? '<p class="ob-ch-you">You: <b>' + fmt(j.you.score) + " " + unit + "</b>, #" + (j.board.indexOf(j.board.filter(function (x) { return x.uid === j.you.uid; })[0]) + 1) + "</p>" : "") +
        '<p><a class="ob-btn" href="passport.html">Open your passport</a> <a class="ob-btn ob-btn-alt" href="near.html">Find bridges near me</a></p></div>' +
        "<h2>Leaderboard</h2>" + (j.board.length ? '<ol class="ob-ch-board">' + j.board.map(function (x, i) {
          return '<li class="' + (i < 3 ? "ob-ch-top" : "") + (me && me.id === x.uid ? " ob-ch-me" : "") + '"><span class="ob-ch-n">' + (i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1) + "</span>" + avatar(x.name, x.av) +
            '<a href="profile.html?u=' + x.uid + '">' + esc(x.name) + "</a><b>" + fmt(x.score) + " " + unit + "</b></li>";
        }).join("") + "</ol>" : '<p class="ob-fan-empty"><b>Nobody has scored yet this month.</b> Cross a bridge that fits and add it to your passport: the first point is yours.</p>') +
        (j.last && j.last.winner ? '<p class="ob-ch-last">Last month (' + esc(j.last.title) + "): won by " + avatar(j.last.winner.name, j.last.winner.av) + ' <a href="profile.html?u=' + j.last.winner.uid + '">' + esc(j.last.winner.name) + "</a> with " + fmt(j.last.winner.score) + ".</p>" : "") +
        '<h2>How it works</h2><ul><li>Every month has a theme. Each bridge you add to your <a href="passport.html">bridge passport</a> that month and that fits the theme scores a point.</li>' +
        "<li>Mark a bridge from its page with <b>I've crossed it</b> (you need a profile: just a name).</li><li>It runs on trust: count the bridges you really crossed. The leaderboard resets on the 1st.</li></ul>";
    }).catch(function () { box.innerHTML = "<p>The challenge isn't answering right now.</p>"; });
  }

  // ------------------------------------------------------------------ the homepage: Live (at the bottom of the page)
  function home() {
    var main = $("main"); if (!main) return;
    var first = main.querySelector("section"); if (!first || $(".ob-live-home")) return;
    var sec = el("section", { "class": "ob-live-home", "aria-labelledby": "ob-live-h" }, '<div class="wrap"><h2 id="ob-live-h">Bridges right now</h2><div class="ob-live-grid">' +
      '<div class="ob-live-card ob-lc-news"><h3>🚧 In the news</h3><ol class="ob-news-list"><li class="ob-small">Loading…</li></ol><p><a href="news.html">All bridge news →</a></p></div>' +
      '<div class="ob-live-card ob-lc-changes"><h3>📉 Latest inspections</h3><p class="ob-small">Loading…</p></div>' +
      '<div class="ob-live-card ob-lc-ch"><h3>🏁 Spotter challenge</h3><p class="ob-small">Loading…</p></div></div></div>');
    main.appendChild(sec);   // at the bottom of the page
    fetch(WALL + "/news?limit=5").then(function (r) { return r.json(); }).then(function (j) { $(".ob-lc-news ol", sec).innerHTML = j.news.map(item).join("") || '<li class="ob-small">No stories yet.</li>'; }).catch(function () {});
    getJSON("live/changes.json").then(function (c) {
      $(".ob-lc-changes", sec).innerHTML = "<h3>📉 Latest inspections</h3><p>In the newest federal inventory, <b>" + fmt(c.worse) + "</b> bridges got a lower rating and <b>" + fmt(c.newpoor) + "</b> fell to poor; <b>" + fmt(c.better) + "</b> improved.</p>" +
        '<ul class="ob-lc-list">' + c.top_newpoor.slice(0, 3).map(function (x) { return '<li><a href="' + esc(x.u) + '">' + esc(x.n) + "</a><small>" + esc(x.p) + " · " + x.a + " → " + x.b + " (" + RATING[x.b] + ") · " + fmt(x.adt) + " a day</small></li>"; }).join("") + "</ul>" +
        '<p><a href="inspection-changes.html">Every change →</a></p>';
    }).catch(function () {});
    fetch(WALL + "/challenge").then(function (r) { return r.json(); }).then(function (j) {
      var t = j.theme, lead = j.board[0];
      $(".ob-lc-ch", sec).innerHTML = "<h3>🏁 Spotter challenge</h3><p><b>" + esc(t.title) + "</b> · " + left(t.end) + "</p><p>" + esc(t.text) + "</p>" +
        "<p>" + (lead ? "Leading: " + avatar(lead.name, lead.av) + " <b>" + esc(lead.name) + "</b> with " + fmt(lead.score) + "." : "Nobody has scored yet. The first point is up for grabs.") + "</p>" +
        '<p><a href="challenge.html">Join the challenge →</a></p>';
    }).catch(function () {});
  }

  // ------------------------------------------------------------------ a famous bridge's page: In the news
  function famousNews() {
    var file = location.pathname.split("/").pop() || "";
    if (!/^(world-)?bridges-.+\.html$/.test(file) || /^bridges-in-/.test(file)) return;
    var h1 = $(".tw-entry h1"); if (!h1) return;
    fetch(WALL + "/news?limit=6&page=" + encodeURIComponent(file)).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.news || !j.news.length) return;
      var sec = el("section", { "class": "ob-news-box", "aria-labelledby": "ob-news-h" }, '<h2 id="ob-news-h">In the news</h2><ol class="ob-news-list">' + j.news.map(item).join("") + '</ol><p class="ob-small"><a href="news.html">All bridge news</a></p>');
      var wrap = h1.closest(".wrap") || h1.parentNode; wrap.appendChild(sec);
    }).catch(function () {});
  }

  // the statistics page: "Show the numbers" opens the table under a chart
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".ob-st-tbtn"); if (!b) return;
    var w = b.parentNode, on = !w.classList.contains("open"); w.classList.toggle("open", on); b.textContent = on ? "Hide the numbers" : "Show the numbers";
  });
  document.querySelectorAll(".ob-news").forEach(initNews);
  document.querySelectorAll(".ob-challenge").forEach(initChallenge);
  if (/(^|\/)(index\.html)?$/.test(location.pathname)) home();
  famousNews();
})();
