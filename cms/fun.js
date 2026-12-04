/* ===================== ONLY BRIDGES · games and extras (after social.js, between the OBFUN markers in site.js) =====================
   .ob-bridgle   Bridgle: guess the day's famous bridge from a photo that zooms out with every wrong guess (fun/bridgle.json)
   .ob-bracket   Bridge Madness: 64 famous bridges, head-to-head votes, six rounds of three days (Worker /bracket)
   .ob-truss     the truss builder: build a bridge, drive a truck over it, watch it hold or break
   .ob-repair    the repair bill: what replacing every poor bridge would roughly cost, by state and county (fun/repair.json)
   .ob-films     bridges in film: famous scenes on real bridges, on a map (fun/films.json)
   On every U.S. record: "Embed this bridge's condition" (the Worker's embed.js badge) and, for bridges built or rebuilt since
   2015, a satellite slider between Esri's oldest Wayback imagery (February 2014) and today's.
   Share buttons on every bridge page, Bridgle scores and Madness picks, through the Worker's share links (/s/…), which carry a
   proper link preview for X, Facebook, Discord and the rest. */
(function () {
  "use strict";
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function getJSON(p) { return window.OBX ? window.OBX.getJSON(p) : fetch(p).then(function (r) { return r.json(); }); }
  function thumb(f, w) { return "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(String(f).replace(/ /g, "_")) + "?width=" + (w || 640); }
  function filePage(f) { return "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(String(f).replace(/ /g, "_")); }
  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, ""); }
  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  var DAY0 = Date.UTC(2026, 11, 3), today = Math.floor((Date.now() - DAY0) / 86400000);
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function leaflet(cb) {
    if (window.L && window.L.map) return cb(window.L);
    var base = [].filter.call(document.scripts, function (s) { return /site\.js(\?|$)/.test(s.src); })[0], root = base ? base.src.replace(/site\.js(\?.*)?$/, "") : "";
    document.head.appendChild(el("link", { rel: "stylesheet", href: root + "vendor/leaflet.css" }));
    var s = el("script", { src: root + "vendor/leaflet.js" }); s.onload = function () { cb(window.L); }; document.head.appendChild(s);
  }

  // ------------------------------------------------------------------ sharing
  var SH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/></svg>';
  function shareRow(url, title, text) {
    var row = el("div", { "class": "ob-share" });
    var e = encodeURIComponent, t = text || title;
    row.innerHTML = '<button type="button" class="ob-share-main">' + SH_ICON + "<span>Share</span></button>" +
      '<button type="button" class="ob-share-copy">Copy link</button>' +
      '<a class="ob-share-x" target="_blank" rel="noopener" href="https://x.com/intent/post?text=' + e(t) + "&url=" + e(url) + '">X</a>' +
      '<a class="ob-share-fb" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + e(url) + '">Facebook</a>' +
      '<a class="ob-share-rd" target="_blank" rel="noopener" href="https://www.reddit.com/submit?url=' + e(url) + "&title=" + e(title) + '">Reddit</a>' +
      '<a class="ob-share-wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + e(t + " " + url) + '">WhatsApp</a>' +
      '<a class="ob-share-pin" target="_blank" rel="noopener" href="#">Pinterest</a>' +
      '<button type="button" class="ob-share-ig">Instagram</button>';
    var main = $(".ob-share-main", row), copy = $(".ob-share-copy", row);
    // the picture to pin or post: the page's own photo, else its link preview picture
    function pic() {
      var im = [].filter.call(document.querySelectorAll("main img"), function (i) { return i.naturalWidth >= 300 && !i.hidden && i.offsetParent; })[0];
      var og = document.querySelector('meta[property="og:image"]');
      return im ? im.currentSrc || im.src : og ? og.content : "";
    }
    var pin = $(".ob-share-pin", row);
    pin.addEventListener("click", function () { var m = pic(); pin.href = "https://www.pinterest.com/pin/create/button/?url=" + e(url) + (m ? "&media=" + e(m) : "") + "&description=" + e(t); });
    pin.addEventListener("mouseenter", function () { pin.dispatchEvent(new Event("click")); });
    // Instagram has no share link: share the photo through the phone's share sheet, or copy the link, save the photo and open Instagram
    var ig = $(".ob-share-ig", row);
    ig.addEventListener("click", function () {
      var m = pic(), say = function (s) { ig.textContent = s; setTimeout(function () { ig.textContent = "Instagram"; }, 4000); };
      var fallback = function (blob) {
        if (navigator.clipboard) navigator.clipboard.writeText(url).catch(function () {});
        if (blob) { var a = el("a", { href: URL.createObjectURL(blob), download: (title.split("|")[0].trim().replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "bridge") + ".jpg" }); document.body.appendChild(a); a.click(); a.remove(); }
        say(blob ? "✓ Photo saved, link copied" : "✓ Link copied");
        window.open("https://www.instagram.com/", "_blank", "noopener");
      };
      if (!m) return fallback(null);
      fetch(m).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
        var f = new File([b], "bridge.jpg", { type: b.type || "image/jpeg" });
        if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: title, text: t + " " + url }).catch(function () {});
        else fallback(b);
      }).catch(function () { fallback(null); });
    });
    if (!navigator.share) main.hidden = true;
    main.addEventListener("click", function () { navigator.share({ title: title, text: text || "", url: url }).catch(function () {}); });
    copy.addEventListener("click", function () {
      var done = function () { copy.textContent = "✓ Link copied"; setTimeout(function () { copy.textContent = "Copy link"; }, 2500); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt("Copy this link:", url); });
      else prompt("Copy this link:", url);
    });
    return row;
  }
  // a Share row on every bridge page: U.S. records, OpenStreetMap records and the famous bridges' own pages
  function bridgeShare() {
    var q = new URLSearchParams(location.search), file = location.pathname.split("/").pop(), url = "", spot = null;
    var made = null;
    function place() {
      if (made && document.contains(made)) { if (spot && document.contains(spot) && spot.nextElementSibling !== made) spot.parentNode.insertBefore(made, spot.nextSibling); return true; }
      if ($(".ob-record[data-static]")) { spot = $(".ob-record h1 + .ob-lead"); url = location.origin + location.pathname; }
      else if (file === "bridge.html" && q.get("id")) { spot = $(".ob-record h1 + .ob-lead"); url = WALL + "/s/b/" + encodeURIComponent(q.get("id")); }
      else if (file === "osm-bridge.html" && q.get("id") && q.get("c")) { spot = $(".ob-orecord h1 + .ob-lead"); url = WALL + "/s/o/" + encodeURIComponent(q.get("c").toUpperCase()) + "/" + encodeURIComponent(q.get("id")); }
      else if ($(".tw-entry h1") && /(^|-)bridges?-/.test(file)) { spot = $(".tw-entry h1"); url = location.origin + location.pathname; }
      else return true;
      if (!spot) return false;
      var h1 = document.querySelector("main h1"), name = h1 ? h1.textContent.trim() : "This bridge";
      var row = shareRow(url, name + " | Only Bridges", name + " on Only Bridges"); row.classList.add("ob-share-bridge");
      spot.parentNode.insertBefore(row, spot.nextSibling); made = row;
      return true;
    }
    place();
    // records draw themselves (and may redraw) after the page loads: keep the row in place for a while
    var mo = new MutationObserver(function () { place(); });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 20000);
  }

  // ------------------------------------------------------------------ Bridgle
  var ZOOM = [7, 4.6, 3.2, 2.2, 1.5, 1];
  function initBridgle(box) {
    box.innerHTML = '<p class="ob-small">Loading today\'s bridge…</p>';
    getJSON("fun/bridgle.json").then(function (D) {
      var pool = D.pool.slice(0, 1500), n = today + 1, r = rng(today * 7919 + 17);
      var pick = pool[Math.floor(r() * pool.length)], ox = 25 + r() * 50, oy = 25 + r() * 50, key = "ob-bridgle-" + n;
      var st = store(key) || { guesses: [], done: false, won: false }, stats = store("ob-bridgle-stats") || { played: 0, won: 0, streak: 0, best: 0, last: 0 };
      var NAMES = D.names;
      function hint(i) {
        var h = [];
        if (i >= 2) h.push("Country: <b>" + esc(pick[3]) + "</b>");
        if (i >= 3 && pick[5]) h.push("Type: <b>" + esc(pick[5]) + "</b>");
        if (i >= 4 && pick[4]) h.push("Built: <b>" + esc(pick[4] < 0 ? -pick[4] + " BC" : pick[4]) + "</b>");
        return h.join(" · ");
      }
      function grid() { return st.guesses.map(function (g) { return fold(g) === fold(pick[0]) ? "🟩" : "🟥"; }).join("") + (st.done && !st.won ? "⬛" : ""); }
      function draw() {
        var i = st.guesses.length, z = st.done ? 1 : ZOOM[Math.min(i, 5)];
        box.innerHTML = '<div class="ob-bg-top"><b>Bridgle #' + n + '</b><span>' + (st.done ? (st.won ? "Solved in " + i + "/6" : "Out of guesses") : "Guess " + (i + 1) + " of 6") + "</span></div>" +
          '<div class="ob-bg-pic"><img src="' + esc(thumb(pick[2], 1200)) + '" alt="Today\'s mystery bridge" style="transform:scale(' + z + ");transform-origin:" + ox + "% " + oy + '%"></div>' +
          '<p class="ob-bg-hint">' + (hint(i) || "Each wrong guess zooms out. Hints from the third guess.") + "</p>" +
          '<ol class="ob-bg-guesses">' + st.guesses.map(function (g) { var ok = fold(g) === fold(pick[0]); return '<li class="' + (ok ? "ok" : "no") + '">' + (ok ? "✓ " : "✗ ") + esc(g) + "</li>"; }).join("") + "</ol>" +
          (st.done ? '<div class="ob-bg-end"><h2>' + (st.won ? "You got it!" : "It was…") + '</h2><p class="ob-bg-ans"><a href="' + esc(pick[1]) + '">' + esc(pick[0]) + "</a> · " + esc(pick[3]) + "</p>" +
            '<p class="ob-bg-stats"><span><b>' + stats.played + "</b>played</span><span><b>" + (stats.played ? Math.round(stats.won / stats.played * 100) : 0) + "%</b>won</span><span><b>" + stats.streak + "</b>streak</span><span><b>" + stats.best + "</b>best</span></p>" +
            '<p><button type="button" class="ob-fan-post ob-bg-share">Share result</button> <a class="ob-btn ob-btn-alt" href="' + esc(pick[1]) + '">Meet the bridge</a></p><p class="ob-small">A new bridge every day at midnight UTC. Photo: <a href="' + esc(filePage(pick[2])) + '">Wikimedia Commons</a> (see the file page for its author and licence).</p></div>'
            : '<form class="ob-bg-form" autocomplete="off"><label class="ob-sr" for="ob-bg-q">Your guess</label><input id="ob-bg-q" placeholder="Type a bridge name…" required><ul class="ob-bg-sug" role="listbox"></ul><button type="submit" class="ob-fan-post">Guess</button><button type="button" class="ob-fan-cancel ob-bg-skip">Skip</button></form>');
        var f = $(".ob-bg-form", box);
        if (f) {
          var inp = $("input", f), sug = $(".ob-bg-sug", f);
          inp.addEventListener("input", function () {
            var q = fold(inp.value); if (q.length < 2) { sug.innerHTML = ""; return; }
            sug.innerHTML = NAMES.filter(function (x) { return fold(x).indexOf(q) >= 0; }).slice(0, 8).map(function (x) { return '<li role="option" tabindex="-1">' + esc(x) + "</li>"; }).join("");
          });
          sug.addEventListener("mousedown", function (e) { var li = e.target.closest("li"); if (li) { e.preventDefault(); inp.value = li.textContent; sug.innerHTML = ""; f.requestSubmit(); } });
          f.addEventListener("submit", function (e) { e.preventDefault(); guess(inp.value.trim()); });
          $(".ob-bg-skip", f).addEventListener("click", function () { guess("(skipped)"); });
          inp.focus();
        }
        var sh = $(".ob-bg-share", box);
        if (sh) sh.addEventListener("click", function () {
          var g = st.won ? st.guesses.length : "X", link = WALL + "/s/bridgle?n=" + n + "&g=" + g, t = "Bridgle #" + n + " " + g + "/6\n" + grid();
          if (navigator.share) navigator.share({ text: t, url: link }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + "\n" + link).then(function () { sh.textContent = "✓ Copied"; });
        });
      }
      function guess(g) {
        if (!g || st.done) return;
        st.guesses.push(g);
        if (fold(g) === fold(pick[0])) { st.done = st.won = true; }
        else if (st.guesses.length >= 6) st.done = true;
        if (st.done) {
          stats.played++; if (st.won) { stats.won++; stats.streak = stats.last === n - 1 ? stats.streak + 1 : 1; stats.best = Math.max(stats.best, stats.streak); } else stats.streak = 0;
          stats.last = n; store("ob-bridgle-stats", stats);
        }
        store(key, st); draw();
      }
      draw();
    }).catch(function () { box.innerHTML = "<p>Today's bridge couldn't be loaded.</p>"; });
  }

  // ------------------------------------------------------------------ Bridge Madness
  function seedOrder(n) { var o = [1]; while (o.length < n) { var m = o.length * 2 + 1, nx = []; o.forEach(function (s) { nx.push(s, m - s); }); o = nx; } return o; }
  var RNAMES = ["Round of 64", "Round of 32", "Sweet 16", "Elite 8", "Final 4", "The final"];
  function initBracket(box) {
    box.innerHTML = '<p class="ob-small">Loading the bracket…</p>';
    Promise.all([getJSON("fun/bracket.json"), fetch(WALL + "/bracket").then(function (r) { return r.json(); })]).then(function (a) {
      var pool = a[0], B = a[1], s = B.season || 1, cur = B.now || {};
      // the field: season 1 is the 64 best known; later seasons draw 64 of the best-known 192 at random, seeded by the season
      var field = pool.slice(0, 64);
      if (s > 1) { var r = rng(s * 104729), c = pool.slice(); for (var i = c.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = c[i]; c[i] = c[j]; c[j] = t; } field = c.slice(0, 64); }
      var seeds = field.map(function (b, i) { return { b: b, seed: i + 1 }; }), order = seedOrder(64).map(function (sd) { return seeds[sd - 1]; });
      var count = {}, mine = {}; (B.counts || []).forEach(function (x) { count[x.r + ":" + x.m + ":" + x.p] = x.n; }); (B.mine || []).forEach(function (x) { mine[x.r + ":" + x.m] = x.p; });
      var rounds = [order], r0 = cur.r < 0 ? 6 : cur.r;
      for (var rr = 0; rr < 6; rr++) {
        var prev = rounds[rr], next = [];
        for (var m = 0; m < prev.length / 2; m++) {
          var A = prev[2 * m], Bb = prev[2 * m + 1];
          if (rr >= r0 || !A || !Bb) { next.push(null); continue; }
          var va = count[rr + ":" + m + ":0"] || 0, vb = count[rr + ":" + m + ":1"] || 0;
          next.push(va > vb ? A : vb > va ? Bb : (A.seed < Bb.seed ? A : Bb));
        }
        rounds.push(next);
      }
      var show = Math.min(r0, 5), champ = r0 >= 6 ? rounds[6][0] : null;
      function card(x, rr, m, p) {
        if (!x) return '<div class="ob-bm-b ob-bm-tbd">To be decided</div>';
        var v = count[rr + ":" + m + ":" + p] || 0, other = count[rr + ":" + m + ":" + (1 - p)] || 0, tot = v + other, open = rr === cur.r, mineP = mine[rr + ":" + m] === p;
        var won = rr < r0 && rounds[rr + 1][m] === x;
        return '<button type="button" class="ob-bm-b' + (mineP ? " mine" : "") + (rr < r0 ? (won ? " won" : " lost") : "") + '"' + (open ? ' data-v="' + rr + ":" + m + ":" + p + '"' : " disabled") + ">" +
          '<img src="' + esc(thumb(x.b[2], 240)) + '" alt="" loading="lazy"><span><small>' + x.seed + "</small> " + esc(x.b[0]) + "<em>" + esc(x.b[3]) + "</em></span>" +
          (tot && (rr < r0 || mine[rr + ":" + m] != null) ? '<i style="width:' + Math.round(v / tot * 100) + '%"></i><b>' + Math.round(v / tot * 100) + "%</b>" : "") + "</button>";
      }
      function draw(rr) {
        var list = rounds[rr], left = cur.ends ? Math.max(0, cur.ends - Date.now()) : 0;
        box.innerHTML = '<div class="ob-bm-head"><div><b>Season ' + s + "</b> · " + (r0 >= 6 ? "Champion crowned. A new season starts " + new Date(cur.next).toLocaleDateString("en-US", { month: "long", day: "numeric" }) + "." :
            esc(RNAMES[r0]) + " is open · voting closes in " + Math.floor(left / 3600000) + " h " + Math.floor(left / 60000) % 60 + " min") + "</div></div>" +
          (champ ? '<div class="ob-bm-champ"><img src="' + esc(thumb(champ.b[2], 800)) + '" alt=""><div><small>Season ' + s + ' champion</small><h2><a href="' + esc(champ.b[1]) + '">' + esc(champ.b[0]) + "</a></h2><p>" + esc(champ.b[3]) + "</p></div></div>" : "") +
          '<div class="ob-tabs" role="tablist">' + RNAMES.map(function (nm, i) { return '<button role="tab" aria-selected="' + (i === rr) + '" data-r="' + i + '"' + (i > Math.min(r0, 5) ? " disabled" : "") + ">" + esc(nm) + "</button>"; }).join("") + "</div>" +
          '<div class="ob-bm-grid">' + Array.apply(null, Array(list.length / 2)).map(function (_, m) { return '<div class="ob-bm-m">' + card(list[2 * m], rr, m, 0) + '<span class="ob-bm-vs">vs</span>' + card(list[2 * m + 1], rr, m, 1) + "</div>"; }).join("") + "</div>" +
          '<p class="ob-small">One vote per match; you can change it until the round closes. Ties go to the higher seed. Photos: Wikimedia Commons (credits on each bridge\'s page).</p>';
      }
      box.addEventListener("click", function (e) {
        var t = e.target.closest("[data-r]"); if (t && !t.disabled) { draw(+t.getAttribute("data-r")); return; }
        var v = e.target.closest("[data-v]"); if (!v) return;
        var p = v.getAttribute("data-v").split(":").map(Number);
        fetch(WALL + "/bracket/vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: s, r: p[0], m: p[1], p: p[2] }) }).then(function (r) { return r.json(); }).then(function (j) {
          if (!j.ok) { alert(j.error); return; }
          mine[p[0] + ":" + p[1]] = p[2]; count[p[0] + ":" + p[1] + ":0"] = 0; count[p[0] + ":" + p[1] + ":1"] = 0;
          (j.counts || []).forEach(function (x) { count[p[0] + ":" + p[1] + ":" + x.p] = x.n; });
          draw(p[0]);
          var me = rounds[p[0]][2 * p[1] + p[2]], vs = rounds[p[0]][2 * p[1] + 1 - p[2]];
          if (me) {
            var bar = el("div", { "class": "ob-bm-share" }, "<p>You picked <b>" + esc(me.b[0]) + "</b>" + (vs ? " over " + esc(vs.b[0]) : "") + ". Get your friends to back it:</p>");
            bar.appendChild(shareRow(WALL + "/s/madness?b=" + pool.indexOf(me.b) + "&o=" + (vs ? pool.indexOf(vs.b) : -1), "I'm backing " + me.b[0] + " in Bridge Madness", "I'm backing " + me.b[0] + (vs ? " over " + vs.b[0] : "") + " in Bridge Madness. Vote:"));
            var head = $(".ob-bm-head", box); head.parentNode.insertBefore(bar, head.nextSibling);
          }
        });
      });
      draw(show);
    }).catch(function () { box.innerHTML = "<p>The bracket couldn't be loaded.</p>"; });
  }

  // ------------------------------------------------------------------ the truss builder
  function initTruss(box) {
    box.innerHTML = '<div class="ob-tr-bar"><span class="ob-tr-mode"><button type="button" data-m="wood" class="on">Wood beam ($100)</button><button type="button" data-m="steel">Steel beam ($250)</button><button type="button" data-m="del">Remove</button></span>' +
      '<span class="ob-tr-cost">Budget used: <b>$0</b></span><button type="button" class="ob-fan-post ob-tr-go">▶ Drive the truck</button><button type="button" class="ob-fan-cancel ob-tr-reset">Start over</button></div>' +
      '<canvas class="ob-tr-cv" width="960" height="460" aria-label="Truss builder: click two joints to join them with a beam"></canvas>' +
      '<p class="ob-small ob-tr-msg" role="status">Click a joint, then another joint, to lay a beam between them. Click empty space above or below the deck to add a joint. The deck joints sit on the dashed line; the two red ones are fixed to the cliffs. Triangles are strong; squares fold.</p>';
    var cv = $("canvas", box), cx = cv.getContext("2d"), msg = $(".ob-tr-msg", box), mode = "wood", sel = -1, running = false, raf = 0;
    var W = 960, H = 460, DY = 270, X0 = 140, X1 = 820, NDECK = 7, MAT = { wood: { k: 1, lim: .01, c: 100, col: "#B9772E" }, steel: { k: 2.2, lim: .02, c: 250, col: "#5E7EA3" }, deck: { k: 1.6, lim: .005, c: 0, col: "#333" } };   // tuned so a bare deck or a frame without diagonals falls and a triangulated truss holds
    var N, E, truck;
    function reset() {
      N = []; E = [];
      for (var i = 0; i < NDECK; i++) N.push({ x: X0 + (X1 - X0) * i / (NDECK - 1), y: DY, fixed: i === 0 || i === NDECK - 1, deck: true });
      for (var j = 0; j < NDECK - 1; j++) E.push(edge(j, j + 1, "deck"));
      running = false; cancelAnimationFrame(raf); truck = null; sel = -1; paint(); cost();
    }
    function edge(a, b, m) { var dx = N[b].x - N[a].x, dy = N[b].y - N[a].y; return { a: a, b: b, m: m, rest: Math.sqrt(dx * dx + dy * dy), broken: false, strain: 0 }; }
    function cost() { $(".ob-tr-cost b", box).textContent = "$" + fmt(E.reduce(function (s, e) { return s + MAT[e.m].c; }, 0)); }
    function near(x, y) { for (var i = 0; i < N.length; i++) if (Math.hypot(N[i].x - x, N[i].y - y) < 14) return i; return -1; }
    function paint() {
      cx.clearRect(0, 0, W, H);
      var g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#CFE6F5"); g.addColorStop(1, "#EEF5F9"); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      cx.fillStyle = "#4C7FA6"; cx.fillRect(X0, H - 60, X1 - X0, 60);
      cx.fillStyle = "#7A6A55"; cx.fillRect(0, DY, X0, H - DY); cx.fillRect(X1, DY, W - X1, H - DY);
      cx.fillStyle = "#5E8C4A"; cx.fillRect(0, DY - 6, X0, 6); cx.fillRect(X1, DY - 6, W - X1, 6);
      if (!running) { cx.setLineDash([6, 6]); cx.strokeStyle = "rgba(0,0,0,.25)"; cx.beginPath(); cx.moveTo(X0, DY); cx.lineTo(X1, DY); cx.stroke(); cx.setLineDash([]); }
      E.forEach(function (e) {
        if (e.broken) return;
        var s = Math.min(1, Math.abs(e.strain) / MAT[e.m].lim), a = N[e.a], b = N[e.b];
        cx.strokeStyle = running ? "rgb(" + Math.round(60 + 195 * s) + "," + Math.round(160 - 120 * s) + ",60)" : MAT[e.m].col;
        cx.lineWidth = e.m === "deck" ? 8 : e.m === "steel" ? 6 : 5; cx.lineCap = "round";
        cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke();
      });
      N.forEach(function (n, i) { cx.fillStyle = n.fixed ? "#B3261E" : i === sel ? "#E8B04A" : "#1F2A36"; cx.beginPath(); cx.arc(n.x, n.y, n.fixed ? 8 : 6, 0, 7); cx.fill(); });
      if (truck) { cx.fillStyle = "#E07B39"; cx.fillRect(truck.x - 26, truck.y - 30, 52, 24); cx.fillStyle = "#1F2A36"; cx.beginPath(); cx.arc(truck.x - 15, truck.y - 4, 6, 0, 7); cx.arc(truck.x + 15, truck.y - 4, 6, 0, 7); cx.fill(); }
    }
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
    cv.addEventListener("click", function (e) {
      if (running) return;
      var p = pos(e), i = near(p.x, p.y);
      if (mode === "del") {
        if (i >= 0 && !N[i].deck) { E = E.filter(function (x) { return x.a !== i && x.b !== i; }); N.splice(i, 1); E.forEach(function (x) { if (x.a > i) x.a--; if (x.b > i) x.b--; }); }
        else { var best = -1, bd = 12; E.forEach(function (x, k) { if (x.m === "deck") return; var a = N[x.a], b = N[x.b], t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (x.rest * x.rest))), d = Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y); if (d < bd) { bd = d; best = k; } }); if (best >= 0) E.splice(best, 1); }
        paint(); cost(); return;
      }
      if (i < 0) { if (p.x < X0 - 40 || p.x > X1 + 40 || Math.abs(p.y - DY) < 18 || p.y < 30 || p.y > H - 70) return; N.push({ x: Math.round(p.x / 10) * 10, y: Math.round(p.y / 10) * 10 }); i = N.length - 1; }
      if (sel < 0) sel = i;
      else if (sel !== i) {
        var len = Math.hypot(N[sel].x - N[i].x, N[sel].y - N[i].y);
        if (len > 260) msg.textContent = "That beam is too long: keep beams under 260 pixels.";
        else if (!E.some(function (x) { return (x.a === sel && x.b === i) || (x.a === i && x.b === sel); })) E.push(edge(sel, i, mode));
        sel = -1;
      } else sel = -1;
      paint(); cost();
    });
    $(".ob-tr-mode", box).addEventListener("click", function (e) { var b = e.target.closest("[data-m]"); if (!b) return; mode = b.getAttribute("data-m"); [].forEach.call(box.querySelectorAll("[data-m]"), function (x) { x.classList.toggle("on", x === b); }); sel = -1; paint(); });
    $(".ob-tr-reset", box).addEventListener("click", reset);
    $(".ob-tr-go", box).addEventListener("click", function () {
      if (running) return; running = true; sel = -1;
      N.forEach(function (n) { n.ox = n.x; n.oy = n.y; n.px = n.x; n.py = n.y; });
      E.forEach(function (e) { e.broken = false; e.strain = 0; });
      truck = { x: 40, y: DY, v: 1.6 }; msg.textContent = "Here comes the truck…";
      var steps = 0, deckIdx = N.map(function (n, i) { return n.deck ? i : -1; }).filter(function (i) { return i >= 0; });
      (function tick() {
        for (var sub = 0; sub < 8; sub++) {
          N.forEach(function (n) { if (n.fixed) return; var vx = (n.x - n.px) * .99, vy = (n.y - n.py) * .99; n.px = n.x; n.py = n.y; n.x += vx; n.y += vy + .03; });
          // the truck's weight on the deck joints under it
          if (truck.x > X0 && truck.x < X1) {
            var seg = (truck.x - X0) / ((X1 - X0) / (NDECK - 1)), k = Math.floor(seg), f = seg - k, a = N[deckIdx[k]], b = N[deckIdx[Math.min(k + 1, NDECK - 1)]];
            if (a && !a.fixed) a.y += .3 * (1 - f); if (b && !b.fixed) b.y += .3 * f;
            truck.y = a && b ? a.y + (b.y - a.y) * f : DY;
          } else truck.y = DY;
          for (var it = 0; it < 6; it++) E.forEach(function (e) {
            if (e.broken) return;
            var a = N[e.a], b = N[e.b], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, diff = (d - e.rest) / d, kk = .5 * Math.min(1, MAT[e.m].k * .5);
            e.strain = (d - e.rest) / e.rest;
            if (Math.abs(e.strain) > MAT[e.m].lim) { e.broken = true; return; }
            if (!a.fixed) { a.x += dx * diff * kk; a.y += dy * diff * kk; } if (!b.fixed) { b.x -= dx * diff * kk; b.y -= dy * diff * kk; }
          });
        }
        truck.x += truck.v; steps++;
        paint();
        var fell = truck.y > H - 70 || N.some(function (n) { return n.y > H; });
        if (fell) { running = false; msg.textContent = "💥 The bridge gave way. Red beams were overloaded: add triangles above or below the deck, or use steel where it's red."; return; }
        if (truck.x > W - 30) { running = false; var broke = E.filter(function (e) { return e.broken; }).length; msg.textContent = broke ? "The truck made it, but " + broke + " beam" + (broke > 1 ? "s" : "") + " snapped. Strengthen them and try again." : "✅ It held! Your bridge cost " + $(".ob-tr-cost b", box).textContent + ". Can you build it cheaper?"; return; }
        raf = requestAnimationFrame(tick);
      })();
    });
    reset();
  }

  // ------------------------------------------------------------------ the repair bill
  function money(usd) { return usd >= 1e9 ? "$" + (usd / 1e9).toFixed(1) + " billion" : usd >= 1e6 ? "$" + (usd / 1e6).toFixed(1) + " million" : "$" + fmt(Math.round(usd / 1000) * 1000); }
  function initRepair(box) {
    box.innerHTML = '<p class="ob-small">Adding up the bill…</p>';
    getJSON("fun/repair.json").then(function (R) {
      var S = R.states, ks = Object.keys(S).sort(function (a, b) { return S[b].m2 - S[a].m2; }), tot = ks.reduce(function (s, k) { return s + S[k].m2; }, 0) * R.cost_m2, poor = ks.reduce(function (s, k) { return s + S[k].poor; }, 0);
      box.innerHTML = '<div class="ob-rp-big"><small>Replacing every bridge rated poor in the United States would cost roughly</small><b>' + money(tot) + "</b><span>" + fmt(poor) + " bridges · " + fmt(Math.round(ks.reduce(function (s, k) { return s + S[k].m2; }, 0))) + " m² of deck</span></div>" +
        '<label class="ob-rp-pick">See a state <select><option value="">All states</option>' + ks.slice().sort(function (a, b) { return S[a].name < S[b].name ? -1 : 1; }).map(function (k) { return '<option value="' + k + '">' + esc(S[k].name) + "</option>"; }).join("") + "</select></label>" +
        '<div class="ob-rp-out"></div><p class="ob-small">How it\'s estimated: each poor bridge\'s deck area from its length and lanes in the National Bridge Inventory (3.66 m a lane plus 2.4 m of shoulders, or 8 m when the lanes aren\'t recorded), times an assumed $350 per square foot (about $' + fmt(R.cost_m2) + " per m²) to replace it. Real costs vary widely with the site, the river and the traffic: treat it as an order of magnitude, not a budget. <a href=\"downloads.html\">Download the numbers</a>.</p>";
      var out = $(".ob-rp-out", box), maxM = S[ks[0]].m2;
      function all() {
        out.innerHTML = '<ol class="ob-rp-bars">' + ks.map(function (k) { var s = S[k]; return '<li><button type="button" data-st="' + k + '"><span>' + esc(s.name) + "</span><i style=\"width:" + Math.max(1, s.m2 / maxM * 100).toFixed(1) + '%"></i><b>' + money(s.m2 * R.cost_m2) + "</b><small>" + fmt(s.poor) + " poor of " + fmt(s.n) + "</small></button></li>"; }).join("") + "</ol>";
      }
      function one(k) {
        var s = S[k], cs = Object.keys(s.counties).map(function (c) { return s.counties[c]; }).sort(function (a, b) { return b[2] - a[2]; }), mx = cs.length ? cs[0][2] : 1;
        out.innerHTML = "<h2>" + esc(s.name) + ": " + money(s.m2 * R.cost_m2) + '</h2><p>' + fmt(s.poor) + " of " + fmt(s.n) + " bridges are rated poor. <a href=\"directory.html?st=" + k + "&cond=P\">See them all</a>.</p>" +
          '<ol class="ob-rp-bars">' + cs.map(function (c) { return '<li><a href="directory.html?st=' + k + "&q=" + encodeURIComponent(String(c[0]).replace(/\s+(County|Parish|Borough|Census Area|Municipality)$/, "")) + '"><span>' + esc(c[0]) + '</span><i style="width:' + Math.max(1, c[2] / mx * 100).toFixed(1) + '%"></i><b>' + money(c[2] * R.cost_m2) + "</b><small>" + fmt(c[1]) + " poor of " + fmt(c[3]) + "</small></a></li>"; }).join("") + "</ol>";
      }
      $("select", box).addEventListener("change", function (e) { e.target.value ? one(e.target.value) : all(); });
      out.addEventListener("click", function (e) { var b = e.target.closest("[data-st]"); if (b) { $("select", box).value = b.getAttribute("data-st"); one(b.getAttribute("data-st")); box.scrollIntoView({ behavior: "smooth" }); } });
      all();
    }).catch(function () { box.innerHTML = "<p>The numbers couldn't be loaded.</p>"; });
  }

  // ------------------------------------------------------------------ bridges in film
  function initFilms(box) {
    getJSON("fun/films.json").then(function (F) {
      box.innerHTML = '<div class="ob-films-map"></div><div class="ob-films-grid">' + F.map(function (f, i) {
        return '<article class="ob-film" id="film-' + i + '">' + (f.img ? '<img src="' + esc(thumb(f.img, 640)) + '" alt="' + esc(f.bridge) + '" loading="lazy">' : "") + '<div><p class="ob-film-k">' + esc(f.film) + " · " + f.year + "</p><h3>" + (f.page ? '<a href="' + esc(f.page) + '">' + esc(f.bridge) + "</a>" : esc(f.bridge)) + "</h3><p>" + esc(f.scene) + "</p>" + (f.country ? "<small>" + esc(f.country) + "</small>" : "") + "</div></article>";
      }).join("") + '</div><p class="ob-small">Bridge photos: Wikimedia Commons (credits on each bridge\'s page). Film titles and years are facts; no stills or clips are shown.</p>';
      leaflet(function (L) {
        var m = L.map($(".ob-films-map", box), { scrollWheelZoom: false, worldCopyJump: true }).setView([42, -30], 2);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m);
        var seen = {};
        F.forEach(function (f, i) {
          if (f.lat == null) return; var k = f.lat + "," + f.lon; seen[k] = (seen[k] || []).concat(f.film + " (" + f.year + ")");
          L.circleMarker([f.lat, f.lon], { radius: 8, color: "#fff", weight: 2, fillColor: "#E07B39", fillOpacity: 1 }).bindTooltip(f.bridge + ": " + seen[k].join(", ")).on("click", function () { var a = document.getElementById("film-" + i); if (a) a.scrollIntoView({ behavior: "smooth", block: "center" }); }).addTo(m);
        });
      });
    }).catch(function () { box.innerHTML = "<p>The films couldn't be loaded.</p>"; });
  }

  // ------------------------------------------------------------------ on U.S. records: the embed code and the satellite slider
  function facts(rec) { var f = {}; [].forEach.call(rec.querySelectorAll(".ob-facts dt"), function (dt) { f[dt.textContent.trim().toLowerCase()] = (dt.nextElementSibling || {}).textContent || ""; }); return f; }
  function onRecord(rec) {
    var id = rec.getAttribute("data-id") || new URLSearchParams(location.search).get("id"); if (!id) return;
    var cond = rec.querySelector("#condition"); if (!cond || rec.querySelector(".ob-embed")) return;
    var f = facts(rec), code = '<script src="' + WALL + '/embed.js" data-bridge="' + id + '" async></scr' + 'ipt>';
    var box = el("details", { "class": "ob-embed" }, "<summary>Embed this bridge's condition on your site</summary><p>Paste this where the badge should appear. It always shows the latest inspection rating and links back here.</p>" +
      '<textarea readonly rows="2"></textarea><button type="button" class="ob-fan-post">Copy code</button><div class="ob-embed-demo"></div>');
    $("textarea", box).value = code;
    var at = cond.parentNode.querySelector(".ob-small") || cond; at.parentNode.insertBefore(box, at.nextSibling);
    $("button", box).addEventListener("click", function (e) { var t = $("textarea", box); t.select(); if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(function () { e.target.textContent = "✓ Copied"; }); });
    box.addEventListener("toggle", function () {
      if (!box.open || box.querySelector(".ob-embed-demo script, .ob-embed-demo span")) return;
      var s = document.createElement("script"); s.src = WALL + "/embed.js"; s.async = true; s.setAttribute("data-bridge", id); $(".ob-embed-demo", box).appendChild(s);
    });
    // the satellite slider: only for bridges built or rebuilt since 2015, so 2014 imagery shows what stood there before
    var built = parseInt(f["year built"], 10) || 0, re = parseInt(f["reconstructed"], 10) || 0, ll = String(f.coordinates || "").split(",").map(parseFloat);
    if (Math.max(built, re) >= 2015 && ll.length === 2 && !isNaN(ll[0])) satellite(rec, ll[0], ll[1], Math.max(built, re));
  }
  function satellite(rec, lat, lon, year) {
    var sec = el("section", { "class": "ob-sat", "aria-labelledby": "ob-sat-h" }, '<h2 id="ob-sat-h">From space: 2014 and today</h2><p class="ob-small">This bridge was ' + (year ? "built or rebuilt in " + year : "rebuilt recently") +
      ". Drag the slider to compare Esri's satellite imagery from February 2014 with today's.</p>" + '<div class="ob-sat-map"></div><input type="range" min="0" max="100" value="50" aria-label="Slide between 2014 and today"><div class="ob-sat-lbl"><span>February 2014</span><span>Today</span></div>');
    var live = rec.querySelector(".ob-live"); (live || rec).parentNode.insertBefore(sec, live || null);
    leaflet(function (L) {
      var m = L.map($(".ob-sat-map", sec), { scrollWheelZoom: false }).setView([lat, lon], 17);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics and the GIS User Community" }).addTo(m);
      m.createPane("then"); var pane = m.getPane("then"); pane.style.zIndex = 450;
      L.tileLayer("https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/10/{z}/{y}/{x}", { pane: "then", maxZoom: 19, attribution: "Esri World Imagery Wayback (20 Feb 2014)" }).addTo(m);
      var r = $("input", sec);
      function clip() { var sz = m.getSize(), nw = m.containerPointToLayerPoint([0, 0]), x = sz.x * r.value / 100; pane.style.clip = "rect(" + nw.y + "px," + (nw.x + x) + "px," + (nw.y + sz.y) + "px," + nw.x + "px)"; }
      r.addEventListener("input", clip); m.on("move zoom resize", clip); clip();
    });
  }

  document.querySelectorAll(".ob-bridgle").forEach(initBridgle);
  bridgeShare();
  document.querySelectorAll(".ob-bracket").forEach(initBracket);
  document.querySelectorAll(".ob-truss").forEach(initTruss);
  document.querySelectorAll(".ob-repair").forEach(initRepair);
  document.querySelectorAll(".ob-films").forEach(initFilms);
  document.querySelectorAll(".ob-record").forEach(function (rec) {
    if (rec.querySelector("#condition")) return onRecord(rec);
    var mo = new MutationObserver(function () { if (rec.querySelector("#condition")) { mo.disconnect(); onRecord(rec); } });
    mo.observe(rec, { childList: true, subtree: true });
  });
})();
