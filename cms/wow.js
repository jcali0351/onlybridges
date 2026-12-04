/* ===================== ONLY BRIDGES · wow (between the OBWOW markers in site.js) =====================
   .ob-camwall     webcams.html → camwall.html: every live webcam that looks at a bridge, refreshing (wow/wall.json)
   .ob-poster      poster.html: a print-ready poster of any bridge (satellite, blueprint or minimal), downloaded as a PNG
   .ob-city        city.html: a city's bridge story from the National Bridge Inventory, with a map tour
   .ob-bornot      bridge-or-not.html: "Bridge or not?" 10 photos, bridge or look-alike, and a leaderboard (Worker /bornot)
   .ob-street      street-view.html: 360° panoramas of bridges from Wikimedia Commons in Pannellum (wow/panos.json)
   .ob-sounds      sounds.html: real recordings of bridges, and visitors' own (Worker /sounds)
   Also "Make a poster" on every bridge page with coordinates (header.js puts these pages in the Games & Extras menu). */
(function () {
  "use strict";
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function getJSON(p) { return window.OBX ? window.OBX.getJSON(p) : fetch(p).then(function (r) { return r.json(); }); }
  var ROOT = (function () { var s = [].filter.call(document.scripts, function (x) { return /site\.js(\?|$)/.test(x.src); })[0]; return s ? s.src.replace(/site\.js(\?.*)?$/, "") : ""; })();
  function load(src, css) {
    return new Promise(function (ok, no) {
      if (css) document.head.appendChild(el("link", { rel: "stylesheet", href: ROOT + css }));
      var s = el("script", { src: ROOT + src }); s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
  }
  function leaflet(cb) { if (window.L && window.L.map) return cb(window.L); load("vendor/leaflet.js", "vendor/leaflet.css").then(function () { cb(window.L); }); }
  function osm(L, map) { L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map); }
  function geocode(q, us) {
    return fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1" + (us ? "&countrycodes=us" : "") + "&q=" + encodeURIComponent(q), { headers: { "Accept-Language": "en" } })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.length) throw new Error("Couldn't find “" + q + "”."); return { lat: +j[0].lat, lon: +j[0].lon, name: j[0].display_name.split(",").slice(0, 2).join(","), full: j[0].display_name }; });
  }
  function filePage(f) { return "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(String(f).replace(/ /g, "_")); }
  function thumb(f, w) { return "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(String(f).replace(/ /g, "_")) + "?width=" + (w || 800); }
  function ago(t) { var s = (Date.now() - t) / 1000; return s < 90 ? "just now" : s < 5400 ? Math.round(s / 60) + " min ago" : s < 129600 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago"; }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ------------------------------------------------------------------ the live bridge wall
  function initWall(box) {
    box.innerHTML = '<div class="ob-cw-bar"><input class="ob-cw-q" placeholder="Filter: a bridge, road, city or state"><button type="button" class="ob-lb-unit ob-cw-shuffle">🔀 Shuffle</button><button type="button" class="ob-lb-unit ob-cw-full">⛶ Full screen</button><span class="ob-small ob-cw-n"></span></div><div class="ob-cw-grid"></div><p><button type="button" class="ob-fan-cancel ob-cw-more" hidden>More cameras</button></p>' +
      '<p class="ob-small">Public traffic and port cameras from state transportation departments and cities, refreshed every minute. Each opens its bridge on Only Bridges.</p>';
    var grid = $(".ob-cw-grid", box), cams = [], shown = [], page = 0, timer;
    function tile(c) {
      return '<figure class="ob-cw"><a href="' + esc(c[8]) + '"><img data-src="' + esc(c[5]) + '" src="' + esc(c[5]) + '" alt="' + esc(c[2]) + '" loading="lazy" onerror="this.closest(\'figure\').classList.add(\'off\')"></a><figcaption><b>' + esc(c[7]) + "</b>" + esc(c[2]) + " · " + esc(c[1]) + "</figcaption></figure>";
    }
    function paint(reset) {
      var q = $(".ob-cw-q", box).value.trim().toLowerCase();
      if (reset) { page = 0; grid.innerHTML = ""; shown = cams.filter(function (c) { return !q || (c[2] + " " + c[7] + " " + c[1]).toLowerCase().indexOf(q) >= 0; }); }
      grid.insertAdjacentHTML("beforeend", shown.slice(page * 48, page * 48 + 48).map(tile).join(""));
      page++;
      $(".ob-cw-more", box).hidden = page * 48 >= shown.length;
      $(".ob-cw-n", box).textContent = fmt(shown.length) + " cameras";
    }
    getJSON("wow/wall.json").then(function (c) {
      cams = c.sort(function () { return Math.random() - .5; }); paint(true);
      timer = setInterval(function () { if (document.hidden) return; [].forEach.call(grid.querySelectorAll("img"), function (im) { var s = im.getAttribute("data-src"); im.src = s + (s.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now(); }); }, 60000);
    });
    $(".ob-cw-q", box).addEventListener("input", function () { paint(true); });
    $(".ob-cw-more", box).addEventListener("click", function () { paint(false); });
    $(".ob-cw-shuffle", box).addEventListener("click", function () { cams.sort(function () { return Math.random() - .5; }); paint(true); });
    $(".ob-cw-full", box).addEventListener("click", function () { if (box.requestFullscreen) box.requestFullscreen(); });
  }

  // ------------------------------------------------------------------ posters
  function initPoster(box) {
    var q = new URLSearchParams(location.search);
    box.innerHTML = '<div class="ob-ps-cols"><form class="ob-lb-form ob-ps-form"><label>Bridge or place<span class="ob-sk-search"><input name="q" placeholder="e.g. Golden Gate Bridge" value="' + esc(q.get("name") || "") + '"><button type="button" class="ob-lb-unit ob-ps-find">Find</button></span></label>' +
      '<label>Title<input name="title" maxlength="40" value="' + esc(q.get("name") || "") + '"></label><label>Line under the title<input name="sub" maxlength="70" value="' + esc(q.get("sub") || "") + '"></label>' +
      '<fieldset class="ob-ps-style"><legend>Style</legend><label><input type="radio" name="style" value="sat" checked> Satellite</label><label><input type="radio" name="style" value="blue"> Blueprint</label><label><input type="radio" name="style" value="mini"> Minimal</label></fieldset>' +
      '<label>Zoom <input type="range" name="zoom" min="300" max="6000" step="100" value="1500"></label>' +
      '<div class="ob-fan-row"><button type="button" class="ob-fan-post ob-ps-dl" disabled>Download PNG</button><span class="ob-fan-msg" role="status"></span></div>' +
      '<p class="ob-small">1500 × 2000 pixels, ready to print at 5 × 6⅔ in at 300 dpi, or larger on a screen. Imagery © Esri, Maxar, Earthstar Geographics. Free for personal use.</p></form>' +
      '<div class="ob-ps-view"><canvas width="1500" height="2000"></canvas></div></div>';
    var f = $("form", box), cv = $("canvas", box), ctx = cv.getContext("2d"), msg = $(".ob-fan-msg", f), spot = null, img = null, imgKey = "";
    if (q.get("lat") && q.get("lon")) spot = { lat: +q.get("lat"), lon: +q.get("lon") };
    function coord(v, pos, neg) { return Math.abs(v).toFixed(4) + "° " + (v >= 0 ? pos : neg); }
    function drawText(t, x, y, size, font, color, align, max) {
      ctx.fillStyle = color; ctx.textAlign = align || "left"; var s = size;
      do { ctx.font = font.replace("%", s + "px"); s -= 4; } while (max && ctx.measureText(t).width > max && s > 24);
      ctx.fillText(t, x, y);
    }
    function render() {
      if (!spot) return;
      var style = f.style.value, zoom = +f.zoom.value, key = spot.lat + "," + spot.lon + "," + zoom;
      if (key !== imgKey) {
        imgKey = key; msg.textContent = "Loading the satellite picture…";
        img = new Image(); img.crossOrigin = "anonymous";
        img.onload = function () { msg.textContent = ""; $(".ob-ps-dl", box).disabled = false; render(); };
        img.onerror = function () { msg.textContent = "The satellite picture didn't load. Try again."; };
        img.src = WALL + "/card/sat.jpg?lat=" + spot.lat.toFixed(5) + "&lon=" + spot.lon.toFixed(5) + "&m=" + zoom + "&w=1500&h=1500";
        return;
      }
      if (!img || !img.complete) return;
      var W = 1500, H = 2000, title = (f.title.value || "A bridge").toUpperCase(), sub = f.sub.value;
      ctx.save(); ctx.clearRect(0, 0, W, H); ctx.filter = "none"; ctx.globalCompositeOperation = "source-over";
      if (style === "sat") {
        ctx.fillStyle = "#0B0F14"; ctx.fillRect(0, 0, W, H); ctx.drawImage(img, 0, 0, W, 1500);
        var g = ctx.createLinearGradient(0, 1200, 0, 1500); g.addColorStop(0, "rgba(11,15,20,0)"); g.addColorStop(1, "rgba(11,15,20,1)"); ctx.fillStyle = g; ctx.fillRect(0, 1200, W, 300);
        drawText(title, W / 2, 1640, 150, "800 %/1 Oswald, Impact, sans-serif", "#FFFFFF", "center", 1360);
        drawText(sub, W / 2, 1740, 56, "400 %/1 Inter, system-ui, sans-serif", "#E8B04A", "center", 1360);
        drawText(coord(spot.lat, "N", "S") + "   " + coord(spot.lon, "E", "W"), W / 2, 1830, 40, "400 %/1 Inter, system-ui, sans-serif", "#9AA5B1", "center");
        drawText("ONLY BRIDGES", W / 2, 1940, 30, "700 %/1 Inter, system-ui, sans-serif", "#6B7783", "center");
      } else if (style === "blue") {
        ctx.fillStyle = "#0d366b"; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "rgba(255,255,255,.07)"; ctx.lineWidth = 2; for (var x = 0; x <= W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (var y = 0; y <= H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        ctx.filter = "grayscale(1) contrast(1.6) brightness(1.15)"; ctx.globalAlpha = .9; ctx.drawImage(img, 100, 100, 1300, 1300); ctx.filter = "none"; ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = "#2a78d6"; ctx.fillRect(100, 100, 1300, 1300); ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 6; ctx.strokeRect(60, 60, W - 120, H - 120); ctx.lineWidth = 3; ctx.strokeRect(100, 100, 1300, 1300);
        ctx.lineWidth = 3; ctx.strokeRect(100, 1460, 1300, 440); ctx.beginPath(); ctx.moveTo(100, 1640); ctx.lineTo(1400, 1640); ctx.moveTo(900, 1640); ctx.lineTo(900, 1900); ctx.stroke();
        drawText(title, 130, 1590, 120, "700 %/1 'Courier New', monospace", "#FFFFFF", "left", 1240);
        drawText(sub, 130, 1720, 44, "400 %/1 'Courier New', monospace", "#cde2fb", "left", 740);
        drawText("LAT " + coord(spot.lat, "N", "S"), 130, 1800, 36, "400 %/1 'Courier New', monospace", "#cde2fb", "left");
        drawText("LON " + coord(spot.lon, "E", "W"), 130, 1860, 36, "400 %/1 'Courier New', monospace", "#cde2fb", "left");
        drawText("SHEET 1 OF 1", 1150, 1720, 34, "700 %/1 'Courier New', monospace", "#FFFFFF", "center");
        drawText("ONLY BRIDGES", 1150, 1800, 34, "700 %/1 'Courier New', monospace", "#FFFFFF", "center");
        drawText("SCALE " + fmt(zoom) + " M ACROSS", 1150, 1860, 26, "400 %/1 'Courier New', monospace", "#cde2fb", "center");
      } else {
        ctx.fillStyle = "#F4EFE6"; ctx.fillRect(0, 0, W, H);
        ctx.save(); ctx.beginPath(); ctx.arc(W / 2, 760, 560, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(img, W / 2 - 560, 200, 1120, 1120); ctx.restore();
        ctx.strokeStyle = "#1F2A36"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W / 2, 760, 572, 0, Math.PI * 2); ctx.stroke();
        drawText(title, W / 2, 1530, 120, "700 %/1 Georgia, 'Times New Roman', serif", "#1F2A36", "center", 1300);
        ctx.fillStyle = "#C2552B"; ctx.fillRect(W / 2 - 80, 1580, 160, 6);
        drawText(sub, W / 2, 1680, 52, "italic 400 %/1 Georgia, serif", "#3A444F", "center", 1300);
        drawText(coord(spot.lat, "N", "S") + " · " + coord(spot.lon, "E", "W"), W / 2, 1780, 38, "400 %/1 Georgia, serif", "#6B7783", "center");
        drawText("ONLY BRIDGES", W / 2, 1930, 28, "700 %/1 Inter, system-ui, sans-serif", "#9AA5B1", "center");
      }
      ctx.restore();
    }
    function find() {
      if (!f.q.value.trim()) return;
      msg.textContent = "Finding it…";
      geocode(f.q.value, false).then(function (p) { spot = p; imgKey = ""; if (!f.title.value) f.title.value = f.q.value; if (!f.sub.value) f.sub.value = p.full.split(",").slice(1, 3).join(",").trim(); render(); }).catch(function (e) { msg.textContent = e.message; });
    }
    $(".ob-ps-find", box).addEventListener("click", find);
    f.addEventListener("submit", function (e) { e.preventDefault(); find(); });
    f.addEventListener("input", function (e) { if (e.target.name !== "q") render(); });
    $(".ob-ps-dl", box).addEventListener("click", function () {
      cv.toBlob(function (b) { var a = el("a", { href: URL.createObjectURL(b), download: (f.title.value || "bridge").replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "-poster.png" }); document.body.appendChild(a); a.click(); a.remove(); }, "image/png");
    });
    if (spot) render(); else if (f.q.value) find();
  }
  // "Make a poster" on bridge pages, beside View in 3D
  function posterButton() {
    var file = location.pathname.split("/").pop() || "";
    if (!/^(bridge|osm-bridge)\.html$|^bridge-|^(world-)?bridges-/.test(file) || /^bridges-in-/.test(file)) return;
    var btn = null;
    function coords() {
      var lat = null, lon = null;
      [].forEach.call(document.querySelectorAll(".ob-facts dt, .tw-entry-facts dt"), function (dt) {
        var t = dt.textContent.trim().toLowerCase(), v = ((dt.nextElementSibling || {}).textContent || "").trim();
        if (t === "coordinates") { var p = v.split(",").map(parseFloat); lat = p[0]; lon = p[1]; }
        if (t === "latitude") lat = parseFloat(v); if (t === "longitude") lon = parseFloat(v);
      });
      return isFinite(lat) && isFinite(lon) && lat !== null ? [lat, lon] : null;
    }
    function place() {
      var share = $(".ob-share-bridge"); if (!share) return;
      if (btn && share.contains(btn)) return;
      var ll = coords(); if (!ll) return;
      var h1 = document.querySelector("main h1"), name = h1 ? h1.textContent.trim() : "A bridge", kick = $(".ob-kicker") || $(".tw-entry-facts dd");
      btn = el("a", { "class": "ob-ps-btn", href: "poster.html?lat=" + ll[0] + "&lon=" + ll[1] + "&name=" + encodeURIComponent(name.slice(0, 40)) + "&sub=" + encodeURIComponent(kick ? kick.textContent.trim().slice(0, 70) : "") }, "🖼 Make a poster");
      share.appendChild(btn);
    }
    place(); var mo = new MutationObserver(place); mo.observe(document.body, { childList: true, subtree: true }); setTimeout(function () { mo.disconnect(); }, 20000);
  }

  // ------------------------------------------------------------------ your city's bridge story
  var TYPE = { 1: "slab", 2: "beam", 3: "girder", 4: "tee beam", 5: "box beam", 6: "box beam", 7: "frame", 8: "orthotropic", 9: "truss", 10: "truss", 11: "arch", 12: "arch", 13: "suspension", 14: "cable-stayed", 15: "lift", 16: "bascule", 17: "swing", 18: "tunnel", 19: "culvert", 20: "mixed", 21: "box girder", 22: "channel beam", 0: "other" };
  function initCity(box) {
    var q = new URLSearchParams(location.search).get("q") || "";
    box.innerHTML = '<form class="ob-lb-form ob-cy-form"><div class="ob-sk-search"><input name="q" placeholder="A U.S. city or town, e.g. Pittsburgh, PA" value="' + esc(q) + '"><button type="submit" class="ob-fan-post">Tell its story</button></div><label class="ob-cy-r">Within <select name="r"><option value="5">5 km</option><option value="10" selected>10 km</option><option value="20">20 km</option></select> of the center</label><span class="ob-fan-msg" role="status"></span></form><div class="ob-cy-out"></div>';
    var f = $("form", box), msg = $(".ob-fan-msg", f), out = $(".ob-cy-out", box), map = null, tour = null;
    function bars(rows, color) {
      var mx = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1;
      return '<div class="ob-st-chart ob-st-h">' + rows.map(function (r) { return '<div class="ob-st-row" title="' + esc(r[0]) + ": " + fmt(r[1]) + '"><span class="ob-st-l">' + esc(r[0]) + '</span><span class="ob-st-track"><span class="ob-st-bar" style="width:' + Math.max(.5, 100 * r[1] / mx) + "%;background:" + (color || "#2a78d6") + '"></span><span class="ob-st-v">' + fmt(r[1]) + "</span></span></div>"; }).join("") + "</div>";
    }
    f.addEventListener("submit", function (e) {
      e.preventDefault(); if (!f.q.value.trim()) return;
      history.replaceState(null, "", "?q=" + encodeURIComponent(f.q.value.trim()));
      msg.textContent = "Finding the city…"; out.innerHTML = "";
      geocode(f.q.value, true).then(function (p) {
        msg.textContent = "Gathering its bridges…";
        var R = +f.r.value, dl = R / 111.2, dn = R / (111.2 * Math.cos(p.lat * Math.PI / 180)), keys = [];
        for (var a = Math.floor(p.lat - dl); a <= Math.floor(p.lat + dl); a++) for (var b = Math.floor(p.lon - dn); b <= Math.floor(p.lon + dn); b++) keys.push(a + "_" + b);
        return getJSON("nbi/t/index.json").then(function (ix) {
          return Promise.all(keys.filter(function (k) { return ix[k]; }).map(function (k) { return getJSON("nbi/t/" + k + ".json").catch(function () { return { rows: [] }; }); }));
        }).then(function (ts) {
          var rows = [];
          ts.forEach(function (t) { t.rows.forEach(function (x) { var d = Math.hypot((x[2] - p.lat) * 111.2, (x[3] - p.lon) * 111.2 * Math.cos(p.lat * Math.PI / 180)); if (d <= R) rows.push(x); }); });
          msg.textContent = "";
          if (!rows.length) { out.innerHTML = '<p class="ob-fan-empty"><b>No U.S. highway bridges found there.</b> Try a bigger radius or another town.</p>'; return; }
          story(p, R, rows);
        });
      }).catch(function (er) { msg.textContent = er.message || "Something went wrong."; });
    });
    function story(p, R, rows) {
      var nm = function (x) { return (x[8] || "Bridge") + (x[9] ? " over " + x[9] : ""); };
      var link = function (x) { return "bridge.html?id=" + encodeURIComponent(x[0] + "-" + x[1]); };
      var dated = rows.filter(function (x) { return x[4]; }), oldest = dated.slice().sort(function (a, b) { return a[4] - b[4]; }), newest = dated.slice().sort(function (a, b) { return b[4] - a[4]; });
      var rated = rows.filter(function (x) { return x[7] >= 0 && x[7] !== null; }), worst = rated.slice().sort(function (a, b) { return a[7] - b[7]; });
      var cond = { G: 0, F: 0, P: 0 }; rows.forEach(function (x) { if (cond[x[6]] != null) cond[x[6]]++; });
      var decades = {}; dated.forEach(function (x) { var d = Math.max(1880, Math.floor(x[4] / 10) * 10); decades[d] = (decades[d] || 0) + 1; });
      var types = {}; rows.forEach(function (x) { var t = TYPE[x[5]] || "other"; types[t] = (types[t] || 0) + 1; });
      var avg = dated.reduce(function (s, x) { return s + (2026 - x[4]); }, 0) / (dated.length || 1);
      var peak = Object.keys(decades).sort(function (a, b) { return decades[b] - decades[a]; })[0];
      var pick = [["The oldest", oldest[0]], ["The newest", newest[0]], ["In the worst shape", worst[0]], ["The second oldest", oldest[1]]].filter(function (x) { return x[1]; });
      out.innerHTML = '<div class="ob-lf-card"><p class="ob-lf-k">The bridges of ' + esc(p.name) + '</p><p class="ob-lf-big"><b>' + fmt(rows.length) + "</b> highway bridges within " + R + " km</p>" +
        "<p>The average one is <b>" + Math.round(avg) + " years old</b>; most went up in the <b>" + peak + "s</b>. " + fmt(cond.G) + " are in good condition, " + fmt(cond.F) + " fair and <b>" + fmt(cond.P) + " poor</b>.</p>" +
        "<p>The oldest still standing dates from <b>" + (oldest[0] ? oldest[0][4] : "?") + "</b>: " + (oldest[0] ? esc(nm(oldest[0])) : "") + ".</p><p><button type=\"button\" class=\"ob-fan-post ob-cy-play\">▶ Take the tour</button> <button type=\"button\" class=\"ob-lb-unit ob-cy-share\">Share</button></p></div>" +
        '<div class="ob-cy-map"></div><div class="ob-cy-cols"><div><h3>When they were built</h3>' + bars(Object.keys(decades).sort().map(function (d) { return [d + "s", decades[d]]; })) + "</div>" +
        "<div><h3>What kind</h3>" + bars(Object.keys(types).sort(function (a, b) { return types[b] - types[a]; }).slice(0, 8).map(function (t) { return [t.charAt(0).toUpperCase() + t.slice(1), types[t]]; }), "#1baf7a") + "</div></div>" +
        "<h3>Landmarks of the story</h3><ol class=\"ob-more-list\">" + pick.map(function (x) { return '<li><a href="' + link(x[1]) + '">' + esc(nm(x[1])) + "</a><small>" + esc(x[0]) + " · " + (x[1][4] ? "built " + x[1][4] : "") + "</small></li>"; }).join("") + "</ol>" +
        "<h3>The oldest bridges</h3><ol class=\"ob-more-list\">" + oldest.slice(0, 10).map(function (x) { return '<li><a href="' + link(x) + '">' + esc(nm(x)) + "</a><small>built " + x[4] + " · " + ({ G: "good", F: "fair", P: "poor" }[x[6]] || "not rated") + "</small></li>"; }).join("") + "</ol>" +
        "<h3>Rated poor</h3><ol class=\"ob-more-list\">" + (worst.filter(function (x) { return x[6] === "P"; }).slice(0, 10).map(function (x) { return '<li><a href="' + link(x) + '">' + esc(nm(x)) + "</a><small>lowest rating " + x[7] + " of 9" + (x[4] ? " · built " + x[4] : "") + "</small></li>"; }).join("") || '<li class="ob-small">None. Well kept!</li>') + "</ol>" +
        '<p class="ob-small">From the National Bridge Inventory (2025): every public highway bridge longer than 20 feet within ' + R + " km of " + esc(p.full) + ". Poor means a bridge needs major repair, not that it is unsafe.</p>";
      leaflet(function (L) {
        if (map) { map.remove(); }
        map = L.map($(".ob-cy-map", out), { scrollWheelZoom: false }); osm(L, map);
        var col = { G: "#0ca30c", F: "#fab219", P: "#d03b3b" }, pts = [];
        rows.forEach(function (x) { pts.push([x[2], x[3]]); L.circleMarker([x[2], x[3]], { radius: 4, color: "#fff", weight: 1, fillColor: col[x[6]] || "#898781", fillOpacity: .9 }).bindTooltip(nm(x) + (x[4] ? " (" + x[4] + ")" : "")).on("click", function () { location.href = link(x); }).addTo(map); });
        map.fitBounds(pts, { padding: [20, 20] });
        $(".ob-cy-play", out).onclick = function () {
          var i = 0; clearTimeout(tour);
          (function next() {
            if (i >= pick.length) { map.fitBounds(pts, { padding: [20, 20] }); return; }
            var x = pick[i++][1]; map.flyTo([x[2], x[3]], 16, { duration: reduce ? 0 : 2.5 });
            L.popup().setLatLng([x[2], x[3]]).setContent("<b>" + esc(pick[i - 1][0]) + "</b><br>" + esc(nm(x)) + (x[4] ? "<br>Built " + x[4] : "")).openOn(map);
            tour = setTimeout(next, 4500);
          })();
          $(".ob-cy-map", out).scrollIntoView({ behavior: "smooth", block: "center" });
        };
        $(".ob-cy-share", out).onclick = function (e) {
          var t = p.name + " has " + fmt(rows.length) + " highway bridges; the oldest dates from " + (oldest[0] ? oldest[0][4] : "?") + ". See its bridge story:", u = location.href;
          if (navigator.share) navigator.share({ text: t, url: u }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + u).then(function () { e.target.textContent = "✓ Copied"; });
        };
      });
      out.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (q) f.requestSubmit();
  }

  // ------------------------------------------------------------------ bridge or not?
  function initBornot(box) {
    box.innerHTML = '<div class="ob-bn-game"><p class="ob-small">Loading…</p></div><div class="ob-bn-board"></div>';
    var game = $(".ob-bn-game", box), data = null, rounds = [], i = 0, score = 0, t0 = 0;
    function board() {
      fetch(WALL + "/bornot").then(function (r) { return r.json(); }).then(function (j) {
        var li = function (rows) { return rows.length ? rows.map(function (r, k) { return "<li><b>" + (k + 1) + ".</b> " + esc(r.name) + " <span>" + r.score + "/10 · " + Math.round(r.ms / 1000) + " s</span></li>"; }).join("") : '<li class="ob-small">Nobody yet. Be the first!</li>'; };
        $(".ob-bn-board", box).innerHTML = '<div class="ob-bn-boards"><div><h3>Today\'s best</h3><ol class="ob-bn-list">' + li(j.today) + '</ol></div><div><h3>All time</h3><ol class="ob-bn-list">' + li(j.all) + "</ol></div></div>";
      }).catch(function () {});
    }
    function start() {
      var b = data.bridges.slice().sort(function () { return Math.random() - .5; }), n = data.nots.slice().sort(function () { return Math.random() - .5; });
      rounds = []; for (var k = 0; k < 10; k++) rounds.push(Math.random() < .5 && n.length ? { yes: false, x: n.pop() } : { yes: true, x: b.pop() });
      i = 0; score = 0; t0 = Date.now(); show();
    }
    function show() {
      var r = rounds[i];
      game.innerHTML = '<div class="ob-bn-top"><b>Photo ' + (i + 1) + " of 10</b><span>Score " + score + '</span></div><div class="ob-bn-pic"><img src="' + esc(thumb(r.x[1], 960)) + '" alt="Is this a bridge?"></div>' +
        '<div class="ob-bn-btns"><button type="button" class="ob-bn-yes" data-a="1">🌉 Bridge</button><button type="button" class="ob-bn-no" data-a="0">🚫 Not a bridge</button></div><p class="ob-bn-reveal"></p>';
      var pre = rounds[i + 1]; if (pre) { var im = new Image(); im.src = thumb(pre.x[1], 960); }
    }
    game.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (b && !b.disabled) {
        var r = rounds[i], right = (b.getAttribute("data-a") === "1") === r.yes; if (right) score++;
        [].forEach.call(game.querySelectorAll("[data-a]"), function (x) { x.disabled = true; });
        b.classList.add(right ? "right" : "wrong");
        $(".ob-bn-reveal", game).innerHTML = (right ? "✔ Right! " : "✘ Not quite. ") + "It's " + (r.yes ? '<b><a href="' + esc(r.x[4]) + '">' + esc(r.x[0]) + "</a></b>, a " + esc(String(r.x[3]).toLowerCase()) + " bridge in " + esc(r.x[2]) : "<b>" + esc(r.x[0]) + "</b>, a " + esc(String(r.x[3]).toLowerCase()) + (r.x[2] ? " in " + esc(r.x[2]) : "") + ": not a bridge") +
          '. <small>Photo: <a href="' + esc(filePage(r.x[1])) + '" target="_blank" rel="noopener">Wikimedia Commons</a></small><br><button type="button" class="ob-fan-post ob-bn-next">' + (i < 9 ? "Next photo →" : "See my score") + "</button>";
        return;
      }
      if (e.target.closest(".ob-bn-next")) { i++; if (i < 10) show(); else end(); }
      if (e.target.closest(".ob-bn-again")) start();
    });
    function end() {
      var ms = Date.now() - t0;
      game.innerHTML = '<div class="ob-lf-card"><p class="ob-lf-k">Bridge or not?</p><p class="ob-lf-big"><b>' + score + "/10</b> in " + Math.round(ms / 1000) + " seconds</p><p>" + (score >= 9 ? "A true pontist." : score >= 7 ? "Sharp eyes." : score >= 5 ? "Not bad at all." : "Dams are sneaky, aren't they?") + "</p>" +
        '<form class="ob-bn-save"><input name="name" maxlength="24" placeholder="Your name for the leaderboard"><button type="submit" class="ob-fan-post">Save my score</button> <button type="button" class="ob-lb-unit ob-bn-again">Play again</button> <button type="button" class="ob-lb-unit ob-bn-share">Share</button><span class="ob-fan-msg"></span></form></div>';
      var f = $(".ob-bn-save", game);
      try { f.name.value = (JSON.parse(localStorage.getItem("ob-me") || "null") || {}).name || ""; } catch (er) {}
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        fetch(WALL + "/bornot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: f.name.value, score: score, ms: ms }) }).then(function (r) { return r.json(); })
          .then(function (j) { $(".ob-fan-msg", f).textContent = j.ok ? "✓ Saved" : j.error; if (j.ok) { f.querySelector("button[type=submit]").disabled = true; board(); } });
      });
      $(".ob-bn-share", f).addEventListener("click", function (e) {
        var t = "I scored " + score + "/10 on Bridge or not? Can you tell a bridge from a dam?", u = location.origin + location.pathname;
        if (navigator.share) navigator.share({ text: t, url: u }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + u).then(function () { e.target.textContent = "✓ Copied"; });
      });
    }
    getJSON("wow/game.json").then(function (d) { data = d; start(); board(); }).catch(function () { game.innerHTML = "<p>The game couldn't load.</p>"; });
  }

  // ------------------------------------------------------------------ bridge street view
  function initStreet(box) {
    box.innerHTML = '<div class="ob-sv-cols"><div class="ob-sv-view"><div class="ob-sv-pano"></div><p class="ob-small ob-sv-credit"></p></div><div class="ob-sv-side"><input class="ob-cw-q ob-sv-q" placeholder="Filter by bridge or city"><ol class="ob-sv-list"></ol></div></div><div class="ob-sv-map"></div>' +
      '<p class="ob-small">360° photos taken on and around bridges, shared on Wikimedia Commons by their photographers. Drag to look around; scroll or pinch to zoom.</p>';
    var list = $(".ob-sv-list", box), viewer = null, panos = [];
    function open(p) {
      [].forEach.call(list.querySelectorAll("button"), function (b) { b.classList.toggle("on", b.getAttribute("data-f") === p.f); });
      $(".ob-sv-credit", box).innerHTML = "<b>" + esc(p.title) + '</b> · <a href="' + esc(filePage(p.f)) + '" target="_blank" rel="noopener">' + esc(p.author || "Wikimedia Commons") + "</a>" + (p.lic ? ", " + esc(p.lic) : "");
      if (viewer) viewer.destroy();
      viewer = window.pannellum.viewer($(".ob-sv-pano", box), { type: "equirectangular", panorama: p.u, autoLoad: true, autoRotate: reduce ? 0 : -2, showFullscreenCtrl: true, compass: false, hfov: 100 });
    }
    function paint() {
      var q = $(".ob-sv-q", box).value.trim().toLowerCase();
      list.innerHTML = panos.filter(function (p) { return !q || p.title.toLowerCase().indexOf(q) >= 0; }).map(function (p) { return '<li><button type="button" data-f="' + esc(p.f) + '">' + esc(p.title.replace(/[_]/g, " ")) + "</button></li>"; }).join("");
    }
    Promise.all([getJSON("wow/panos.json"), load("vendor/pannellum.js", "vendor/pannellum.css")]).then(function (a) {
      panos = a[0]; paint();
      var start = panos.filter(function (p) { return /westminster|tower|golden|rainbow|charles/i.test(p.title); })[0] || panos[0];
      open(start);
      leaflet(function (L) {
        var geo = panos.filter(function (p) { return p.lat; }); if (!geo.length) return;
        var map = L.map($(".ob-sv-map", box), { scrollWheelZoom: false }); osm(L, map);
        geo.forEach(function (p) { L.circleMarker([p.lat, p.lon], { radius: 8, color: "#fff", weight: 2, fillColor: "#eb6834", fillOpacity: 1 }).bindTooltip(p.title).on("click", function () { open(p); window.scrollTo({ top: box.offsetTop - 80, behavior: "smooth" }); }).addTo(map); });
        map.fitBounds(geo.map(function (p) { return [p.lat, p.lon]; }), { padding: [30, 30], maxZoom: 6 });
      });
    }).catch(function () { $(".ob-sv-pano", box).innerHTML = "<p>The 360° viewer couldn't load.</p>"; });
    $(".ob-sv-q", box).addEventListener("input", paint);
    list.addEventListener("click", function (e) { var b = e.target.closest("[data-f]"); if (b) open(panos.filter(function (p) { return p.f === b.getAttribute("data-f"); })[0]); });
  }

  // ------------------------------------------------------------------ bridge sounds
  function initSounds(box) {
    box.innerHTML = '<div class="ob-sk-cols"><div><div class="ob-sk-map ob-sn-map"></div><p class="ob-small">Click a pin to listen. Click the map to place your own recording.</p></div>' +
      '<div><h3>Add your bridge sound</h3><form class="ob-lb-form ob-sn-form"><p class="ob-small ob-sn-where">Click the map where you recorded it.</p>' +
      '<div class="ob-sn-rec"><button type="button" class="ob-fan-post ob-sn-go">🎙 Record (up to 45 s)</button><span class="ob-small">or</span><label class="ob-lb-unit ob-sn-file">Upload a file<input type="file" accept="audio/*" hidden></label></div><audio class="ob-sn-preview" controls hidden></audio>' +
      '<label>Which bridge?<input name="label" maxlength="120" placeholder="e.g. Brooklyn Bridge, at midnight"></label><label>What do we hear? <small>(optional)</small><input name="caption" maxlength="300" placeholder="The deck humming as trucks pass…"></label>' +
      '<label>Your name <small>(optional)</small><input name="name" maxlength="30"></label><input name="hp" class="ob-sr" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="ob-fan-row"><button type="submit" class="ob-fan-post" disabled>Share it</button><span class="ob-fan-msg" role="status"></span></div><p class="ob-small">Only sounds you recorded yourself, please: no music or voices of other people. Up to 1 MB. Moderators remove anything that isn\'t a bridge.</p></form></div></div>' +
      '<h3>Listen</h3><ol class="ob-sn-list"></ol>';
    var f = $(".ob-sn-form", box), msg = $(".ob-fan-msg", f), list = $(".ob-sn-list", box), spot = null, blob = null, secs = 0, map = null, L = null, pin = null;
    function item(s, src, credit) {
      return '<li class="ob-sn-i"><div><b>' + esc(s.label || s.title) + "</b><small>" + esc(s.caption || s.desc || "") + "</small><small>" + credit + '</small></div><audio controls preload="none" src="' + esc(src) + '"></audio></li>';
    }
    Promise.all([getJSON("wow/sounds.json").catch(function () { return []; }), fetch(WALL + "/sounds").then(function (r) { return r.json(); }).catch(function () { return { sounds: [] }; })]).then(function (a) {
      var commons = a[0], mine = a[1].sounds;
      list.innerHTML = mine.map(function (s) { return item(s, WALL + "/snd/" + s.id, "Recorded by " + esc(s.name || "a visitor") + " · " + ago(s.t)); }).join("") +
        commons.map(function (s) { return item(s, s.url, 'Recording: <a href="' + esc(filePage(s.f)) + '" target="_blank" rel="noopener">' + esc(s.author || "Wikimedia Commons") + "</a>" + (s.lic ? ", " + esc(s.lic) : "")); }).join("");
      leaflet(function (LL) {
        L = LL; map = L.map($(".ob-sn-map", box), { scrollWheelZoom: false }).setView([40, -40], 2); osm(L, map);
        mine.concat(commons).forEach(function (s, k) {
          if (!s.lat) return;
          var src = s.id ? WALL + "/snd/" + s.id : s.url;
          L.circleMarker([s.lat, s.lon], { radius: 9, color: "#fff", weight: 2, fillColor: s.id ? "#6250d6" : "#eb6834", fillOpacity: 1 })
            .bindPopup("<b>" + esc(s.label || s.title) + '</b><br><audio controls autoplay src="' + esc(src) + '"></audio>').addTo(map);
        });
        map.on("click", function (e) {
          spot = { lat: e.latlng.lat, lon: e.latlng.lng };
          if (pin) map.removeLayer(pin); pin = L.circleMarker([spot.lat, spot.lon], { radius: 10, color: "#fff", weight: 3, fillColor: "#0ca30c", fillOpacity: 1 }).addTo(map);
          $(".ob-sn-where", f).textContent = "Recording place set: " + spot.lat.toFixed(4) + ", " + spot.lon.toFixed(4);
        });
      });
    });
    function ready(b, s) {
      blob = b; secs = s || 0; var p = $(".ob-sn-preview", f); p.src = URL.createObjectURL(b); p.hidden = false;
      f.querySelector("button[type=submit]").disabled = false;
      if (b.size > 1000000) { msg.textContent = "That's over 1 MB. Try a shorter recording."; f.querySelector("button[type=submit]").disabled = true; }
    }
    var rec = null, chunks = [], t0 = 0, stopT = null;
    $(".ob-sn-go", f).addEventListener("click", function (e) {
      var b = e.target;
      if (rec && rec.state === "recording") { rec.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { msg.textContent = "Recording isn't supported in this browser. Upload a file instead."; return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        chunks = []; rec = new MediaRecorder(stream, { audioBitsPerSecond: 96000 }); t0 = Date.now();
        rec.ondataavailable = function (ev) { if (ev.data.size) chunks.push(ev.data); };
        rec.onstop = function () { clearTimeout(stopT); stream.getTracks().forEach(function (t) { t.stop(); }); b.textContent = "🎙 Record again"; ready(new Blob(chunks, { type: rec.mimeType || "audio/webm" }), (Date.now() - t0) / 1000); };
        rec.start(); b.textContent = "⏹ Stop recording"; stopT = setTimeout(function () { if (rec.state === "recording") rec.stop(); }, 45000);
      }).catch(function () { msg.textContent = "The microphone isn't available. Upload a file instead."; });
    });
    $(".ob-sn-file input", f).addEventListener("change", function (e) { var file = e.target.files[0]; if (file) ready(file, 0); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!spot) { msg.textContent = "Click the map where you recorded it first."; return; }
      if (!blob) { msg.textContent = "Record or choose a sound first."; return; }
      msg.textContent = "Uploading…";
      var rd = new FileReader();
      rd.onload = function () {
        var data = String(rd.result).split(",")[1];
        fetch(WALL + "/sounds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lat: spot.lat, lon: spot.lon, label: f.label.value, caption: f.caption.value, name: f.name.value, hp: f.hp.value, mime: (blob.type || "audio/webm"), data: data, secs: secs }) })
          .then(function (r) { return r.json(); }).then(function (j) { msg.textContent = j.ok ? "✓ Thanks! It's on the map." : j.error; if (j.ok) setTimeout(function () { location.reload(); }, 1200); })
          .catch(function () { msg.textContent = "Couldn't reach the server. Try again."; });
      };
      rd.readAsDataURL(blob);
    });
  }

  document.querySelectorAll(".ob-camwall").forEach(initWall);
  document.querySelectorAll(".ob-poster").forEach(initPoster);
  document.querySelectorAll(".ob-city").forEach(initCity);
  document.querySelectorAll(".ob-bornot").forEach(initBornot);
  document.querySelectorAll(".ob-street").forEach(initStreet);
  document.querySelectorAll(".ob-sounds").forEach(initSounds);
  posterButton();
})();
